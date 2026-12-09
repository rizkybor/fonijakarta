"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { participantSchema, type ParticipantInput } from "@/lib/validations/participants";
import { ATHLETE_CLASSES } from "@/lib/validations/klub";
import { classAllowedForAge, isGenderMode, resolveEventClass } from "@/lib/eventClasses";
import { ageOn } from "@/lib/datetime";
import {
  classForAge, normalizeClass, normalizeGender, normKlub, normName, normPhone, parseBirthYear, parsePastedTable,
  type CheckinRow, type OriginType, type ParticipantRow, type ParticipantStatus,
} from "@/lib/participants";
import { computeSync, eventYear, expectedClasses, fetchPesertaEvent, fetchScopedKlubs, migrationHint, requirePeserta, scopeError, type PesertaEvent, type PesertaSession, type ScopedKlub } from "./data";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const likeExact = (v: string) => v.replace(/[\\%_]/g, (m) => `\\${m}`);
const revalidate = (eventId: string) => { revalidatePath(`/admin/peserta/${eventId}`); revalidatePath(`/admin/peserta/${eventId}/registrasi-ulang`); revalidatePath("/admin/peserta"); };

export type ParticipantFormState = (FormState<ParticipantInput> & { ok?: boolean; saved?: string; at?: number }) | undefined;

/** Tambah / ubah peserta. onsite = daftar di tempat (langsung berstatus Hadir, kembali ke layar registrasi ulang). */
export async function saveParticipant(eventId: string, pid: string | null, onsite: boolean, _prev: ParticipantFormState, formData: FormData): Promise<ParticipantFormState> {
  const r = await persistParticipant(eventId, pid, onsite, formData);
  if (!r?.ok) return r;
  if (onsite && !pid) redirect(`/admin/peserta/${eventId}/registrasi-ulang?added=${encodeURIComponent(r.saved ?? "")}`);
  redirect(`/admin/peserta/${eventId}?saved=1`);
}

/**
 * Tambah / ubah peserta dari panel samping di halaman peserta: tanpa pindah halaman, daftar diperbarui lewat refresh().
 * Ubah: id peserta dikirim di field _pid (diperiksa ulang lewat event_id + RLS).
 */
export async function saveParticipantInline(eventId: string, _prev: ParticipantFormState, formData: FormData): Promise<ParticipantFormState> {
  const raw = String(formData.get("_pid") ?? "");
  if (raw && !UUID.test(raw)) return { error: "Peserta tidak valid." };
  const r = await persistParticipant(eventId, raw || null, false, formData);
  if (r?.ok) refresh();
  return r;
}

/** Daftar di tempat dari panel registrasi ulang: langsung Hadir, tanpa pindah halaman (layar memuat ulang daftarnya sendiri). */
export async function onsiteParticipantInline(eventId: string, _prev: ParticipantFormState, formData: FormData): Promise<ParticipantFormState> {
  return persistParticipant(eventId, null, true, formData);
}

/** Data satu peserta untuk panel Ubah (klub peserta ikut dikirim bila tidak ada di daftar klub sesi). */
export async function participantForEdit(eventId: string, pid: string): Promise<{ row?: ParticipantRow; klub?: ScopedKlub | null; error?: string }> {
  const session = await requirePeserta("manage", eventId);
  if (!UUID.test(pid)) return { error: "Peserta tidak valid." };
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return { error: "Event tidak ditemukan." };
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("event_participants").select("*").eq("id", pid).eq("event_id", eventId).maybeSingle();
  if (!data) return { error: "Peserta tidak ditemukan atau di luar cakupan Anda." };
  const row = data as ParticipantRow;
  let klub: ScopedKlub | null = null;
  if (row.klub_id) {
    const scoped = await fetchScopedKlubs(session, evt);
    if (!scoped.some((k) => k.id === row.klub_id)) {
      const { data: k } = await supabase.from("klub").select("id, name, region, registered").eq("id", row.klub_id).maybeSingle();
      if (k) klub = { ...(k as ScopedKlub), registered: Boolean(k.registered) };
    }
  }
  return { row, klub };
}

