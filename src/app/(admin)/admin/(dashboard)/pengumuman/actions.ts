"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { announcementSchema, type AnnouncementInput } from "@/lib/validations/pengumuman";

export type AnnouncementFormState = FormState<AnnouncementInput>;

function revalidate() { revalidatePath("/admin/pengumuman"); revalidatePath("/admin"); revalidatePath("/admin/klub-saya"); }

function parse(formData: FormData) {
  // checkbox audience[] bisa berisi beberapa nilai
  const fd = new FormData();
  for (const [k, v] of formData.entries()) if (k !== "audience") fd.set(k, v);
  const audience = formData.getAll("audience");
  const obj = Object.fromEntries(fd) as Record<string, unknown>; obj.audience = audience;
  const parsed = announcementSchema.safeParse(obj);
  if (parsed.success) return { data: parsed.data };
  const fieldErrors: Record<string, string> = {};
  for (const i of parsed.error.issues) { const k = String(i.path[0] ?? ""); if (k && !fieldErrors[k]) fieldErrors[k] = i.message; }
  return { state: { error: `Periksa kembali isian: ${Object.keys(fieldErrors).join(", ")}.`, fieldErrors } as AnnouncementFormState };
}
void parseForm;

const toTs = (v: string | null) => (v ? new Date(v).toISOString() : null);

export async function createAnnouncement(_prev: AnnouncementFormState, formData: FormData): Promise<AnnouncementFormState> {
  const session = await requirePermission("pengumuman.manage");
  const { data, state } = parse(formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("announcements").insert({ ...data, starts_at: toTs(data.starts_at), ends_at: toTs(data.ends_at), created_by: session.userId });
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  revalidate();
  redirect("/admin/pengumuman?saved=1");
}

export async function updateAnnouncement(id: string, _prev: AnnouncementFormState, formData: FormData): Promise<AnnouncementFormState> {
  await requirePermission("pengumuman.manage");
  const { data, state } = parse(formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("announcements").update({ ...data, starts_at: toTs(data.starts_at), ends_at: toTs(data.ends_at) }).eq("id", id);
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  revalidate();
  redirect("/admin/pengumuman?saved=1");
}

export async function toggleAnnouncement(id: string, active: boolean): Promise<{ error?: string }> {
  await requirePermission("pengumuman.manage");
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("announcements").update({ is_active: active }).eq("id", id);
  if (error) return { error: error.message };
  revalidate();
  return {};
}

export async function deleteAnnouncement(id: string): Promise<{ error?: string }> {
  await requirePermission("pengumuman.manage");
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("announcements").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidate();
  return {};
}
