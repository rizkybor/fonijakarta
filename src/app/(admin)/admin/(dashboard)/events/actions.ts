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

export async function createEvent(_prev: EventFormState, formData: FormData): Promise<EventFormState> {
  await requirePermission("events.manage");
  const { data, state } = parseForm(eventSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("events").insert(toRow(data)).select("id").single();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };

  revalidateEvents(row.id);
  redirect("/admin/events?saved=1");
}

export async function updateEvent(id: string, _prev: EventFormState, formData: FormData): Promise<EventFormState> {
  await requirePermission("events.manage");
  const { data, state } = parseForm(eventSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("events").update(toRow(data)).eq("id", id).select("id").maybeSingle();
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
