"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hasPermission, requirePermission } from "@/lib/auth/admin";
import { canSetCertificate, ownerName, ownsEvent, requireEventsAccess } from "./access";
import { readSigners, removeSignatureFiles } from "@/lib/certSigners";
import type { CertSigner } from "@/lib/validations/events";
import { certTexts, certTextsToStore } from "@/lib/certTexts";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatIndoRange } from "@/lib/dates";
import { eventSchema, type EventInput } from "@/lib/validations/events";
import { parseForm, type FormState } from "@/lib/validations/parse";

export type EventFormState = FormState<EventInput>;

function revalidateEvents(...ids: string[]) {
  revalidatePath("/");
  revalidatePath("/events");
  for (const id of ids) revalidatePath(`/events/${id}`);
  revalidatePath("/admin/events");
  revalidatePath("/admin/peserta");
}

/** Kolom `date` (teks) masih dibaca halaman publik, jadi dihasilkan dari starts_at/ends_at. */
function toRow(data: EventInput) {
  // Event gratis: kosongkan biaya & info pembayaran.
  const pay = data.is_paid ? {} : { fee_amount: null, payment_info: null };
  // Tautan YAAP hanya untuk event "Terbuka untuk umum".
  // Event lewat YAAP: biaya & pembayaran diatur di YAAP, jadi pengaturan biaya SISDAT dikosongkan.
  const yaap = data.registration_mode !== "umum" ? { yaap_event_id: null }
    : data.yaap_event_id ? { is_paid: false, fee_amount: null, payment_info: null, onsite_payment: false } : {};
  return { ...data, ...pay, ...yaap, date: formatIndoRange(data.starts_at, data.ends_at) };
}
/** Kolom dari migrasi terbaru (4800 contacts, 5000 show_in_calendar, 5500 registration_mode, 5700 biaya, 5800 persetujuan, 5900 batas & kuota pendaftaran, 6000 sertifikat & poin, 6700 kelas dibuka, 7200 relay, 7900 daftar pengambilan); bila belum dijalankan, simpan tanpa kolom itu agar form tetap berfungsi. */
const OPTIONAL_COLS = ["contacts", "show_in_calendar", "registration_mode", "is_paid", "fee_amount", "payment_info", "onsite_payment", "approval_status", "registration_deadline", "quota", "classes", "relay_enabled", "relay_class_mode", "relay_min", "relay_max", "pickup_racepack", "pickup_konsumsi", "certificate_mode", "certificate_top", "cert_texts", "cert_default_signer", "cert_stamp", "cert_signers", "point_system_ids", "online_registration", "yaap_event_id"] as const;
const missingCol = (e: { message?: string } | null) =>
  e?.message && /column|schema cache/i.test(e.message) ? OPTIONAL_COLS.find((c) => e.message!.includes(c)) ?? null : null;
type Row = Record<string, unknown>;
async function withFallback<T>(row: Row, run: (r: Row) => PromiseLike<{ data: T; error: { message: string } | null }>) {
  let res = await run(row);
  for (let i = 0; i < OPTIONAL_COLS.length; i++) {
    const col = missingCol(res.error);
    if (!col) break;
    const { [col]: _drop, ...rest } = row; void _drop; row = rest;
    res = await run(row);
  }
  return res;
}

