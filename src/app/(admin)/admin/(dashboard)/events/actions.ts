"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/admin";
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
  await requireRole("superadmin", "admin");
  const { data, state } = parseForm(eventSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("events").insert(toRow(data)).select("id").single();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };

  revalidateEvents(row.id);
  redirect("/admin/events?saved=1");
}

export async function updateEvent(id: string, _prev: EventFormState, formData: FormData): Promise<EventFormState> {
  await requireRole("superadmin", "admin");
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
  await requireRole("superadmin", "admin");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("events").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Event tidak ditemukan." };

  revalidateEvents(id);
  return {};
}

export async function loadMoreEvents(filters: import("./data").EventFilters, page: number) {
  await requireRole("superadmin", "admin");
  const { fetchEvents, renderEventRows } = await import("./data");
  const { rows, hasMore } = await fetchEvents(filters, page);
  return { rows: renderEventRows(rows, page), hasMore };
}