async function persistParticipant(eventId: string, pid: string | null, onsite: boolean, formData: FormData): Promise<ParticipantFormState> {
  const session = await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return { error: "Event tidak ditemukan." };
  const { data, state } = parseForm(participantSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();

  let klub: ScopedKlub | null = null;
  if (data.klub_id) {
    const { data: k } = await supabase.from("klub").select("id, name, region, registered").eq("id", data.klub_id).maybeSingle();
    if (!k) return { fieldErrors: { klub_id: "Klub tidak ditemukan." }, error: "Klub tidak ditemukan." };
    klub = { ...(k as ScopedKlub), registered: Boolean((k as ScopedKlub).registered) };
  }
  const denied = scopeError(evt, klub, session);
  if (denied) return { fieldErrors: { klub_id: denied }, error: denied };

  if (data.athlete_id) {
    const { data: a } = await supabase.from("athletes").select("id, klub_id").eq("id", data.athlete_id).maybeSingle();
    if (!a || a.klub_id !== data.klub_id) return { fieldErrors: { athlete_id: "Atlet tidak sesuai dengan klub yang dipilih." }, error: "Atlet tidak sesuai dengan klub yang dipilih." };
  }
  if (data.class && !normalizeClass(data.class)) return { fieldErrors: { class: "Kelas tidak dikenal." }, error: "Kelas tidak dikenal." };
  // Kelas (migrasi 7000; dijaga juga oleh trigger database): kosong = kelas sesuai usia pada tanggal event;
  // boleh naik ke kelas di atas usia, tidak boleh turun di bawahnya; kelas harus dibuka di event.
  let birthDate: string | null = null;
  if (data.athlete_id) {
    const { data: prof } = await supabase.from("athlete_profiles").select("birth_date").eq("athlete_id", data.athlete_id).maybeSingle();
    birthDate = (prof?.birth_date as string | null) ?? null;
  }
  const age = birthDate ? ageOn(birthDate, evt.starts_at ?? new Date()) : data.birth_year ? eventYear(evt) - data.birth_year : null;
  const ageCls = classForAge(data.gender, age), chosen = normalizeClass(data.class);
  const genderMode = isGenderMode(evt.classes);
  if (!genderMode && chosen && ageCls && (chosen[0] !== ageCls[0] || !classAllowedForAge(chosen, age))) {
    const msg = chosen[0] !== ageCls[0] ? `Kelas ${chosen} tidak sesuai jenis kelamin; pilih kelas ${ageCls[0]}.` : `Kelas ${chosen} di bawah usia peserta (${age} th). Pilih ${ageCls} atau kelas di atasnya.`;
    return { fieldErrors: { class: msg }, error: msg };
  }
  const fit = resolveEventClass(chosen, ageCls, age, evt.classes, data.gender);
  if (fit.error) return { fieldErrors: { class: fit.error }, error: fit.error };
  if (!genderMode && chosen && fit.cls !== chosen) { const msg = `Kelas ${chosen} tidak dibuka di event ini. Pilih kelas lain atau kosongkan (otomatis ${fit.cls}).`; return { fieldErrors: { class: msg }, error: msg }; }
  const cls = fit.cls;

  // Cegah peserta ganda: nama + tahun lahir yang sama di event ini.
  let dupQ = supabase.from("event_participants").select("id").eq("event_id", eventId).ilike("name", likeExact(data.name)).eq("birth_year", data.birth_year).limit(1);
  if (pid) dupQ = dupQ.neq("id", pid);
  const { data: dup } = await dupQ;
  if (dup?.length) return { fieldErrors: { name: "Peserta dengan nama dan tahun lahir ini sudah terdaftar di event ini." }, error: "Peserta sudah terdaftar." };

  let prevStatus: ParticipantStatus | null = null, prevAt: string | null = null;
  let prevPay: { payment_status?: string | null; paid_at?: string | null } = {};
  if (pid) {
    const { data: cur } = await supabase.from("event_participants").select("*").eq("id", pid).eq("event_id", eventId).maybeSingle();
    if (!cur) return { error: "Peserta tidak ditemukan atau di luar cakupan Anda." };
    prevStatus = cur.status as ParticipantStatus; prevAt = cur.checked_in_at as string | null;
    prevPay = cur as typeof prevPay;
  }
  // Pembayaran (event berbayar saja; migrasi 5700).
  let pay: Record<string, unknown> = {};
  if (evt.is_paid) {
    const due = data.fee_amount ?? evt.fee_amount ?? 0;
    if (data.payment_status === "paid") {
      if (!data.payment_method) return { fieldErrors: { payment_method: "Pilih metode pembayaran." }, error: "Pilih metode pembayaran." };
      const newlyPaid = prevPay.payment_status !== "paid";
      const { data: { user } } = await supabase.auth.getUser();
      pay = {
        payment_status: "paid", payment_method: data.payment_method, paid_amount: data.paid_amount ?? due, payment_ref: data.payment_ref,
        paid_at: newlyPaid ? new Date().toISOString() : prevPay.paid_at ?? new Date().toISOString(),
        ...(newlyPaid ? { paid_by: user?.id ?? null } : {}),
      };
    } else {
      pay = { payment_status: data.payment_status, payment_method: null, paid_amount: null, paid_at: null, paid_by: null, payment_ref: data.payment_ref };
    }
    pay.fee_amount = data.fee_amount != null && data.fee_amount !== evt.fee_amount ? data.fee_amount : null;
  }
  const status: ParticipantStatus = onsite && !pid ? "checked_in" : data.status;
  const row = {
    event_id: eventId,
    klub_id: klub?.id ?? null,
    athlete_id: klub ? data.athlete_id : null,
    origin_type: (klub ? "klub" : data.origin_type === "klub" ? "perorangan" : data.origin_type) as OriginType,
    origin_name: data.origin_name,
    name: data.name.replace(/\s+/g, " "),
    gender: data.gender,
    birth_year: data.birth_year,
    phone: normPhone(data.phone),
    emergency_contact: data.emergency_contact,
    class: cls,
    bib: data.bib,
    status,
    checked_in_at: status === "checked_in" ? (prevStatus === "checked_in" ? prevAt : new Date().toISOString()) : null,
    notes: data.notes,
    ...pay,
    ...(pid ? {} : { source: onsite ? "onsite" : "manual" }),
  };
  const { error } = pid
    ? await supabase.from("event_participants").update(row).eq("id", pid).eq("event_id", eventId)
    : await supabase.from("event_participants").insert(row);
  if (error) {
    if (error.code === "23505" && /athlete/.test(error.message)) return { fieldErrors: { athlete_id: "Atlet ini sudah terdaftar di event ini." }, error: "Atlet ini sudah terdaftar di event ini." };
    if (error.code === "23505" && /bib/.test(error.message)) return { fieldErrors: { bib: "Nomor dada sudah dipakai peserta lain." }, error: "Nomor dada sudah dipakai peserta lain." };
    if (/row-level security/i.test(error.message)) return { error: "Anda tidak berwenang menyimpan peserta ini." };
    return { error: migrationHint(error.message) ?? "Gagal menyimpan." };
  }
  revalidate(eventId);
  return { ok: true, saved: row.name, at: Date.now() };
}

export async function deleteParticipant(eventId: string, pid: string): Promise<{ error?: string }> {
  await requirePeserta("manage", eventId);
  const supabase = await createServerSupabase();
  const { error, count } = await supabase.from("event_participants").delete({ count: "exact" }).eq("id", pid).eq("event_id", eventId);
  if (error) return { error: error.message };
  if (!count) return { error: "Peserta tidak ditemukan atau di luar cakupan Anda." };
  revalidate(eventId);
  return {};
}

/** Ubah status dari halaman kelola (termasuk Batal). */
export async function setParticipantStatus(eventId: string, pid: string, status: ParticipantStatus): Promise<{ error?: string }> {
  await requirePeserta("manage", eventId);
  if (!["registered", "checked_in", "no_show", "cancelled"].includes(status)) return { error: "Status tidak valid." };
  const supabase = await createServerSupabase();
  const { data: cur } = await supabase.from("event_participants").select("status").eq("id", pid).eq("event_id", eventId).maybeSingle();
  if (!cur) return { error: "Peserta tidak ditemukan atau di luar cakupan Anda." };
  if (cur.status === status) return {};
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("event_participants").update({
    status,
    checked_in_at: status === "checked_in" ? new Date().toISOString() : null,
    checked_in_by: status === "checked_in" ? user?.id ?? null : null,
  }).eq("id", pid).eq("event_id", eventId);
  if (error) return { error: error.message };
  revalidate(eventId);
  return {};
}

/** Ubah status bayar cepat dari tabel (Lunas memakai tagihan peserta, metode Transfer bila belum diisi). */
export async function setPaymentStatus(eventId: string, pid: string, status: "unpaid" | "paid" | "waived"): Promise<{ error?: string }> {
  await requirePeserta("manage", eventId);
  if (!["unpaid", "paid", "waived"].includes(status)) return { error: "Status bayar tidak valid." };
  const evt = await fetchPesertaEvent(eventId);
  if (!evt?.is_paid) return { error: "Event ini gratis." };
  const supabase = await createServerSupabase();
  const { data: cur } = await supabase.from("event_participants").select("payment_status, fee_amount, payment_method").eq("id", pid).eq("event_id", eventId).maybeSingle();
  if (!cur) return { error: "Peserta tidak ditemukan atau di luar cakupan Anda." };
  if (cur.payment_status === status) return {};
  const { data: { user } } = await supabase.auth.getUser();
  const patch = status === "paid"
    ? { payment_status: "paid", paid_amount: (cur.fee_amount as number | null) ?? evt.fee_amount ?? 0, payment_method: (cur.payment_method as string | null) ?? "transfer", paid_at: new Date().toISOString(), paid_by: user?.id ?? null }
    : { payment_status: status, paid_amount: null, payment_method: null, paid_at: null, paid_by: null };
  const { error } = await supabase.from("event_participants").update(patch).eq("id", pid).eq("event_id", eventId);
  if (error) return { error: migrationHint(error.message) ?? error.message };
  revalidate(eventId);
  return {};
}

/** Nomor dada otomatis untuk peserta yang belum punya (urut kelas lalu nama). Hanya Pengurus Provinsi agar penomoran tidak bentrok. */
export async function autoAssignBibs(eventId: string): Promise<{ error?: string; ok?: string }> {
  const session = await requirePeserta("manage", eventId);
  if (session.role === "cabang" && !session.organizer) return { error: "Nomor dada otomatis hanya bisa dibuat Pengurus Provinsi atau penyelenggara agar tidak bentrok antarwilayah." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("event_participants").select("id, name, class, bib, status").eq("event_id", eventId).not("status", "in", "(pending,rejected)");
  if (error) return { error: error.message };
  const rows = data ?? [];
  let next = rows.reduce((m, r) => Math.max(m, /^\d+$/.test(r.bib ?? "") ? Number(r.bib) : 0), 0);
  const order = (c: string | null) => { const i = (ATHLETE_CLASSES as readonly string[]).indexOf(c ?? ""); return i < 0 ? 999 : i; };
  const todo = rows.filter((r) => !r.bib && r.status !== "cancelled").sort((a, b) => order(a.class) - order(b.class) || a.name.localeCompare(b.name, "id"));
  if (!todo.length) return { ok: "Semua peserta sudah punya nomor dada." };
  const width = Math.max(3, String(next + todo.length).length);
  for (const r of todo) {
    next += 1;
    const { error: e } = await supabase.from("event_participants").update({ bib: String(next).padStart(width, "0") }).eq("id", r.id);
    if (e) return { error: `Gagal memberi nomor ${r.name}: ${e.message}` };
  }
  revalidate(eventId);
  return { ok: `${todo.length} peserta mendapat nomor dada.` };
}

export type KlubAthlete = { id: string; name: string; gender: "L" | "P" | null; class: string | null; member_no: string | null; birth_year: number | null; phone: string | null; inactive: boolean };

/** Atlet satu klub untuk dipilih di form peserta (cabang: hanya klub di wilayahnya). */
export async function klubAthletes(eventId: string, klubId: string): Promise<{ athletes: KlubAthlete[]; error?: string }> {
  const session = await requirePeserta("manage", eventId);
  if (!UUID.test(klubId)) return { athletes: [], error: "Klub tidak valid." };
  const supabase = await createServerSupabase();
  if (session.role === "cabang" && !session.organizer) {
    const { data: k } = await supabase.from("klub").select("region").eq("id", klubId).maybeSingle();
    if (!k || k.region !== session.region) return { athletes: [], error: "Klub di luar wilayah Anda." };
  }
  const { data, error } = await supabase.from("athletes").select("id, name, gender, class, member_no, status").eq("klub_id", klubId).order("name");
  if (error) return { athletes: [], error: error.message };
  const ids = (data ?? []).map((a) => a.id as string);
  const { data: prof } = ids.length ? await supabase.from("athlete_profiles").select("athlete_id, birth_date, phone").in("athlete_id", ids) : { data: [] };
  const pm = new Map((prof ?? []).map((p) => [p.athlete_id as string, p]));
  return {
    athletes: (data ?? []).map((a) => {
      const p = pm.get(a.id as string);
      return {
        id: a.id as string, name: a.name as string, gender: (a.gender === "L" || a.gender === "P" ? a.gender : null), class: (a.class as string) ?? null,
        member_no: (a.member_no as string) ?? null, birth_year: p?.birth_date ? Number(String(p.birth_date).slice(0, 4)) : null,
        phone: (p?.phone as string) ?? null, inactive: a.status === "inactive",
      };
    }),
  };
}

// ---------- Kelas yang dibuka ----------

/**
 * Pindahkan peserta yang kelasnya tidak dibuka di event ke kelas dibuka terdekat (M14 → M18, master → 21).
 * Peserta yang sudah punya hasil tidak diubah. Kelas di data atlet klub tidak disentuh.
 */
export async function adjustEventClasses(eventId: string): Promise<{ error?: string }> {
  await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return { error: "Event tidak ditemukan." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("event_participants").select("id, name, class, gender, birth_year, athlete_id, rank, result_status, status")
    .eq("event_id", eventId).not("status", "in", "(pending,rejected,cancelled)");
  if (error) return { error: migrationHint(error.message) ?? error.message };
  type R = { id: string; name: string; class: string | null; gender: "L" | "P"; birth_year: number | null; athlete_id: string | null; rank: number | null; result_status: string | null };
  const rows = (data ?? []) as R[];
  const exp = await expectedClasses(evt, rows);
  const left: string[] = [];
  let moved = 0;
  for (const p of rows) {
    const want = exp.get(p.id)?.expected;
    if (!want || want === p.class) continue;
    if (p.rank != null || p.result_status != null) { left.push(`${p.name} (sudah punya hasil)`); continue; }
    const { error: uerr } = await supabase.from("event_participants").update({ class: want }).eq("id", p.id).eq("event_id", eventId);
    if (uerr) left.push(`${p.name} (${/row-level security/i.test(uerr.message) ? "di luar cakupan Anda" : uerr.message})`);
    else moved++;
  }
  if (moved) revalidate(eventId);
  if (left.length) return { error: `${moved} peserta disesuaikan. Belum bisa: ${left.slice(0, 8).join(", ")}${left.length > 8 ? `, dan ${left.length - 8} lainnya` : ""}.` };
  return {};
}

// ---------- Pilih dari klub & atlet ----------

export type BulkAddResult = { error?: string; added?: number; skipped?: { name: string; reason: string }[] };

/**
 * Tambah banyak atlet sekaligus dari daftar klub & atlet SISDAT. Semua aturan dicek ulang di server:
 * cakupan wilayah, jenis pendaftaran, atlet aktif, jenis kelamin, dan belum terdaftar di event ini.
 * classMode: "auto" = dari tahun lahir & jenis kelamin (cadangan: kelas di data atlet); "athlete" = kelas di data atlet dulu.
 */
export async function addFromAthletes(eventId: string, athleteIds: string[], classMode: "auto" | "athlete"): Promise<BulkAddResult> {
  const session = await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return { error: "Event tidak ditemukan." };
  const ids = [...new Set(athleteIds.filter((v) => UUID.test(v)))];
  if (!ids.length) return { error: "Pilih minimal satu atlet." };
  if (ids.length > 1000) return { error: "Maksimal 1.000 atlet sekali tambah." };
  const supabase = await createServerSupabase();
  type A = { id: string; klub_id: string; name: string; gender: string | null; class: string | null; status: string | null };
  const athletes: A[] = [];
  for (let i = 0; i < ids.length; i += 300) {
    const { data, error } = await supabase.from("athletes").select("id, klub_id, name, gender, class, status").in("id", ids.slice(i, i + 300));
    if (error) return { error: error.message };
    athletes.push(...((data ?? []) as A[]));
  }
  const klubs = new Map((await fetchScopedKlubs(session, evt)).map((k) => [k.id, k]));
  const birth = new Map<string, { year: number | null; date: string | null; phone: string | null }>();
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await supabase.from("athlete_profiles").select("athlete_id, birth_date, phone").in("athlete_id", ids.slice(i, i + 300));
    for (const p of data ?? []) birth.set(p.athlete_id as string, { year: p.birth_date ? Number(String(p.birth_date).slice(0, 4)) : null, date: (p.birth_date as string) ?? null, phone: (p.phone as string) ?? null });
  }
  const takenSet = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data: taken } = await supabase.from("event_participants").select("athlete_id").eq("event_id", eventId).not("athlete_id", "is", null).order("id").range(from, from + 999);
    for (const t of taken ?? []) takenSet.add(t.athlete_id as string);
    if ((taken?.length ?? 0) < 1000) break;
  }
  const year = eventYear(evt);

  const skipped: { name: string; reason: string }[] = [];
  const rows: Record<string, unknown>[] = [];
  for (const a of athletes.sort((x, y) => x.name.localeCompare(y.name, "id"))) {
    const klub = klubs.get(a.klub_id) ?? null;
    const denied = klub ? scopeError(evt, klub, session) : "Klub di luar cakupan Anda.";
    if (denied) { skipped.push({ name: a.name, reason: denied }); continue; }
    if (takenSet.has(a.id)) { skipped.push({ name: a.name, reason: "Sudah terdaftar di event ini." }); continue; }
    if (a.status === "inactive") { skipped.push({ name: a.name, reason: "Atlet berstatus tidak aktif." }); continue; }
    const gender = a.gender === "L" || a.gender === "P" ? a.gender : null;
    if (!gender) { skipped.push({ name: a.name, reason: "Jenis kelamin atlet belum diisi." }); continue; }
    const prof = birth.get(a.id);
    // Kelas (migrasi 7000): "auto" = kelas sesuai usia; "athlete" = kelas di data atlet bila sah untuk usianya (boleh naik).
    const age = prof?.date ? ageOn(prof.date, evt.starts_at ?? new Date()) : prof?.year ? year - prof.year : null;
    const fit = resolveEventClass(classMode === "athlete" ? normalizeClass(a.class) : null, classForAge(gender, age), age, evt.classes, gender);
    if (fit.error) { skipped.push({ name: a.name, reason: fit.error }); continue; }
    rows.push({
      event_id: eventId, klub_id: klub!.id, athlete_id: a.id, origin_type: "klub", name: a.name.replace(/\s+/g, " "), gender,
      birth_year: prof?.year ?? null, phone: normPhone(prof?.phone ?? null), class: fit.cls,
      source: "sisdat",
    });
    takenSet.add(a.id);
  }
  if (athletes.length < ids.length) skipped.push({ name: `${ids.length - athletes.length} atlet`, reason: "Tidak ditemukan atau di luar cakupan Anda." });
  for (let i = 0; i < rows.length; i += 200) {
    const batch = rows.slice(i, i + 200);
    const { error } = await supabase.from("event_participants").insert(batch);
    if (error) {
      if (/row-level security/i.test(error.message)) return { error: "Anda tidak berwenang menambahkan sebagian peserta ini.", added: i, skipped };
      return { error: `Gagal menyimpan: ${migrationHint(error.message)}`, added: i, skipped };
    }
  }
  if (rows.length) revalidate(eventId);
  revalidatePath(`/admin/peserta/${eventId}/pilih`);
  return { added: rows.length, skipped };
}

