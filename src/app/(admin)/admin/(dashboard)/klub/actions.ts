"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountScope, regionScope, assertRegion, requirePermission, assertOwner, type AdminSession } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { iofIdTaken, athleteSaveError } from "@/lib/athleteIof";
import { athleteFormSchema, klubSchema, splitAthleteInput, splitKlubInput, type AthleteInput, type KlubInput } from "@/lib/validations/klub";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { fetchActivePointSystems, readPointsFromForm } from "@/lib/points";
import { checkClass } from "@/lib/athleteClass";
import { fetchKlubMissing, klubIncompleteMsg } from "@/lib/klubProfile";
import { LEGAL_ACCEPT, LEGAL_MAX_BYTES, LEGAL_MAX_FILES } from "@/lib/klubLegal";
import { ATHLETE_HISTORY_MSG, KLUB_HISTORY_MSG, athleteHasHistory, isHistoryBlock } from "@/lib/athleteDelete";

export type KlubFormState = FormState<KlubInput>;
export type AthleteFormState = FormState<AthleteInput>;

function revalidateKlub(klubId?: string) {
  revalidatePath("/");
  revalidatePath("/keanggotaan");
  if (klubId) revalidatePath(`/keanggotaan/${klubId}`);
  revalidatePath("/admin/klub");
  if (klubId) revalidatePath(`/admin/klub/${klubId}`);
}

async function assertKlubInScope(session: AdminSession, klubId: string, mustOwn = false) {
  if (!regionScope(session)) return;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("klub").select("region, created_by").eq("id", klubId).maybeSingle();
  assertRegion(session, data?.region ?? null);
  if (mustOwn) assertOwner(session, data?.created_by);
}

/** Cabang hanya boleh mengubah/menghapus atlet yang dibuatnya sendiri. */
async function assertAthleteOwner(session: AdminSession, athleteId: string) {
  if (!regionScope(session)) return;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("athletes").select("created_by").eq("id", athleteId).maybeSingle();
  assertOwner(session, data?.created_by);
}

// ---------- Klub ----------

const MIGRATION_HINT = "Profil & susunan pengurus belum tersimpan karena migrasi 2900 belum dijalankan di Supabase.";
const missingSchema = (m: string) => /schema cache|does not exist|column/i.test(m);
const CORE_KEYS = ["name", "region", "registered", "logo", "banner"] as const;
const coreOnly = (b: Record<string, unknown>) => Object.fromEntries(CORE_KEYS.filter((k) => k in b).map((k) => [k, b[k]]));

/** Simpan nomor WhatsApp pengurus ke klub_private (RLS: can_edit_klub). */
async function saveKlubPrivate(klubId: string, priv: { chair_phone: string | null; secretary_phone: string | null; treasurer_phone: string | null }) {
  const supabase = await createServerSupabase();
  const empty = !priv.chair_phone && !priv.secretary_phone && !priv.treasurer_phone;
  const { data: existing } = await supabase.from("klub_private").select("klub_id").eq("klub_id", klubId).maybeSingle();
  if (empty && !existing) return null;
  const { error } = await supabase.from("klub_private").upsert({ klub_id: klubId, ...priv }, { onConflict: "klub_id" });
  return error ? error.message : null;
}

export async function createKlub(_prev: KlubFormState, formData: FormData): Promise<KlubFormState> {
  const session = await requirePermission("klub.manage");
  const { data, state } = parseForm(klubSchema, formData);
  if (!data) return state;
  const scope = regionScope(session);
  if (scope) data.region = scope as typeof data.region;

  const supabase = await createServerSupabase();
  const { base, priv } = splitKlubInput(data);
  let res = await supabase.from("klub").insert(base).select("id").single();
  let pending = false;
  if (res.error && missingSchema(res.error.message)) { res = await supabase.from("klub").insert(coreOnly(base)).select("id").single(); pending = true; }
  const { data: row, error } = res;
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  const perr = pending ? null : await saveKlubPrivate(row.id, priv);
  if (perr) return { error: missingSchema(perr) ? MIGRATION_HINT : `Klub tersimpan, tapi kontak pengurus gagal: ${perr}` };

  revalidateKlub(row.id);
  redirect(`/admin/klub/${row.id}?saved=1`);
}

