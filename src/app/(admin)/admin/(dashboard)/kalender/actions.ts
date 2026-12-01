"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { kalenderSchema, type KalenderInput } from "@/lib/validations/kalender";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { KALENDER_KIND_VALUES, normalizeKalender } from "@/lib/kalender";

export type KalenderFormState = FormState<KalenderInput>;
export type KalenderSettingsState = { error?: string; saved?: boolean } | undefined;

function revalidate() { revalidatePath("/events"); revalidatePath("/admin/kalender"); }

const migrationHint = (msg: string) =>
  /kalender_kegiatan|row-level security/.test(msg) ? `${msg}. Pastikan migrasi 20261201003700_kalender.sql sudah dijalankan.` : msg;

export async function saveKalenderSettings(_prev: KalenderSettingsState, fd: FormData): Promise<KalenderSettingsState> {
  await requirePermission("events.manage");
  const value = normalizeKalender({
    enabled: fd.get("enabled") === "on",
    title: String(fd.get("title") ?? ""),
    description: String(fd.get("description") ?? "").slice(0, 240),
    show_events: fd.get("show_events") === "on",
    kinds: fd.getAll("kinds").map(String).filter((k) => (KALENDER_KIND_VALUES as string[]).includes(k)),
  });
  if (!value.kinds.length) return { error: "Pilih minimal satu jenis agenda yang ditampilkan." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("site_settings").upsert({ key: "kalender", value }, { onConflict: "key" });
  if (error) return { error: `Gagal menyimpan: ${migrationHint(error.message)}` };
  revalidate();
  return { saved: true };
}

export async function createKalender(_prev: KalenderFormState, fd: FormData): Promise<KalenderFormState> {
  await requirePermission("events.manage");
  const { data, state } = parseForm(kalenderSchema, fd);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("kalender_kegiatan").insert(data);
  if (error) return { error: `Gagal menyimpan: ${migrationHint(error.message)}` };
  revalidate();
  redirect("/admin/kalender?saved=1");
}

export async function updateKalender(id: string, _prev: KalenderFormState, fd: FormData): Promise<KalenderFormState> {
  await requirePermission("events.manage");
  const { data, state } = parseForm(kalenderSchema, fd);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("kalender_kegiatan").update(data).eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menyimpan: ${migrationHint(error.message)}` };
  if (!row) return { error: "Agenda tidak ditemukan." };
  revalidate();
  redirect("/admin/kalender?saved=1");
}

export async function deleteKalender(id: string): Promise<{ error?: string }> {
  await requirePermission("events.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("kalender_kegiatan").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Agenda tidak ditemukan." };
  revalidate();
  return {};
}