// ---------- Sinkronkan data ----------

export type SyncResult = { error?: string; added?: number; updated?: number; skipped?: { name: string; reason: string }[] };

/**
 * Terapkan sinkronisasi yang dipilih: tambah atlet baru (aturan sama dengan addFromAthletes) dan perbarui data peserta
 * dari data atlet. Daftar perubahan dihitung ulang di server; id dari klien hanya dipakai sebagai pilihan.
 */
export async function applySync(eventId: string, addIds: string[], updateIds: string[], classMode: "auto" | "athlete"): Promise<SyncResult> {
  const session = await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return { error: "Event tidak ditemukan." };
  if (!addIds.length && !updateIds.length) return { error: "Pilih minimal satu perubahan." };

  let added = 0;
  const skipped: { name: string; reason: string }[] = [];
  if (addIds.length) {
    const r = await addFromAthletes(eventId, addIds, classMode);
    if (r.error) return { error: r.error, added: r.added, skipped: r.skipped };
    added = r.added ?? 0;
    skipped.push(...(r.skipped ?? []));
  }

  let updated = 0;
  if (updateIds.length) {
    const want = new Set(updateIds.filter((v) => UUID.test(v)));
    const plan = await computeSync(session, evt, classMode);
    const supabase = await createServerSupabase();
    for (const u of plan.updates.filter((x) => want.has(x.id))) {
      const patch: Record<string, unknown> = {};
      for (const c of u.changes) patch[c.field] = c.field === "birth_year" ? (c.to ? Number(c.to) : null) : c.to;
      const { error } = await supabase.from("event_participants").update(patch).eq("id", u.id).eq("event_id", eventId);
      if (error) skipped.push({ name: u.name, reason: /row-level security/i.test(error.message) ? "Anda tidak berwenang mengubah peserta ini." : `Gagal diperbarui: ${error.message}` });
      else updated++;
    }
  }
  if (added || updated) revalidate(eventId);
  revalidatePath(`/admin/peserta/${eventId}/sinkron`);
  return { added, updated, skipped };
}