export async function updateKlub(id: string, _prev: KlubFormState, formData: FormData): Promise<KlubFormState> {
  const session = await requirePermission("klub.manage");
  await assertKlubInScope(session, id, true);
  const { data, state } = parseForm(klubSchema, formData);
  if (!data) return state;
  const scope = regionScope(session);
  if (scope) data.region = scope as typeof data.region;

  const supabase = await createServerSupabase();
  const { base, priv } = splitKlubInput(data);
  let res = await supabase.from("klub").update(base).eq("id", id).select("id").maybeSingle();
  let pending = false;
  if (res.error && missingSchema(res.error.message)) { res = await supabase.from("klub").update(coreOnly(base)).eq("id", id).select("id").maybeSingle(); pending = true; }
  const { data: row, error } = res;
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Klub tidak ditemukan." };
  if (pending) { revalidateKlub(id); return { error: `Nama, wilayah, logo, dan banner tersimpan. ${MIGRATION_HINT}` }; }
  const perr = await saveKlubPrivate(id, priv);
  if (perr) return { error: missingSchema(perr) ? MIGRATION_HINT : `Klub tersimpan, tapi kontak pengurus gagal: ${perr}` };

  revalidateKlub(id);
  redirect("/admin/klub?saved=1");
}

/** Menghapus klub ikut menghapus atletnya (ON DELETE CASCADE). */
export async function deleteKlub(id: string): Promise<{ error?: string }> {
  const session = await requirePermission("klub.manage");
  await assertKlubInScope(session, id, true);
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("klub").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: isHistoryBlock(error.message) ? KLUB_HISTORY_MSG : `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Klub tidak ditemukan." };
  // Baris legalitas ikut terhapus (cascade); bersihkan berkasnya dengan service role (RLS butuh klub yang masih ada).
  try {
    const admin = createAdminSupabase();
    const { data: objs } = await admin.storage.from("dokumen").list(`legalitas/${id}`, { limit: 100 });
    if (objs?.length) await admin.storage.from("dokumen").remove(objs.map((o) => `legalitas/${id}/${o.name}`));
  } catch {}

  revalidateKlub(id);
  return {};
}

// ---------- Atlet ----------

/** Simpan poin atlet untuk sistem aktif (upsert per sistem). RLS: can_edit_athlete(). */
async function saveAthletePoints(athleteId: string, points: Record<string, number>) {
  const supabase = await createServerSupabase();
  const systems = await fetchActivePointSystems(supabase);
  const rows = systems.map((s) => ({ athlete_id: athleteId, system_id: s.id, points: points[s.code] ?? 0 }));
  if (rows.length === 0) return null;
  const { error } = await supabase.from("athlete_points").upsert(rows, { onConflict: "athlete_id,system_id" });
  return error ? error.message : null;
}

/** Simpan data diri atlet (tabel athlete_profiles). Diabaikan bila migrasi 1900 belum ada. */
async function saveAthleteProfile(athleteId: string, profile: Record<string, unknown>) {
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("athlete_profiles").upsert({ athlete_id: athleteId, ...profile }, { onConflict: "athlete_id" });
  return error ? error.message : null;
}

export async function createAthlete(klubId: string, _prev: AthleteFormState, formData: FormData): Promise<AthleteFormState> {
  const session = await requirePermission("klub.manage");
  await assertKlubInScope(session, klubId);
  const { data, state } = parseForm(athleteFormSchema, formData);
  if (!data) return state;
  const { base, profile } = splitAthleteInput(data);

  const supabase = await createServerSupabase();
  // Pengurus Cabang hanya boleh menambah atlet ke klub yang profilnya sudah lengkap.
  if (session.role === "cabang") {
    const missing = await fetchKlubMissing(supabase, klubId);
    if (missing.length) return { error: klubIncompleteMsg(missing, "cabang") };
  }
  const systems = await fetchActivePointSystems(supabase);
  const { points, error: pointsErr } = readPointsFromForm(formData, systems);
  if (pointsErr) return { error: pointsErr };

  const dup = await iofIdTaken(base.iof_id);
  if (dup) return { fieldErrors: { iof_id: dup } };
  const { data: row, error } = await supabase.from("athletes").insert({ ...base, klub_id: klubId }).select("id").single();
  if (error) return { error: athleteSaveError(error) };
  const perr = await saveAthletePoints(row.id, points);
  if (perr) return { error: `Atlet tersimpan, tapi poin gagal: ${perr}` };
  const prerr = await saveAthleteProfile(row.id, profile);
  if (prerr) return { error: `Atlet tersimpan, tapi data diri gagal: ${prerr}` };

  revalidateKlub(klubId); revalidatePath("/admin/atlet");
  redirect(`/admin/klub/${klubId}?saved=1`);
}

export async function updateAthlete(klubId: string, athleteId: string, _prev: AthleteFormState, formData: FormData): Promise<AthleteFormState> {
  const session = await requirePermission("klub.manage");
  await assertKlubInScope(session, klubId);
  await assertAthleteOwner(session, athleteId);
  const { data, state } = parseForm(athleteFormSchema, formData);
  if (!data) return state;
  const { base, profile } = splitAthleteInput(data);

  const supabase = await createServerSupabase();
  const systems = await fetchActivePointSystems(supabase);
  const { points, error: pointsErr } = readPointsFromForm(formData, systems);
  if (pointsErr) return { error: pointsErr };

  const dup = await iofIdTaken(base.iof_id, athleteId);
  if (dup) return { fieldErrors: { iof_id: dup } };
  const { data: row, error } = await supabase
    .from("athletes").update(base).eq("id", athleteId).eq("klub_id", klubId).select("id").maybeSingle();
  if (error) return { error: athleteSaveError(error) };
  if (!row) return { error: "Atlet tidak ditemukan." };
  const perr = await saveAthletePoints(athleteId, points);
  if (perr) return { error: `Atlet tersimpan, tapi poin gagal: ${perr}` };
  const prerr = await saveAthleteProfile(athleteId, profile);
  if (prerr) return { error: `Atlet tersimpan, tapi data diri gagal: ${prerr}` };

  revalidateKlub(klubId); revalidatePath("/admin/atlet");
  redirect(`/admin/klub/${klubId}?saved=1`);
}

export async function deleteAthlete(klubId: string, athleteId: string): Promise<{ error?: string }> {
  const session = await requirePermission("klub.manage");
  await assertKlubInScope(session, klubId);
  await assertAthleteOwner(session, athleteId);
  const supabase = await createServerSupabase();
  // Atlet yang pernah ikut event/delegasi tidak dihapus (nomor FiDi permanen); trigger 6200 juga menjaganya.
  if (await athleteHasHistory(supabase, athleteId)) return { error: ATHLETE_HISTORY_MSG };
  const { data: row, error } = await supabase
    .from("athletes").delete().eq("id", athleteId).eq("klub_id", klubId).select("id").maybeSingle();
  if (error) return { error: isHistoryBlock(error.message) ? ATHLETE_HISTORY_MSG : `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Atlet tidak ditemukan." };

  revalidateKlub(klubId);
  return {};
}