/** Teks sertifikat dari form (cert_winner_heading, cert_participant_label, …); hanya yang berbeda dari bawaan disimpan. */
const certTextsFromForm = (formData: FormData) => {
  const f = (k: string) => formData.get(k);
  return certTextsToStore(certTexts({
    winner: { heading: f("cert_winner_heading"), label: f("cert_winner_label"), sentence: f("cert_winner_sentence") },
    participant: { heading: f("cert_participant_heading"), label: f("cert_participant_label"), sentence: f("cert_participant_sentence") },
  }));
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Sistem poin yang dihitung event ini (hanya Pengurus Provinsi; untuk penyelenggara cabang/klub diabaikan juga oleh trigger). */
const pointSystems = (formData: FormData) => [...new Set(formData.getAll("point_system_ids").map(String).filter((v) => UUID_RE.test(v)))];

/** Event baru/ubahan Pengurus Cabang/Klub: tombol "Simpan draf" (intent=draft) atau "Ajukan persetujuan" (intent=submit). */
const intentStatus = (formData: FormData) => {
  const v = formData.get("intent");
  return v === "draft" ? "draft" : v === "submit" ? "pending" : null;
};

/** Klub pemilik event: centang "Ajukan fasilitas pendaftaran online" (hanya berarti untuk event Terbuka untuk umum). */
const wantsOnlineRegistration = (formData: FormData, row: Row) =>
  row.registration_mode === "umum" && formData.get("online_registration_request") === "on";

/** Jumlah penanda tangan isian yang disimpan: pilihan 1/2 tanda tangan dikurangi tanda tangan Ketua Umum. */
function customSlots(formData: FormData, defaultSigner: boolean) {
  const total = formData.get("cert_signer_count") === "1" ? 1 : 2;
  return Math.max(0, total - (defaultSigner ? 1 : 0));
}

export async function createEvent(_prev: EventFormState, formData: FormData): Promise<EventFormState> {
  const session = await requireEventsAccess();
  const { access } = session;
  if (!access.full && !access.own) return { error: "Anda tidak berwenang membuat event." };
  const { data, state } = parseForm(eventSchema, formData);
  if (!data) return state;

  const row: Row = toRow(data);
  const certOk = canSetCertificate(session);
  if (!certOk) { row.certificate_mode = "none"; row.certificate_top = 3; }
  row.cert_texts = certOk ? certTextsFromForm(formData) : {};
  // Tanda tangan Ketua Umum & stempel FONI DKI hanya untuk event Pengprov.
  row.cert_default_signer = certOk && access.full && formData.get("cert_default_signer") === "on";
  row.cert_stamp = certOk && access.full && formData.get("cert_stamp") === "on";
  const sig = certOk ? await readSigners(formData, []) : { signers: [], uploaded: [] as string[], error: undefined };
  if (sig.error) return { error: sig.error };
  row.cert_signers = row.certificate_mode === "none" ? [] : sig.signers.slice(0, customSlots(formData, Boolean(row.cert_default_signer)));
  if (access.full) row.point_system_ids = pointSystems(formData);
  if (!access.full) {
    // Pemilik & wilayah diisi trigger database dari akun yang login.
    row.approval_status = intentStatus(formData) ?? "pending";
    if (!row.organizer) row.organizer = ownerName(session);
    if (session.role !== "klub" && row.registration_mode === "internal") row.registration_mode = "antar_klub";
    if (session.role === "klub") row.online_registration = wantsOnlineRegistration(formData, row) ? "requested" : "off";
  } else if (row.registration_mode === "internal") row.registration_mode = "antar_klub";

  const supabase = await createServerSupabase();
  const { data: saved, error } = await withFallback(row, (r) => supabase.from("events").insert(r).select("id, approval_status").single());
  if (error || !saved) { await removeSignatureFiles(sig.uploaded); return { error: `Gagal menyimpan: ${error?.message ?? "tidak ada data."}` }; }

  revalidateEvents(saved.id);
  redirect(access.full ? "/admin/events?saved=1" : `/admin/events/${saved.id}?saved=${saved.approval_status === "pending" ? "submitted" : "1"}`);
}

export async function updateEvent(id: string, _prev: EventFormState, formData: FormData): Promise<EventFormState> {
  const session = await requireEventsAccess();
  const supabase = await createServerSupabase();
  const { data: cur } = await supabase.from("events").select("*").eq("id", id).maybeSingle(); // "*": tetap jalan sebelum migrasi 5800
  if (!cur) return { error: "Event tidak ditemukan." };
  const owner = ownsEvent(session, cur);
  if (!session.access.full && !owner) return { error: "Anda tidak berwenang mengubah event ini." };
  const { data, state } = parseForm(eventSchema, formData);
  if (!data) return state;

  const row: Row = toRow(data);
  if (row.registration_mode === "internal" && cur.owner_level !== "klub") row.registration_mode = "antar_klub";
  const oldSigners = (Array.isArray(cur.cert_signers) ? cur.cert_signers : []) as CertSigner[];
  // Tanpa hak sertifikat (events.results dinonaktifkan): pengaturan sertifikat yang tersimpan tidak diubah.
  const certOk = canSetCertificate(session);
  if (!certOk) { row.certificate_mode = cur.certificate_mode ?? "none"; row.certificate_top = cur.certificate_top ?? 3; }
  row.cert_texts = certOk ? certTextsFromForm(formData) : (cur.cert_texts ?? {});
  if (certOk && session.access.full) {
    row.cert_default_signer = formData.get("cert_default_signer") === "on";
    row.cert_stamp = formData.get("cert_stamp") === "on";
  } else { row.cert_default_signer = cur.cert_default_signer ?? false; row.cert_stamp = cur.cert_stamp ?? false; }
  const sig = certOk ? await readSigners(formData, oldSigners) : { signers: oldSigners, uploaded: [] as string[], error: undefined };
  if (sig.error) return { error: sig.error };
  row.cert_signers = row.certificate_mode === "none" || !certOk ? oldSigners : sig.signers.slice(0, customSlots(formData, Boolean(row.cert_default_signer)));
  if (session.access.full) row.point_system_ids = pointSystems(formData);
  let submitted = false;
  if (owner && !session.access.full) {
    const want = intentStatus(formData);
    // Event yang sudah tayang tidak bisa ditarik ke draf; perubahan isi inti otomatis diajukan ulang oleh trigger.
    if (want === "pending" && cur.approval_status !== "approved") { row.approval_status = "pending"; submitted = cur.approval_status !== "pending"; }
    if (want === "draft" && cur.approval_status !== "approved") row.approval_status = "draft";
    if (cur.owner_level === "klub" && "online_registration" in cur) {
      const curOnline = cur.online_registration ?? "off";
      if (!wantsOnlineRegistration(formData, row)) { if (curOnline !== "off") row.online_registration = "off"; }
      else if (curOnline === "off" || curOnline === "rejected") row.online_registration = "requested";
    }
  }
  const { data: saved, error } = await withFallback(row, (r) => supabase.from("events").update(r).eq("id", id).select("id, approval_status").maybeSingle());
  if (error || !saved) { await removeSignatureFiles(sig.uploaded); return { error: error ? `Gagal menyimpan: ${error.message}` : "Event tidak ditemukan." }; }
  // Tanda tangan lama yang diganti/dihapus tidak dipakai lagi.
  const kept = new Set((row.cert_signers as CertSigner[]).map((x) => x.signature));
  await removeSignatureFiles(oldSigners.map((x) => x.signature).filter((p) => !kept.has(p)));

  revalidateEvents(id);
  if (session.access.full) redirect("/admin/events?saved=1");
  const resubmitted = cur.approval_status === "approved" && saved.approval_status === "pending";
  redirect(`/admin/events/${id}?saved=${submitted || resubmitted ? "submitted" : "1"}`);
}

export async function deleteEvent(id: string): Promise<{ error?: string }> {
  await requireEventsAccess();
  const supabase = await createServerSupabase();
  // RLS: Pengprov (events.manage) semua; pemilik hanya event yang belum disetujui.
  const { data: row, error } = await supabase.from("events").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Event tidak ditemukan atau sudah disetujui (hubungi penyetuju untuk menghapusnya)." };

  revalidateEvents(id);
  return {};
}

/** Setujui / tolak event milik Cabang/Klub (RPC review_event; notifikasi ke pemilik). */
export async function reviewEvent(id: string, approve: boolean, note: string): Promise<{ error?: string }> {
  await requirePermission("events.review");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("review_event", { p_id: id, p_approve: approve, p_note: note.trim() || null });
  if (error) return { error: /review_event/.test(error.message) ? "Fitur persetujuan belum aktif: jalankan migrasi 5800." : error.message };
  revalidateEvents(id);
  revalidatePath(`/admin/events/${id}`);
  return {};
}

/** Setujui / tolak fasilitas pendaftaran online event klub (RPC review_online_registration, migrasi 8200). */
export async function reviewOnlineRegistration(id: string, approve: boolean, note: string): Promise<{ error?: string }> {
  await requirePermission("events.review");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("review_online_registration", { p_id: id, p_approve: approve, p_note: note.trim() || null });
  if (error) return { error: /review_online_registration/.test(error.message) ? "Fitur ini belum aktif: jalankan migrasi 8200." : error.message };
  revalidateEvents(id);
  revalidatePath(`/admin/events/${id}`);
  return {};
}

export async function loadMoreEvents(filters: import("./data").EventFilters, page: number) {
  const session = await requireEventsAccess();
  const { fetchEvents, renderEventRows } = await import("./data");
  const { rows, hasMore } = await fetchEvents(session, filters, page);
  return { rows: renderEventRows(session, rows, page, hasPermission(session, "peserta.manage")), hasMore };
}

// ---------- Dokumen event (bucket privat dokumen, folder events/<id>/) ----------
type ClientFile = { path: string; name: string; size: number; mime: string };

export async function saveEventDocuments(eventId: string, _prev: { error?: string; ok?: boolean } | undefined, formData: FormData): Promise<{ error?: string; ok?: boolean }> {
  await requirePermission("events.manage");
  const { FILE_ACCEPT, FILE_MAX_BYTES } = await import("@/lib/validations/submission");
  let wanted: ClientFile[] = [];
  try { wanted = JSON.parse(String(formData.get("files") ?? "[]")) as ClientFile[]; } catch { return { error: "Daftar dokumen tidak valid." }; }
  const label = String(formData.get("label") ?? "").trim().slice(0, 60) || null;

  const supabase = await createServerSupabase();
  const { data: objects, error: lerr } = await supabase.storage.from("dokumen").list(`events/${eventId}`, { limit: 100 });
  if (lerr) return { error: `Gagal memeriksa dokumen: ${lerr.message}` };
  const byName = new Map((objects ?? []).map((o) => [o.name, o]));
  const rows = [];
  for (const w of wanted) {
    const base = w.path.split("/").pop() ?? "";
    const obj = byName.get(base);
    if (!obj || w.path !== `events/${eventId}/${base}`) return { error: `Dokumen ${w.name} tidak ditemukan di penyimpanan.` };
    const size = Number(obj.metadata?.size ?? w.size), mime = String(obj.metadata?.mimetype ?? w.mime);
    if (size > FILE_MAX_BYTES) return { error: `${w.name} melebihi 1,5 MB.` };
    if (!FILE_ACCEPT[mime]) return { error: `${w.name}: tipe tidak diizinkan.` };
    rows.push({ event_id: eventId, path: w.path, name: String(w.name).slice(0, 120) || base, size, mime, label });
  }
  if (rows.length === 0) return { error: "Pilih minimal satu dokumen." };
  const { error } = await supabase.from("event_documents").upsert(rows, { onConflict: "path" });
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  revalidatePath(`/admin/events/${eventId}`);
  return { ok: true };
}

export async function deleteEventDocument(id: string): Promise<{ error?: string }> {
  await requirePermission("events.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("event_documents").delete().eq("id", id).select("path, event_id").maybeSingle();
  if (error) return { error: error.message };
  if (!row) return { error: "Dokumen tidak ditemukan." };
  await supabase.storage.from("dokumen").remove([row.path]);
  revalidatePath(`/admin/events/${row.event_id}`);
  return {};
}

// ---------- Hasil lomba (publik, bucket "hasil") ----------
function revalidateResults(eventId: string) { revalidatePath(`/admin/events/${eventId}`); revalidatePath(`/events/${eventId}`); revalidatePath("/events"); }

export async function saveEventResults(eventId: string, _prev: { error?: string; ok?: number } | undefined, formData: FormData): Promise<{ error?: string; ok?: number }> {
  await requirePermission("events.manage");
  if (!/^[0-9a-f-]{36}$/i.test(eventId)) return { error: "Event tidak valid." };
  const { RESULT_ACCEPT, RESULT_MAX_BYTES, RESULT_MAX_COUNT } = await import("@/lib/validations/results");
  let wanted: ClientFile[] = [];
  try { wanted = JSON.parse(String(formData.get("files") ?? "[]")) as ClientFile[]; } catch { return { error: "Daftar berkas tidak valid." }; }
  if (wanted.length === 0) return { error: "Pilih minimal satu berkas hasil." };
  if (wanted.length > RESULT_MAX_COUNT) return { error: `Maksimal ${RESULT_MAX_COUNT} berkas sekali simpan.` };
  const label = String(formData.get("label") ?? "").trim().slice(0, 60) || null;
  const supabase = await createServerSupabase();
  const { data: objects, error: lerr } = await supabase.storage.from("hasil").list(`events/${eventId}`, { limit: 1000 });
  if (lerr) return { error: `Gagal memeriksa berkas: ${lerr.message}. Pastikan migrasi 2800 sudah dijalankan.` };
  const byName = new Map((objects ?? []).map((o) => [o.name, o]));
  const { count } = await supabase.from("event_results").select("id", { count: "exact", head: true }).eq("event_id", eventId);
  const rows = [];
  for (const [i, w] of wanted.entries()) {
    const base = w.path.split("/").pop() ?? "";
    const obj = byName.get(base);
    if (!obj || w.path !== `events/${eventId}/${base}`) return { error: `${w.name} tidak ditemukan di penyimpanan.` };
    const size = Number(obj.metadata?.size ?? w.size), mime = String(obj.metadata?.mimetype ?? w.mime);
    if (size > RESULT_MAX_BYTES) return { error: `${w.name} melebihi 2 MB.` };
    if (!RESULT_ACCEPT[mime]) return { error: `${w.name}: tipe tidak diizinkan.` };
    rows.push({ event_id: eventId, path: w.path, name: String(w.name).slice(0, 120) || base, size, mime, label, sort_order: (count ?? 0) + i });
  }
  const { error } = await supabase.from("event_results").upsert(rows, { onConflict: "path" });
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  revalidateResults(eventId);
  return { ok: rows.length };
}

export async function deleteEventResult(id: string): Promise<{ error?: string }> {
  await requirePermission("events.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("event_results").delete().eq("id", id).select("event_id, path").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Berkas tidak ditemukan." };
  await supabase.storage.from("hasil").remove([row.path]);
  revalidateResults(row.event_id);
  return {};
}