// ---------- Impor ----------

export type ImportRow = {
  line: number; name: string; gender: "L" | "P" | null; birth_year: number | null; phone: string | null;
  klub_id: string | null; klub_name: string | null; athlete_id: string | null; class: string | null;
  origin_type: OriginType; origin_name: string | null; emergency_contact: string | null; bib: string | null; notes: string | null;
  level: "ok" | "warn" | "error" | "skip"; messages: string[]; note: string | null;
};
export type ImportResult = { error?: string; rows?: ImportRow[]; recognized?: string[]; inserted?: number };

const SCHOOL_RE = /\b(sd|smp|sma|smk|mts|ma|man|sman|smpn|sdn|smkn|sekolah|universitas|univ|kampus|politeknik|institut|stie|stmik|sispala|mapala|pramuka)\b/i;

async function analyzeImport(session: PesertaSession, evt: PesertaEvent, text: string): Promise<ImportResult> {
  const parsed = parsePastedTable(text);
  if (parsed.error) return { error: parsed.error };
  if (parsed.rows.length > 1000) return { error: "Maksimal 1.000 baris per impor." };
  const supabase = await createServerSupabase();
  const klubs = await fetchScopedKlubs(session, evt);
  const byName = new Map<string, ScopedKlub>(), byLoose = new Map<string, ScopedKlub[]>();
  for (const k of klubs) { byName.set(normName(k.name), k); const l = normKlub(k.name); byLoose.set(l, [...(byLoose.get(l) ?? []), k]); }
  const findKlub = (v: string) => byName.get(normName(v)) ?? ((byLoose.get(normKlub(v)) ?? []).length === 1 ? byLoose.get(normKlub(v))![0] : undefined);

  // Atlet klub yang muncul di tempelan, untuk dicocokkan per nama.
  const klubIds = [...new Set(parsed.rows.map((r) => (r.values.klub ? findKlub(r.values.klub)?.id : undefined)).filter(Boolean))] as string[];
  const athletes = new Map<string, { id: string; name: string; gender: string | null; class: string | null }[]>();
  if (klubIds.length) {
    const { data } = await supabase.from("athletes").select("id, klub_id, name, gender, class").in("klub_id", klubIds);
    for (const a of data ?? []) { const key = `${a.klub_id}|${normName(a.name as string)}`; athletes.set(key, [...(athletes.get(key) ?? []), a as { id: string; name: string; gender: string | null; class: string | null }]); }
  }
  const { data: existing } = await supabase.from("event_participants").select("athlete_id, name, birth_year, bib").eq("event_id", evt.id);
  const takenAthletes = new Set((existing ?? []).map((e) => e.athlete_id).filter(Boolean));
  const takenPeople = new Set((existing ?? []).map((e) => `${normName(e.name)}|${e.birth_year ?? ""}`));
  const takenBibs = new Set((existing ?? []).map((e) => (e.bib ?? "").toLowerCase()).filter(Boolean));
  const year = eventYear(evt);

  const rows: ImportRow[] = parsed.rows.map(({ line, values: v }) => {
    const messages: string[] = []; let level = "ok" as ImportRow["level"]; let note: string | null = null;
    const fail = (m: string) => { messages.push(m); level = "error"; };
    const warn = (m: string) => { messages.push(m); if (level === "ok") level = "warn"; };
    const name = (v.name ?? "").replace(/\s+/g, " ").trim();
    if (name.length < 2) fail("Nama kosong atau terlalu pendek.");

    let klub: ScopedKlub | undefined; let origin_type: OriginType = "perorangan"; let origin_name: string | null = v.origin?.trim() || null;
    if (v.klub?.trim()) {
      klub = findKlub(v.klub);
      if (!klub) {
        if (evt.registration_mode === "umum" && (session.role !== "cabang" || session.organizer)) { origin_type = "komunitas"; origin_name = origin_name ?? v.klub.trim(); warn(`Klub "${v.klub}" tidak ada di daftar klub FONI; dicatat sebagai asal.`); }
        else fail(session.role === "cabang" && !session.organizer ? `Klub "${v.klub}" tidak ditemukan di wilayah Anda.` : `Klub "${v.klub}" tidak ditemukan di daftar klub FONI.`);
      }
    } else if (origin_name) origin_type = SCHOOL_RE.test(origin_name) ? "sekolah" : "komunitas";
    if (klub) origin_type = "klub";
    else if (level !== "error" && evt.registration_mode !== "umum") warn("Tanpa klub: dicatat sebagai peserta tanpa klub.");
    const scope = scopeError(evt, klub ?? null, session);
    if (scope && level !== "error") fail(scope);

    let athlete_id: string | null = null; let athleteGender: string | null = null; let athleteClass: string | null = null;
    if (klub && name) {
      const matches = athletes.get(`${klub.id}|${normName(name)}`) ?? [];
      if (matches.length === 1) { athlete_id = matches[0].id; athleteGender = matches[0].gender; athleteClass = matches[0].class; }
      else if (matches.length > 1) warn("Ada lebih dari satu atlet bernama sama di klub ini; tautkan manual setelah impor.");
      if (!athlete_id) note = "Belum terdaftar sebagai atlet";
    }

    let gender = normalizeGender(v.gender);
    if (!gender && (athleteGender === "L" || athleteGender === "P")) gender = athleteGender;
    if (!gender) fail(v.gender ? `Jenis kelamin "${v.gender}" tidak dikenali (pakai L/P).` : "Jenis kelamin kosong.");
    const birth_year = parseBirthYear(v.birth);
    if (v.birth && !birth_year) warn(`Tahun lahir "${v.birth}" tidak terbaca.`);
    let cls = normalizeClass(v.class);
    if (v.class && !cls) warn(`Kelas "${v.class}" tidak dikenal; dihitung otomatis.`);
    // Kelas (migrasi 7000): kelas di tempelan dipakai bila sah untuk usia (boleh naik); kosong/di bawah usia → kelas usia.
    const age = birth_year ? year - birth_year : null, byAge = classForAge(gender, age);
    const r = resolveEventClass(cls ?? (byAge ? null : normalizeClass(athleteClass)), byAge, age, evt.classes, gender);
    if (r.error) fail(r.error);
    else if (isGenderMode(evt.classes)) { /* Men & Women: kelas dari jenis kelamin */ }
    else if (cls && r.cls !== cls) warn(`Kelas ${cls} ${byAge && !classAllowedForAge(cls, age) ? "di bawah usia" : "tidak dibuka"}; diganti ${r.cls}.`);
    else if (!cls && r.cls && byAge && r.cls !== byAge) warn(`Kelas usia ${byAge} tidak dibuka; dinaikkan ke ${r.cls}.`);
    cls = r.cls;
    if (!cls) warn("Kelas belum bisa ditentukan (isi tahun lahir atau kelas).");
    if (!birth_year && level !== "error") warn("Tahun lahir kosong.");
    const phone = normPhone(v.phone);
    if (!phone && level !== "error") warn("WA belum diisi.");
    let bib = v.bib?.trim().slice(0, 12) || null;
    if (bib && takenBibs.has(bib.toLowerCase())) { warn(`Nomor dada ${bib} sudah dipakai; dikosongkan.`); bib = null; }

    if (level !== "error") {
      const person = `${normName(name)}|${birth_year ?? ""}`;
      if ((athlete_id && takenAthletes.has(athlete_id)) || takenPeople.has(person)) { level = "skip"; messages.unshift("Sudah terdaftar di event ini; dilewati."); }
      else { if (athlete_id) takenAthletes.add(athlete_id); takenPeople.add(person); if (bib) takenBibs.add(bib.toLowerCase()); }
    }
    return {
      line, name, gender, birth_year, phone, klub_id: klub?.id ?? null, klub_name: klub?.name ?? null, athlete_id, class: cls,
      origin_type, origin_name, emergency_contact: v.emergency?.trim().slice(0, 150) || null, bib, notes: v.notes?.trim().slice(0, 500) || null,
      level, messages, note,
    };
  });
  const labels: Record<string, string> = { name: "Nama", gender: "Jenis kelamin", birth: "Tahun lahir", phone: "WA", klub: "Klub", class: "Kelas", origin: "Asal", emergency: "Kontak darurat", bib: "Nomor dada", notes: "Catatan" };
  return { rows, recognized: parsed.headers.map((h, i) => (parsed.fields[i] ? `${h} → ${labels[parsed.fields[i]!]}` : `${h} → (diabaikan)`)) };
}