export async function loadMoreKlub(filters: import("./data").KlubFilters, page: number) {
  const session = await requirePermission("klub.manage");
  const { fetchKlub, fetchKlubAccounts, renderKlubRows } = await import("./data");
  const accounts = await fetchKlubAccounts();
  const { rows, hasMore } = await fetchKlub(filters, page, regionScope(session), accounts);
  return { rows: renderKlubRows(rows, page, accounts, session.role, session.userId, accountScope(session) !== null), hasMore };
}

/** Ganti kelas atlet (pengcab: klub di wilayahnya, termasuk atlet yang tidak ia input; pengprov: semua). */
export async function setAthleteClass(klubId: string, athleteId: string, cls: string): Promise<{ error?: string }> {
  const session = await requirePermission("klub.manage");
  await assertKlubInScope(session, klubId);
  const supabase = await createServerSupabase();
  const { data: prof } = await supabase.from("athlete_profiles").select("birth_date").eq("athlete_id", athleteId).maybeSingle();
  const chk = checkClass(cls, prof?.birth_date ?? null);
  if (chk?.status === "invalid") return { error: chk.message };
  const { error } = await supabase.rpc("set_athlete_class", { p_athlete_id: athleteId, p_class: cls });
  if (error) {
    if (/set_athlete_class/.test(error.message) && /function|schema cache/i.test(error.message)) return { error: "Fitur ganti kelas belum aktif: jalankan migrasi 20261209006300 terlebih dahulu." };
    return { error: error.message };
  }
  revalidateKlub(klubId);
  revalidatePath(`/admin/klub/${klubId}`);
  return {};
}

