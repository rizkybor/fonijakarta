"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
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
}

/** Kolom `date` (teks) masih dibaca halaman publik, jadi dihasilkan dari starts_at/ends_at. */
function toRow(data: EventInput) {
  return { ...data, date: formatIndoRange(data.starts_at, data.ends_at) };
}
/** Kolom dari migrasi terbaru (4800 contacts, 5000 show_in_calendar); bila belum dijalankan, simpan tanpa kolom itu agar form tetap berfungsi. */
const OPTIONAL_COLS = ["contacts", "show_in_calendar"] as const;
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

export async function createEvent(_prev: EventFormState, formData: FormData): Promise<EventFormState> {
  await requirePermission("events.manage");
  const { data, state } = parseForm(eventSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: row, error } = await withFallback(toRow(data), (r) => supabase.from("events").insert(r).select("id").single());
  if (error || !row) return { error: `Gagal menyimpan: ${error?.message ?? "tidak ada data."}` };

  revalidateEvents(row.id);
  redirect("/admin/events?saved=1");
}

export async function updateEvent(id: string, _prev: EventFormState, formData: FormData): Promise<EventFormState> {
  await requirePermission("events.manage");
  const { data, state } = parseForm(eventSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: row, error } = await withFallback(toRow(data), (r) => supabase.from("events").update(r).eq("id", id).select("id").maybeSingle());
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Event tidak ditemukan." };

  revalidateEvents(id);
  redirect("/admin/events?saved=1");
}

export async function deleteEvent(id: string): Promise<{ error?: string }> {
  await requirePermission("events.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("events").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Event tidak ditemukan." };

  revalidateEvents(id);
  return {};
}

export async function loadMoreEvents(filters: import("./data").EventFilters, page: number) {
  await requirePermission("events.manage");
  const { fetchEvents, renderEventRows } = await import("./data");
  const { rows, hasMore } = await fetchEvents(filters, page);
  return { rows: renderEventRows(rows, page), hasMore };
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
