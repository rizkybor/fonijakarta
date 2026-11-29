"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireRole, requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { FILE_ACCEPT, FILE_MAX_BYTES, FILE_MAX_COUNT, parseExtra, submissionSchema, type SubmissionInput } from "@/lib/validations/submission";

export type SubmissionFormState = (FormState<SubmissionInput> & { fieldErrors?: Record<string, string> }) | undefined;

type ClientFile = { path: string; name: string; size: number; mime: string };

function revalidate(id?: string) {
  revalidatePath("/admin/pengajuan");
  if (id) revalidatePath(`/admin/pengajuan/${id}`);
  revalidatePath("/admin");
  revalidatePath("/admin/notifikasi");
}

/**
 * Verifikasi lampiran: hanya objek yang benar-benar ada di folder pengajuan/<folder>/
 * (dilist dari Storage, bukan percaya klien), ukuran ≤ 1,5 MB, tipe yang diizinkan.
 */
async function verifyFiles(folder: string, raw: string | undefined): Promise<{ files: ClientFile[]; error?: string }> {
  let wanted: ClientFile[] = [];
  try { wanted = raw ? (JSON.parse(raw) as ClientFile[]) : []; } catch { return { files: [], error: "Daftar lampiran tidak valid." }; }
  if (wanted.length > FILE_MAX_COUNT) return { files: [], error: `Maksimal ${FILE_MAX_COUNT} lampiran.` };
  if (wanted.length === 0) return { files: [] };

  const supabase = await createServerSupabase();
  const { data: objects, error } = await supabase.storage.from("dokumen").list(`pengajuan/${folder}`, { limit: 50 });
  if (error) return { files: [], error: `Gagal memeriksa lampiran: ${error.message}` };
  const byName = new Map((objects ?? []).map((o) => [o.name, o]));

  const files: ClientFile[] = [];
  for (const w of wanted) {
    const base = w.path.split("/").pop() ?? "";
    const obj = byName.get(base);
    if (!obj || w.path !== `pengajuan/${folder}/${base}`) return { files: [], error: `Lampiran ${w.name} tidak ditemukan di penyimpanan.` };
    const size = Number(obj.metadata?.size ?? w.size);
    const mime = String(obj.metadata?.mimetype ?? w.mime);
    if (size > FILE_MAX_BYTES) return { files: [], error: `Lampiran ${w.name} melebihi 1,5 MB.` };
    if (!FILE_ACCEPT[mime]) return { files: [], error: `Lampiran ${w.name}: tipe ${mime} tidak diizinkan.` };
    files.push({ path: w.path, name: String(w.name).slice(0, 120) || base, size, mime });
  }
  return { files };
}

async function submitterContext() {
  const session = await requireRole("klub", "cabang");
  const supabase = await createServerSupabase();
  if (session.role === "klub") {
    const { data: klub } = await supabase.from("klub").select("id, region").eq("id", session.klubId!).maybeSingle();
    if (!klub) return { session, error: "Akun belum terhubung ke klub." } as const;
    return { session, submitter_role: "klub" as const, klub_id: klub.id, region: klub.region, target_level: "cabang" as const };
  }
  return { session, submitter_role: "cabang" as const, klub_id: null, region: session.region!, target_level: "provinsi" as const };
}