// ---- Dokumen legalitas klub (pengcab wilayahnya / pengprov; klub hanya melihat) ----
const LEGAL_PATH_RE = /^legalitas\/([a-f0-9-]{36})\/[a-f0-9-]{36}\.(pdf|jpe?g|png|webp)$/i;

/** Daftarkan berkas yang sudah diunggah klien ke legalitas/<klub>/<uuid>.<ext>. */
export async function addLegalDoc(klubId: string, file: { path: string; name: string }): Promise<{ error?: string }> {
  const session = await requirePermission("klub.manage");
  if (session.role === "klub") return { error: "Akun klub hanya dapat melihat dokumen legalitas." };
  await assertKlubInScope(session, klubId);
  const m = LEGAL_PATH_RE.exec(file.path);
  if (!m || m[1] !== klubId) return { error: "Lokasi berkas tidak valid." };
  const supabase = await createServerSupabase();
  const base = file.path.split("/").pop()!;
  const { data: objs, error: lerr } = await supabase.storage.from("dokumen").list(`legalitas/${klubId}`, { limit: 100, search: base });
  const obj = objs?.find((o) => o.name === base);
  if (lerr || !obj) return { error: "Berkas tidak ditemukan di penyimpanan. Coba unggah ulang." };
  const size = Number(obj.metadata?.size ?? 0), mime = String(obj.metadata?.mimetype ?? "");
  const drop = async (msg: string) => { await supabase.storage.from("dokumen").remove([file.path]); return { error: msg }; };
  if (!LEGAL_ACCEPT[mime]) return drop("Format tidak didukung. Gunakan PDF, JPG, PNG, atau WebP.");
  if (size <= 0 || size > LEGAL_MAX_BYTES) return drop("Ukuran berkas maksimal 1,5 MB.");
  const { error } = await supabase.from("klub_legal_docs").insert({ klub_id: klubId, path: file.path, name: String(file.name || base).slice(0, 120), size, mime });
  if (error) return drop(/LEGAL_LIMIT/.test(error.message) ? `Maksimal ${LEGAL_MAX_FILES} dokumen legalitas per klub.` : /klub_legal_docs/.test(error.message) && /exist|schema cache/i.test(error.message) ? "Fitur legalitas belum aktif: jalankan migrasi 20261209006400." : `Gagal menyimpan: ${error.message}`);
  revalidatePath(`/admin/klub/${klubId}`);
  revalidatePath("/admin/klub");
  revalidatePath("/admin/klub-saya");
  return {};
}

export async function deleteLegalDoc(klubId: string, docId: string): Promise<{ error?: string }> {
  const session = await requirePermission("klub.manage");
  if (session.role === "klub") return { error: "Akun klub hanya dapat melihat dokumen legalitas." };
  await assertKlubInScope(session, klubId);
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("klub_legal_docs").delete().eq("id", docId).eq("klub_id", klubId).select("path").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Dokumen tidak ditemukan." };
  await supabase.storage.from("dokumen").remove([row.path]);
  revalidatePath(`/admin/klub/${klubId}`);
  revalidatePath("/admin/klub");
  revalidatePath("/admin/klub-saya");
  return {};
}
