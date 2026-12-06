"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { archiveSchema, type ArchiveInput } from "@/lib/validations/arsip";
import { removeFolder, verifyFolderFiles } from "@/lib/files";

export type ArchiveFormState = FormState<ArchiveInput>;
const MAX_FILES = 20;

function revalidate(id?: string) { revalidatePath("/admin/arsip"); if (id) revalidatePath(`/admin/arsip/${id}`); }

export async function createArchive(_prev: ArchiveFormState, formData: FormData): Promise<ArchiveFormState> {
  const session = await requirePermission("arsip.manage");
  const { data, state } = parseForm(archiveSchema, formData);
  if (!data) return state;
  const { files, error: ferr } = await verifyFolderFiles("arsip", data.folder, data.files, MAX_FILES);
  if (ferr) return { error: ferr, fieldErrors: { files: ferr } };
  if (files.length === 0) return { error: "Unggah minimal satu berkas.", fieldErrors: { files: "Wajib ada berkas." } };
  const row = { title: data.title, category: data.category, doc_number: data.doc_number, doc_date: data.doc_date, issuer: data.issuer, recipient: data.recipient, description: data.description, tags: data.tags, confidentiality: data.confidentiality, folder: data.folder };
  const supabase = await createServerSupabase();
  const { data: created, error } = await supabase.from("archives").insert({ ...row, created_by: session.userId }).select("id").single();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  await supabase.from("archive_files").insert(files.map((f) => ({ ...f, archive_id: created.id })));
  revalidate(created.id);
  redirect(`/admin/arsip/${created.id}?saved=1`);
}

export async function updateArchive(id: string, _prev: ArchiveFormState, formData: FormData): Promise<ArchiveFormState> {
  await requirePermission("arsip.manage");
  const { data, state } = parseForm(archiveSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { data: existing } = await supabase.from("archives").select("folder").eq("id", id).maybeSingle();
  if (!existing) return { error: "Arsip tidak ditemukan." };
  const { files, error: ferr } = await verifyFolderFiles("arsip", existing.folder, data.files, MAX_FILES);
  if (ferr) return { error: ferr, fieldErrors: { files: ferr } };
  if (files.length === 0) return { error: "Arsip harus memiliki minimal satu berkas.", fieldErrors: { files: "Wajib ada berkas." } };
  const row = { title: data.title, category: data.category, doc_number: data.doc_number, doc_date: data.doc_date, issuer: data.issuer, recipient: data.recipient, description: data.description, tags: data.tags, confidentiality: data.confidentiality };
  const { error } = await supabase.from("archives").update(row).eq("id", id);
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  await supabase.from("archive_files").delete().eq("archive_id", id);
  await supabase.from("archive_files").insert(files.map((f) => ({ ...f, archive_id: id })));
  revalidate(id);
  redirect(`/admin/arsip/${id}?saved=1`);
}

export async function deleteArchive(id: string): Promise<{ error?: string }> {
  await requirePermission("arsip.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("archives").delete().eq("id", id).select("folder").maybeSingle();
  if (error) return { error: error.message };
  if (!row) return { error: "Arsip tidak ditemukan." };
  await removeFolder("arsip", row.folder);
  revalidate();
  redirect("/admin/arsip");
}

/** Tautan sementara (1 jam) untuk melihat atau mengunduh berkas arsip. Hanya pemegang arsip.manage, hanya folder arsip/. */
export async function archiveFileUrl(path: string, download?: string): Promise<{ url?: string; error?: string }> {
  await requirePermission("arsip.manage");
  if (!/^arsip\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/.test(path)) return { error: "Berkas tidak valid." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.storage.from("dokumen").createSignedUrl(path, 3600, download ? { download } : undefined);
  if (error || !data) return { error: error?.message ?? "Tidak bisa membuat tautan." };
  return { url: data.signedUrl };
}
