"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { parseMetrics, parseSections, reportSchema, type ReportInput } from "@/lib/validations/laporan";
import { removeFolder, verifyFolderFiles } from "@/lib/files";

export type ReportFormState = (FormState<ReportInput> & { fieldErrors?: Record<string, string> }) | undefined;

function revalidate(id?: string) { revalidatePath("/admin/laporan"); if (id) revalidatePath(`/admin/laporan/${id}`); revalidatePath("/admin"); }

async function ctx() {
  const session = await requireAdmin();
  const supabase = await createServerSupabase();
  if (session.role === "klub") {
    const { data: klub } = await supabase.from("klub").select("id, region").eq("id", session.klubId!).maybeSingle();
    if (!klub) return { session, error: "Akun belum terhubung ke klub." } as const;
    return { session, submitter_role: "klub" as const, klub_id: klub.id, region: klub.region, target_level: "cabang" as const };
  }
  if (session.role === "cabang") return { session, submitter_role: "cabang" as const, klub_id: null, region: session.region, target_level: "provinsi" as const };
  return { session, submitter_role: "provinsi" as const, klub_id: null, region: null, target_level: "pusat" as const };
}

function parseAll(formData: FormData) {
  const { data, state } = parseForm(reportSchema, formData);
  if (!data) return { state };
  const sec = parseSections(formData), met = parseMetrics(formData);
  const errors = { ...sec.errors, ...met.errors };
  if (data.intent === "submit" && Object.keys(errors).length) return { state: { error: "Periksa kembali isian yang ditandai.", fieldErrors: errors } as ReportFormState };
  return { data, sections: sec.sections, metrics: met.metrics };
}

export async function createReport(_prev: ReportFormState, formData: FormData): Promise<ReportFormState> {
  const c = await ctx();
  if ("error" in c) return { error: c.error };
  const p = parseAll(formData);
  if (!p.data) return p.state;
  const { files, error: ferr } = await verifyFolderFiles("laporan", p.data.folder, p.data.files);
  if (ferr) return { error: ferr };
  const submit = p.data.intent === "submit";
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("reports").insert({
    type: p.data.type, title: p.data.title, period_start: p.data.period_start, period_end: p.data.period_end, summary: p.data.summary,
    sections: p.sections, metrics: p.metrics, folder: p.data.folder, status: submit ? "submitted" : "draft", submitted_at: submit ? new Date().toISOString() : null,
    submitted_by: c.session.userId, submitter_role: c.submitter_role, klub_id: c.klub_id, region: c.region, target_level: c.target_level,
  }).select("id").single();
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (files.length) await supabase.from("report_files").insert(files.map((f) => ({ ...f, report_id: row.id })));
  revalidate(row.id);
  redirect(`/admin/laporan/${row.id}?${submit ? "sent=1" : "saved=1"}`);
}

export async function updateReport(id: string, _prev: ReportFormState, formData: FormData): Promise<ReportFormState> {
  const c = await ctx();
  if ("error" in c) return { error: c.error };
  const p = parseAll(formData);
  if (!p.data) return p.state;
  const supabase = await createServerSupabase();
  const { data: existing } = await supabase.from("reports").select("id, folder, status, submitted_by").eq("id", id).maybeSingle();
  if (!existing || existing.submitted_by !== c.session.userId) return { error: "Laporan tidak ditemukan." };
  if (existing.status === "reviewed") return { error: "Laporan yang sudah diterima tidak bisa diubah." };
  const { files, error: ferr } = await verifyFolderFiles("laporan", existing.folder, p.data.files);
  if (ferr) return { error: ferr };
  const submit = p.data.intent === "submit";
  const { error } = await supabase.from("reports").update({
    type: p.data.type, title: p.data.title, period_start: p.data.period_start, period_end: p.data.period_end, summary: p.data.summary,
    sections: p.sections, metrics: p.metrics, status: submit ? "submitted" : "draft", submitted_at: submit ? new Date().toISOString() : null,
    review_note: null, reviewed_by: null, reviewed_at: null,
  }).eq("id", id);
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  await supabase.from("report_files").delete().eq("report_id", id);
  if (files.length) await supabase.from("report_files").insert(files.map((f) => ({ ...f, report_id: id })));
  revalidate(id);
  redirect(`/admin/laporan/${id}?${submit ? "sent=1" : "saved=1"}`);
}

export async function deleteReport(id: string): Promise<{ error?: string }> {
  const session = await requireAdmin();
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("reports").delete().eq("id", id).eq("submitted_by", session.userId).select("folder").maybeSingle();
  if (error) return { error: error.message };
  if (!row) return { error: "Laporan tidak ditemukan atau sudah diterima." };
  await removeFolder("laporan", row.folder);
  revalidate();
  return {};
}

export async function reviewReport(id: string, decision: "reviewed" | "revision", note?: string): Promise<{ error?: string }> {
  await requireRole("superadmin", "admin", "cabang");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("review_report", { p_id: id, p_decision: decision, p_note: note?.trim() || null });
  if (error) return { error: error.message };
  revalidate(id);
  return {};
}

/** Pengurus Provinsi menandai laporan ke Pusat sudah diserahkan (catatan tanggal/penerima). */
export async function markDelivered(id: string, note?: string): Promise<{ error?: string }> {
  return reviewReport(id, "reviewed", note || "Diserahkan ke Pengurus Pusat");
}
