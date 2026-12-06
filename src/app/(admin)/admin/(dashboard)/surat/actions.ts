"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { suratSchema, type SuratInput } from "@/lib/validations/surat";
import { removeFolder, verifyFolderFiles } from "@/lib/files";
import { pullSuratFromSheet, pushAndRecordSurat, syncSurat } from "@/lib/suratSync";

export type SuratFormState = FormState<SuratInput>;
const MAX_FILES = 10;
function revalidate(id?: string) { revalidatePath("/admin/surat"); if (id) revalidatePath(`/admin/surat/${id}`); }
const fields = (d: SuratInput) => ({
  kategori: d.kategori, nomor: d.nomor, sifat: d.sifat, jenis: d.jenis, org: d.org, bulan: d.bulan, tahun: d.tahun, tanggal: d.tanggal, tanggal_text: null,
  perihal: d.perihal, ditujukan: d.ditujukan, instansi: d.instansi, pic_kontak: d.pic_kontak, an_fu: d.an_fu, lampiran: d.lampiran, keterangan: d.keterangan, link_text: d.link_text, link_url: d.link_url,
});

export async function createSurat(_prev: SuratFormState, formData: FormData): Promise<SuratFormState> {
  const session = await requirePermission("surat.manage");
  const { data, state } = parseForm(suratSchema, formData);
  if (!data) return state;
  const { files, error: ferr } = await verifyFolderFiles("surat", data.folder, data.files, MAX_FILES);
  if (ferr) return { error: ferr, fieldErrors: { files: ferr } };
  const pulled = await pullSuratFromSheet(session.userId); // tarik perubahan spreadsheet dulu agar tidak tertimpa
  const supabase = await createServerSupabase();
  const { data: created, error } = await supabase.from("surat").insert({ ...fields(data), folder: data.folder, created_by: session.userId }).select("id").single();
  if (error) return { error: /surat/.test(error.message) && /exist|relation/.test(error.message) ? "Tabel surat belum ada. Jalankan migrasi 20261207004700_surat.sql." : `Gagal menyimpan: ${error.message}` };
  if (files.length) await supabase.from("surat_files").insert(files.map((f) => ({ ...f, surat_id: created.id })));
  await pushAndRecordSurat(pulled);
  revalidate(created.id);
  redirect(`/admin/surat/${created.id}?saved=1`);
}

export async function updateSurat(id: string, _prev: SuratFormState, formData: FormData): Promise<SuratFormState> {
  const session = await requirePermission("surat.manage");
  const { data, state } = parseForm(suratSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { data: existing } = await supabase.from("surat").select("folder").eq("id", id).maybeSingle();
  if (!existing) return { error: "Surat tidak ditemukan." };
  const { files, error: ferr } = await verifyFolderFiles("surat", existing.folder, data.files, MAX_FILES);
  if (ferr) return { error: ferr, fieldErrors: { files: ferr } };
  const pulled = await pullSuratFromSheet(session.userId);
  const { error } = await supabase.from("surat").update(fields(data)).eq("id", id);
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  await supabase.from("surat_files").delete().eq("surat_id", id);
  if (files.length) await supabase.from("surat_files").insert(files.map((f) => ({ ...f, surat_id: id })));
  await pushAndRecordSurat(pulled);
  revalidate(id);
  redirect(`/admin/surat/${id}?saved=1`);
}

export async function deleteSurat(id: string): Promise<{ error?: string }> {
  const session = await requirePermission("surat.manage");
  const pulled = await pullSuratFromSheet(session.userId);
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("surat").delete().eq("id", id).select("folder").maybeSingle();
  if (error) return { error: error.message };
  if (!row) return { error: "Surat tidak ditemukan." };
  await removeFolder("surat", row.folder);
  await pushAndRecordSurat(pulled);
  revalidate();
  redirect("/admin/surat?deleted=1");
}

export async function syncSuratNow(): Promise<{ ok?: boolean; error?: string; rows?: number; inserted?: number; updated?: number; deleted?: number }> {
  const session = await requirePermission("surat.manage");
  const s = await syncSurat(session.userId);
  revalidate();
  return s.ok ? { ok: true, rows: s.rows, ...s.pulled } : { error: s.error ?? "Gagal sinkron." };
}

export async function suratFileUrl(path: string, download?: string): Promise<{ url?: string; error?: string }> {
  await requirePermission("surat.manage");
  if (!/^surat\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/.test(path)) return { error: "Berkas tidak valid." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.storage.from("dokumen").createSignedUrl(path, 3600, download ? { download } : undefined);
  if (error || !data) return { error: error?.message ?? "Tidak bisa membuat tautan." };
  return { url: data.signedUrl };
}
