"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { beritaSchema, type BeritaInput } from "@/lib/validations/berita";

export type BeritaFormState = {
  error?: string;
  fieldErrors?: Partial<Record<keyof BeritaInput, string>>;
} | undefined;

function parse(formData: FormData): { data?: BeritaInput; state?: BeritaFormState } {
  const parsed = beritaSchema.safeParse(Object.fromEntries(formData));
  if (parsed.success) return { data: parsed.data };

  const fieldErrors: NonNullable<BeritaFormState>["fieldErrors"] = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof BeritaInput | undefined;
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { state: { error: "Periksa kembali isian yang ditandai.", fieldErrors } };
}

function revalidateBerita(...slugs: string[]) {
  revalidatePath("/");
  revalidatePath("/berita");
  revalidatePath("/sitemap.xml");
  for (const slug of slugs) revalidatePath(`/berita/${slug}`);
  revalidatePath("/admin/berita");
}

function toRow(data: BeritaInput) {
  return { ...data, published_at: new Date(data.published_at).toISOString() };
}

function isUniqueViolation(code?: string) {
  return code === "23505";
}

export async function createBerita(
  _prev: BeritaFormState,
  formData: FormData,
): Promise<BeritaFormState> {
  await requireAdmin();
  const { data, state } = parse(formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("berita").insert(toRow(data));
  if (error) {
    if (isUniqueViolation(error.code)) {
      return { error: "Slug sudah dipakai berita lain.", fieldErrors: { slug: "Slug sudah dipakai." } };
    }
    return { error: `Gagal menyimpan: ${error.message}` };
  }

  revalidateBerita(data.slug);
  redirect("/admin/berita?saved=1");
}

export async function updateBerita(
  id: string,
  _prev: BeritaFormState,
  formData: FormData,
): Promise<BeritaFormState> {
  await requireAdmin();
  const { data, state } = parse(formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: before } = await supabase.from("berita").select("slug").eq("id", id).maybeSingle();
  if (!before) return { error: "Berita tidak ditemukan." };

  const { error } = await supabase.from("berita").update(toRow(data)).eq("id", id);
  if (error) {
    if (isUniqueViolation(error.code)) {
      return { error: "Slug sudah dipakai berita lain.", fieldErrors: { slug: "Slug sudah dipakai." } };
    }
    return { error: `Gagal menyimpan: ${error.message}` };
  }

  revalidateBerita(before.slug, data.slug);
  redirect("/admin/berita?saved=1");
}

export async function deleteBerita(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  const supabase = await createServerSupabase();

  const { data: row, error } = await supabase
    .from("berita")
    .delete()
    .eq("id", id)
    .select("slug")
    .maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Berita tidak ditemukan." };

  revalidateBerita(row.slug);
  return {};
}
