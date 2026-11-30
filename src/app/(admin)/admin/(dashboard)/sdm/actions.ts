"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { regionScope, assertRegion, requirePermission, assertOwner } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { sdmSchema, type SdmInput } from "@/lib/validations/sdm";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { removeFolder, verifyFolderFiles } from "@/lib/files";

export type SdmFormState = FormState<SdmInput>;

function revalidateSdm() {
  revalidatePath("/keanggotaan");
  revalidatePath("/keanggotaan/[clubId]", "page");
  revalidatePath("/admin/klub/[id]", "page");
  revalidatePath("/admin/sdm");
}

/** Isi nama klub dari klub tertaut; teks bebas bila klub di luar sistem. */
async function resolveClub<T extends { klub_id: string | null; club: string }>(data: T): Promise<T | { error: string }> {
  if (!data.klub_id) return data;
  const supabase = await createServerSupabase();
  const { data: k } = await supabase.from("klub").select("name").eq("id", data.klub_id).maybeSingle();
  if (!k) return { error: "Klub yang dipilih tidak ditemukan." };
  return { ...data, club: k.name };
}
/** Verifikasi lampiran sertifikat dan pastikan tenaga ahli tersertifikasi punya minimal 1 dokumen. */
async function checkDocuments(data: { certified: boolean; doc_folder: string; files?: string }, existing = 0) {
  const { files, error } = await verifyFolderFiles("sdm", data.doc_folder, data.files);
  if (error) return { error, fieldErrors: { files: error } } as const;
  if (data.certified && existing + files.length === 0) {
    const msg = "Tenaga ahli tersertifikasi wajib melampirkan minimal satu dokumen sertifikat.";
    return { error: msg, fieldErrors: { files: msg } } as const;
  }
  return { files } as const;
}
async function saveDocuments(sdmId: string, files: { path: string; name: string; size: number; mime: string }[]) {
  if (!files.length) return null;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("sdm_documents").upsert(files.map((f) => ({ ...f, sdm_id: sdmId })), { onConflict: "path" });
  return error ? error.message : null;
}
const toRow = <T extends { files?: string }>(d: T) => { const { files: _f, ...rest } = d; void _f; return rest; };

const missingKlubId = (m: string) => /klub_id/.test(m) && /schema cache|does not exist|column/i.test(m);
const MIGRATION_HINT = "Tautan ke klub belum tersimpan karena migrasi 3000 belum dijalankan; nama klub tetap tercatat.";

export async function createSdm(_prev: SdmFormState, formData: FormData): Promise<SdmFormState> {
  const session = await requirePermission("sdm.manage");
  const { data, state } = parseForm(sdmSchema, formData);
  if (!data) return state;
  const scope = regionScope(session);
  if (scope) data.region = scope as typeof data.region;

  const docs = await checkDocuments(data);
  if ("error" in docs) return { error: docs.error, fieldErrors: docs.fieldErrors };
  const resolved = await resolveClub(toRow(data));
  if ("error" in resolved) return { error: resolved.error, fieldErrors: { klub_id: resolved.error } };
  const supabase = await createServerSupabase();
  const ins = await supabase.from("sdm_tersertifikasi").insert(resolved).select("id").single();
  let { error } = ins;
  if (!error && ins.data) {
    const derr = await saveDocuments(ins.data.id, docs.files);
    if (derr) return { error: `Tenaga ahli tersimpan, tapi dokumen gagal dicatat: ${derr}` };
  }
  if (error && missingKlubId(error.message)) {
    const { klub_id: _skip, ...rest } = resolved; void _skip;
    ({ error } = await supabase.from("sdm_tersertifikasi").insert(rest));
    if (!error) { revalidateSdm(); return { error: `SDM tersimpan. ${MIGRATION_HINT}` }; }
  }
  if (error) return { error: `Gagal menyimpan: ${error.message}` };

  revalidateSdm();
  redirect("/admin/sdm?saved=1");
}

