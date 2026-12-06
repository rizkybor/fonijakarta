"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { kasSchema, type KasInput } from "@/lib/validations/kas";
import { removeFolder, verifyFolderFiles } from "@/lib/files";
import { pullKasFromSheet, pushAndRecord, restoreKasLinks, syncKas } from "@/lib/kasSync";

export type KasFormState = FormState<KasInput>;
const MAX_FILES = 10;

function revalidate(id?: string) { revalidatePath("/admin/bendahara"); if (id) revalidatePath(`/admin/bendahara/${id}`); }
const fields = (d: KasInput) => ({ tanggal: d.tanggal, tipe: d.tipe, kategori: d.kategori, keterangan: d.keterangan, jumlah: d.jumlah, pic: d.pic, nota_text: d.nota_text, nota_url: d.nota_url });

export async function createKas(_prev: KasFormState, formData: FormData): Promise<KasFormState> {
  const session = await requirePermission("kas.manage");
  const { data, state } = parseForm(kasSchema, formData);
  if (!data) return state;
  const { files, error: ferr } = await verifyFolderFiles("kas", data.folder, data.files, MAX_FILES);
  if (ferr) return { error: ferr, fieldErrors: { files: ferr } };
  const pulled = await pullKasFromSheet(session.userId); // tarik perubahan spreadsheet dulu agar tidak tertimpa
  const supabase = await createServerSupabase();
  const { data: created, error } = await supabase.from("kas_transactions").insert({ ...fields(data), folder: data.folder, created_by: session.userId }).select("id").single();
  if (error) return { error: /kas_transactions/.test(error.message) ? "Tabel buku kas belum ada. Jalankan migrasi 20261207004300_bendahara.sql." : `Gagal menyimpan: ${error.message}` };
  if (files.length) await supabase.from("kas_files").insert(files.map((f) => ({ ...f, transaction_id: created.id })));
  await pushAndRecord(pulled);
  revalidate(created.id);
  redirect(`/admin/bendahara/${created.id}?saved=1`);
}

export async function updateKas(id: string, _prev: KasFormState, formData: FormData): Promise<KasFormState> {
  const session = await requirePermission("kas.manage");
  const { data, state } = parseForm(kasSchema, formData);
  if (!data) return state;
  const supabase = await createServerSupabase();
  const { data: existing } = await supabase.from("kas_transactions").select("folder").eq("id", id).maybeSingle();
  if (!existing) return { error: "Transaksi tidak ditemukan." };
  const { files, error: ferr } = await verifyFolderFiles("kas", existing.folder, data.files, MAX_FILES);
  if (ferr) return { error: ferr, fieldErrors: { files: ferr } };
  const pulled = await pullKasFromSheet(session.userId);
  const { error } = await supabase.from("kas_transactions").update(fields(data)).eq("id", id);
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  await supabase.from("kas_files").delete().eq("transaction_id", id);
  if (files.length) await supabase.from("kas_files").insert(files.map((f) => ({ ...f, transaction_id: id })));
  await pushAndRecord(pulled);
  revalidate(id);
  redirect(`/admin/bendahara/${id}?saved=1`);
}

export async function deleteKas(id: string): Promise<{ error?: string }> {
  const session = await requirePermission("kas.manage");
  const pulled = await pullKasFromSheet(session.userId);
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("kas_transactions").delete().eq("id", id).select("folder").maybeSingle();
  if (error) return { error: error.message };
  if (!row) return { error: "Transaksi tidak ditemukan." };
  await removeFolder("kas", row.folder);
  await pushAndRecord(pulled);
  revalidate();
  redirect("/admin/bendahara?deleted=1");
}

/** Sinkron dua arah manual: tarik perubahan spreadsheet, lalu tulis ulang spreadsheet dari SISDAT. */
export async function syncKasNow(): Promise<{ ok?: boolean; error?: string; rows?: number; inserted?: number; updated?: number; deleted?: number }> {
  const session = await requirePermission("kas.manage");
  const s = await syncKas(session.userId);
  revalidate();
  return s.ok ? { ok: true, rows: s.rows, ...s.pulled } : { error: s.error ?? "Gagal sinkron." };
}

/** Pulihkan tautan nota dari salinan spreadsheet (versi lama), lalu sinkron. */
export async function restoreKasLinksNow(copyUrl: string): Promise<{ ok?: boolean; error?: string; restored?: number; withLink?: number }> {
  const session = await requirePermission("kas.manage");
  const r = await restoreKasLinks(String(copyUrl ?? ""));
  if (r.error) return { error: r.error };
  const s = await syncKas(session.userId);
  revalidate();
  if (!s.ok) return { error: `Tautan dipulihkan di SISDAT (${r.restored}), tetapi sinkron ke spreadsheet gagal: ${s.error}` };
  return { ok: true, restored: r.restored, withLink: r.withLink };
}

/** Tautan sementara (1 jam) untuk melihat/mengunduh bukti transaksi. */
export async function kasFileUrl(path: string, download?: string): Promise<{ url?: string; error?: string }> {
  await requirePermission("kas.manage");
  if (!/^kas\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+$/.test(path)) return { error: "Berkas tidak valid." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.storage.from("dokumen").createSignedUrl(path, 3600, download ? { download } : undefined);
  if (error || !data) return { error: error?.message ?? "Tidak bisa membuat tautan." };
  return { url: data.signedUrl };
}