export async function previewImport(eventId: string, text: string): Promise<ImportResult> {
  const session = await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return { error: "Event tidak ditemukan." };
  if (text.length > 500_000) return { error: "Teks terlalu panjang." };
  return analyzeImport(session, evt, text);
}

export async function commitImport(eventId: string, text: string): Promise<ImportResult> {
  const session = await requirePeserta("manage", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) return { error: "Event tidak ditemukan." };
  if (text.length > 500_000) return { error: "Teks terlalu panjang." };
  const res = await analyzeImport(session, evt, text);
  if (res.error || !res.rows) return res;
  const good = res.rows.filter((r) => r.level === "ok" || r.level === "warn");
  if (!good.length) return { ...res, inserted: 0 };
  const supabase = await createServerSupabase();
  for (let i = 0; i < good.length; i += 200) {
    const batch = good.slice(i, i + 200).map((r) => ({
      event_id: eventId, klub_id: r.klub_id, athlete_id: r.athlete_id, origin_type: r.origin_type, origin_name: r.origin_name,
      name: r.name, gender: r.gender, birth_year: r.birth_year, phone: r.phone, emergency_contact: r.emergency_contact,
      class: r.class, bib: r.bib, notes: r.notes, source: "import",
    }));
    const { error } = await supabase.from("event_participants").insert(batch);
    if (error) return { error: `Gagal menyimpan baris ${i + 1}–${i + batch.length}: ${migrationHint(error.message)}`, rows: res.rows, inserted: i };
  }
  revalidate(eventId);
  return { ...res, inserted: good.length };
}

