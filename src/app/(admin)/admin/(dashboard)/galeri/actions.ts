"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { galeriSchema, type GaleriInput } from "@/lib/validations/galeri";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { photosOf } from "@/lib/galeri";

export type GaleriFormState = FormState<GaleriInput>;

function revalidate(slug?: string) {
  revalidatePath("/");
  revalidatePath("/galeri");
  revalidatePath("/galeri/[slug]", "page");
  if (slug) revalidatePath(`/galeri/${slug}`);
  revalidatePath("/admin/galeri");
}

/** Path objek di bucket media dari URL publik; hanya folder galeri/ yang boleh dibersihkan. */
const mediaPath = (url: string) => {
  const m = url.match(/\/storage\/v1\/object\/public\/media\/(galeri\/[^?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
};
async function removeFiles(urls: string[]) {
  const paths = urls.map(mediaPath).filter((p): p is string => Boolean(p));
  if (!paths.length) return;
  const supabase = await createServerSupabase();
  await supabase.storage.from("media").remove(paths);
}

const saveError = (e: { code?: string; message: string }): GaleriFormState => {
  if (e.code === "23505") return { fieldErrors: { slug: "Alamat halaman sudah dipakai kegiatan lain." } };
  if (/galeri_kegiatan/.test(e.message) && /does not exist|schema cache/.test(e.message)) return { error: "Tabel galeri belum ada. Jalankan migrasi 20261201003500_galeri.sql." };
  return { error: `Gagal menyimpan: ${e.message}` };
};

export async function createGaleri(_prev: GaleriFormState, formData: FormData): Promise<GaleriFormState> {
  await requirePermission("galeri.manage");
  const { data, state } = parseForm(galeriSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("galeri_kegiatan").insert(data);
  if (error) return saveError(error);
  revalidate(data.slug);
  redirect("/admin/galeri?saved=1");
}

export async function updateGaleri(id: string, _prev: GaleriFormState, formData: FormData): Promise<GaleriFormState> {
  await requirePermission("galeri.manage");
  const { data, state } = parseForm(galeriSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { data: old } = await supabase.from("galeri_kegiatan").select("slug, photos").eq("id", id).maybeSingle();
  const { data: row, error } = await supabase.from("galeri_kegiatan").update(data).eq("id", id).select("id").maybeSingle();
  if (error) return saveError(error);
  if (!row) return { error: "Kegiatan tidak ditemukan." };
  if (old) {
    const keep = new Set(data.photos.map((p) => p.url));
    await removeFiles(photosOf(old.photos).map((p) => p.url).filter((u) => !keep.has(u)));
    if (old.slug !== data.slug) revalidatePath(`/galeri/${old.slug}`);
  }
  revalidate(data.slug);
  redirect("/admin/galeri?saved=1");
}

export async function deleteGaleri(id: string): Promise<{ error?: string }> {
  await requirePermission("galeri.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("galeri_kegiatan").delete().eq("id", id).select("slug, photos").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Kegiatan tidak ditemukan." };
  await removeFiles(photosOf(row.photos).map((p) => p.url));
  revalidate(row.slug);
  return {};
}
