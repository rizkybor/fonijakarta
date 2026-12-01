"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { beritaSchema, type BeritaInput } from "@/lib/validations/berita";
import { parseForm, isUniqueViolation, type FormState } from "@/lib/validations/parse";
import { sanitizeArticleHtml } from "@/lib/sanitize";

export type BeritaFormState = FormState<BeritaInput>;

function revalidateBerita(...slugs: string[]) {
  revalidatePath("/");
  revalidatePath("/berita");
  revalidatePath("/sitemap.xml");
  for (const slug of slugs) revalidatePath(`/berita/${slug}`);
  revalidatePath("/admin/berita");
}

function toRow(data: BeritaInput) {
  return { ...data, content: sanitizeArticleHtml(data.content), published_at: new Date(data.published_at).toISOString() };
}

/** Bila migrasi 3800 belum dijalankan dan sumber gambar kosong, simpan tanpa kolom sumber agar berita tetap tersimpan. */
const withoutCredit = <T extends { image_credit?: unknown; image_credit_url?: unknown; meta_description?: unknown }>(row: T) => {
  const { image_credit: _c, image_credit_url: _u, meta_description: _m, ...rest } = row; void _c; void _u; void _m; return rest;
};
/** Kolom opsional (migrasi 3800/3900) belum ada dan nilainya kosong: aman disimpan tanpa kolom tersebut. */
const creditColumnMissing = (msg: string, data: BeritaInput) => /image_credit|meta_description/.test(msg) && !data.image_credit && !data.image_credit_url && !data.meta_description;

export async function createBerita(
  _prev: BeritaFormState,
  formData: FormData,
): Promise<BeritaFormState> {
  await requirePermission("berita.manage");
  const { data, state } = parseForm(beritaSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  let { error } = await supabase.from("berita").insert(toRow(data));
  if (error && creditColumnMissing(error.message, data)) ({ error } = await supabase.from("berita").insert(withoutCredit(toRow(data))));
  if (error) {
    if (isUniqueViolation(error.code)) {
      return { error: "Slug sudah dipakai berita lain.", fieldErrors: { slug: "Slug sudah dipakai." } };
    }
    return { error: /image_credit|meta_description/.test(error.message) ? "Kolom baru berita belum ada di database. Jalankan migrasi 20261201003800_berita_image_credit.sql dan 20261202003900_berita_meta_description.sql." : `Gagal menyimpan: ${error.message}` };
  }

  revalidateBerita(data.slug);
  redirect("/admin/berita?saved=1");
}

export async function updateBerita(
  id: string,
  _prev: BeritaFormState,
  formData: FormData,
): Promise<BeritaFormState> {
  await requirePermission("berita.manage");
  const { data, state } = parseForm(beritaSchema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { data: before } = await supabase.from("berita").select("slug").eq("id", id).maybeSingle();
  if (!before) return { error: "Berita tidak ditemukan." };

  let { error } = await supabase.from("berita").update(toRow(data)).eq("id", id);
  if (error && creditColumnMissing(error.message, data)) ({ error } = await supabase.from("berita").update(withoutCredit(toRow(data))).eq("id", id));
  if (error) {
    if (isUniqueViolation(error.code)) {
      return { error: "Slug sudah dipakai berita lain.", fieldErrors: { slug: "Slug sudah dipakai." } };
    }
    return { error: /image_credit|meta_description/.test(error.message) ? "Kolom baru berita belum ada di database. Jalankan migrasi 20261201003800_berita_image_credit.sql dan 20261202003900_berita_meta_description.sql." : `Gagal menyimpan: ${error.message}` };
  }

  revalidateBerita(before.slug, data.slug);
  redirect("/admin/berita?saved=1");
}

export async function deleteBerita(id: string): Promise<{ error?: string }> {
  await requirePermission("berita.manage");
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

export async function loadMoreBerita(filters: import("./data").BeritaFilters, page: number) {
  await requirePermission("berita.manage");
  const { fetchBerita, renderBeritaRows } = await import("./data");
  const { rows, hasMore } = await fetchBerita(filters, page);
  return { rows: renderBeritaRows(rows, page), hasMore };
}