export async function updateSdm(id: string, _prev: SdmFormState, formData: FormData): Promise<SdmFormState> {
  const session = await requirePermission("sdm.manage");
  const { data, state } = parseForm(sdmSchema, formData);
  if (!data) return state;
  const scope = regionScope(session);
  if (scope) data.region = scope as typeof data.region;

  const supabase = await createServerSupabase();
  const { data: existing } = await supabase.from("sdm_tersertifikasi").select("region, created_by").eq("id", id).maybeSingle();
  if (existing) { assertRegion(session, existing.region); assertOwner(session, existing.created_by); }
  const { count: existingDocs } = await supabase.from("sdm_documents").select("id", { count: "exact", head: true }).eq("sdm_id", id);
  // Folder lampiran tetap: pakai folder yang sudah ada bila ada
  const { data: cur } = await supabase.from("sdm_tersertifikasi").select("doc_folder").eq("id", id).maybeSingle();
  if (cur?.doc_folder) data.doc_folder = cur.doc_folder;
  const docs = await checkDocuments(data, existingDocs ?? 0);
  if ("error" in docs) return { error: docs.error, fieldErrors: docs.fieldErrors };
  const resolved = await resolveClub(toRow(data));
  if ("error" in resolved) return { error: resolved.error, fieldErrors: { klub_id: resolved.error } };
  let { data: row, error } = await supabase.from("sdm_tersertifikasi").update(resolved).eq("id", id).select("id").maybeSingle();
  if (!error && row) {
    const derr = await saveDocuments(id, docs.files);
    if (derr) return { error: `Perubahan tersimpan, tapi dokumen gagal dicatat: ${derr}` };
  }
  if (error && missingKlubId(error.message)) {
    const { klub_id: _skip, ...rest } = resolved; void _skip;
    ({ data: row, error } = await supabase.from("sdm_tersertifikasi").update(rest).eq("id", id).select("id").maybeSingle());
    if (!error && row) { revalidateSdm(); return { error: `Perubahan tersimpan. ${MIGRATION_HINT}` }; }
  }
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  if (!row) return { error: "Data tidak ditemukan." };

  revalidateSdm();
  redirect("/admin/sdm?saved=1");
}

/** Hapus satu dokumen sertifikat (baris + berkas di storage). */
export async function deleteSdmDocument(id: string): Promise<{ error?: string }> {
  await requirePermission("sdm.manage");
  const supabase = await createServerSupabase();
  const { data: row, error } = await supabase.from("sdm_documents").delete().eq("id", id).select("sdm_id, path").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Dokumen tidak ditemukan atau Anda tidak berhak menghapusnya." };
  await supabase.storage.from("dokumen").remove([row.path]);
  revalidatePath(`/admin/sdm/${row.sdm_id}`);
  return {};
}

export async function deleteSdm(id: string): Promise<{ error?: string }> {
  const session = await requirePermission("sdm.manage");
  const supabase = await createServerSupabase();
  const { data: existing } = await supabase.from("sdm_tersertifikasi").select("region, created_by, doc_folder").eq("id", id).maybeSingle();
  if (existing) { assertRegion(session, existing.region); assertOwner(session, existing.created_by); }
  const { data: row, error } = await supabase.from("sdm_tersertifikasi").delete().eq("id", id).select("id").maybeSingle();
  if (error) return { error: `Gagal menghapus: ${error.message}` };
  if (!row) return { error: "Data tidak ditemukan." };
  if (existing?.doc_folder) await removeFolder("sdm", existing.doc_folder);

  revalidateSdm();
  return {};
}

export async function loadMoreSdm(filters: import("./data").SdmFilters, page: number) {
  const session = await requirePermission("sdm.manage");
  const { fetchSdm, renderSdmRows } = await import("./data");
  const { rows, hasMore } = await fetchSdm(filters, page, regionScope(session));
  return { rows: renderSdmRows(rows, page, { role: session.role, userId: session.userId }), hasMore };
}