export async function createSubmission(_prev: SubmissionFormState, formData: FormData): Promise<SubmissionFormState> {
  const ctx = await submitterContext();
  if ("error" in ctx) return { error: ctx.error };
  const { data, state } = parseForm(submissionSchema, formData);
  if (!data) return state;
  const extra = parseExtra(data.type, formData);
  if (Object.keys(extra.errors).length) return { error: "Periksa kembali isian yang ditandai.", fieldErrors: extra.errors };
  const { files, error: ferr } = await verifyFiles(data.folder, data.files);
  if (ferr) return { error: ferr, fieldErrors: { files: ferr } };

  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("submissions").insert({
    type: data.type, title: data.title, description: data.description, data: extra.data, priority: data.priority, due_date: data.due_date,
    folder: data.folder, submitted_by: ctx.session.userId, submitter_role: ctx.submitter_role, klub_id: ctx.klub_id, region: ctx.region, target_level: ctx.target_level,
  }).select("id").single();
  if (error) return { error: `Gagal mengirim: ${error.message}` };
  if (files.length) {
    const { error: fe } = await supabase.from("submission_files").insert(files.map((f) => ({ ...f, submission_id: row.id })));
    if (fe) return { error: `Pengajuan terkirim tapi lampiran gagal dicatat: ${fe.message}` };
  }
  revalidate(row.id);
  redirect(`/admin/pengajuan/${row.id}?sent=1`);
}

/** Pengaju memperbaiki (status revision/pending) lalu mengajukan ulang. */
export async function updateSubmission(id: string, _prev: SubmissionFormState, formData: FormData): Promise<SubmissionFormState> {
  const ctx = await submitterContext();
  if ("error" in ctx) return { error: ctx.error };
  const { data, state } = parseForm(submissionSchema, formData);
  if (!data) return state;
  const extra = parseExtra(data.type, formData);
  if (Object.keys(extra.errors).length) return { error: "Periksa kembali isian yang ditandai.", fieldErrors: extra.errors };

  const supabase = await createServerSupabase();
  const { data: existing } = await supabase.from("submissions").select("id, folder, status, submitted_by").eq("id", id).maybeSingle();
  if (!existing || existing.submitted_by !== ctx.session.userId) return { error: "Pengajuan tidak ditemukan." };
  if (!["pending", "revision"].includes(existing.status)) return { error: "Pengajuan yang sudah diputus tidak bisa diubah." };
  const { files, error: ferr } = await verifyFiles(existing.folder, data.files);
  if (ferr) return { error: ferr, fieldErrors: { files: ferr } };

  const { error } = await supabase.from("submissions").update({
    title: data.title, description: data.description, data: extra.data, priority: data.priority, due_date: data.due_date,
    status: "pending", submitted_at: new Date().toISOString(), review_note: null, reviewed_by: null, reviewed_at: null,
  }).eq("id", id);
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  await supabase.from("submission_files").delete().eq("submission_id", id);
  if (files.length) await supabase.from("submission_files").insert(files.map((f) => ({ ...f, submission_id: id })));
  revalidate(id);
  redirect(`/admin/pengajuan/${id}?sent=1`);
}

export async function deleteSubmission(id: string): Promise<{ error?: string }> {
  const session = await requireRole("klub", "cabang");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("submissions").delete().eq("id", id).eq("submitted_by", session.userId).select("folder").maybeSingle();
  if (error) return { error: error.message };
  if (!row) return { error: "Pengajuan tidak ditemukan atau sudah diputus." };
  const { data: objs } = await supabase.storage.from("dokumen").list(`pengajuan/${row.folder}`);
  if (objs?.length) await supabase.storage.from("dokumen").remove(objs.map((o) => `pengajuan/${row.folder}/${o.name}`));
  revalidate();
  return {};
}

export async function reviewSubmission(id: string, decision: "approved" | "rejected" | "revision", note?: string): Promise<{ error?: string }> {
  await requirePermission("pengajuan.review");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("review_submission", { p_id: id, p_decision: decision, p_note: note?.trim() || null });
  if (error) return { error: error.message };
  revalidate(id);
  return {};
}

/** URL unduh sementara (1 jam) untuk lampiran; RLS Storage memastikan hanya pengaju/peninjau. */
export async function signedFileUrl(path: string): Promise<{ url?: string; error?: string }> {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.storage.from("dokumen").createSignedUrl(path, 3600);
  if (error || !data) return { error: error?.message ?? "Tidak bisa membuat tautan." };
  return { url: data.signedUrl };
}