// ---------- Registrasi ulang ----------

export type CheckinPayResult = { error?: string; status?: ParticipantStatus; checked_in_at?: string | null; payment_status?: "unpaid" | "paid" | "waived"; paid_amount?: number | null; already?: boolean };

/** Terima pembayaran di meja registrasi ulang (event berbayar), sekaligus tandai hadir. */
export async function checkinPay(eventId: string, pid: string, method: "tunai" | "transfer" | "qris" | "lainnya", amount: number, checkin: boolean): Promise<CheckinPayResult> {
  await requirePeserta("checkin", eventId);
  if (!UUID.test(pid)) return { error: "Peserta tidak valid." };
  if (!Number.isInteger(amount) || amount < 0) return { error: "Nominal tidak valid." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("checkin_pay", { p_id: pid, p_method: method, p_amount: amount, p_checkin: checkin });
  if (error) return { error: migrationHint(error.message) ?? error.message };
  const r = (Array.isArray(data) ? data[0] : data) as { status: ParticipantStatus; checked_in_at: string | null; payment_status: "unpaid" | "paid" | "waived"; paid_amount: number | null; already: boolean } | undefined;
  revalidatePath(`/admin/peserta/${eventId}`);
  return { status: r?.status, checked_in_at: r?.checked_in_at ?? null, payment_status: r?.payment_status, paid_amount: r?.paid_amount ?? null, already: Boolean(r?.already) };
}

export async function checkinRows(eventId: string): Promise<{ rows: CheckinRow[]; error?: string }> {
  await requirePeserta("checkin", eventId);
  if (!UUID.test(eventId)) return { rows: [], error: "Event tidak valid." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("checkin_list", { p_event_id: eventId });
  if (error) return { rows: [], error: migrationHint(error.message) ?? error.message };
  return { rows: (data ?? []) as CheckinRow[] };
}

export async function checkinSet(eventId: string, pid: string, status: "checked_in" | "registered" | "no_show"): Promise<{ error?: string; status?: ParticipantStatus; checked_in_at?: string | null; already?: boolean }> {
  await requirePeserta("checkin", eventId);
  if (!UUID.test(pid)) return { error: "Peserta tidak valid." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("checkin_set", { p_id: pid, p_status: status });
  if (error) return { error: error.message };
  const r = (Array.isArray(data) ? data[0] : data) as { status: ParticipantStatus; checked_in_at: string | null; already: boolean } | undefined;
  revalidatePath(`/admin/peserta/${eventId}`);
  return { status: r?.status ?? status, checked_in_at: r?.checked_in_at ?? null, already: Boolean(r?.already) };
}
