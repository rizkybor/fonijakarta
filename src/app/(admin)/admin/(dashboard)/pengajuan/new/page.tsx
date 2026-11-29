import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SubmissionForm from "@/components/admin/SubmissionForm";
import { CABANG_ONLY_TYPES, SUBMISSION_TYPES, type SubmissionType } from "@/lib/validations/submission";
import { createSubmission } from "../actions";

export const metadata: Metadata = { title: "Buat Pengajuan" };

export default async function NewSubmissionPage({ searchParams }: { searchParams: Promise<{ type?: string; klub?: string }> }) {
  const session = await requireRole("klub", "cabang");
  const { type, klub } = await searchParams;
  const folder = crypto.randomUUID();
  const targetLabel = session.role === "klub" ? "Pengurus Cabang wilayah klub Anda" : "Pengurus Provinsi DKI Jakarta";
  const allTypes = Object.keys(SUBMISSION_TYPES) as SubmissionType[];
  const allowedTypes = session.role === "cabang" ? allTypes : allTypes.filter((t) => !CABANG_ONLY_TYPES.includes(t));

  // Cabang: klub di wilayahnya yang belum punya akun (untuk permohonan akun klub)
  let klubs: { id: string; name: string }[] = [];
  if (session.role === "cabang" && session.region) {
    const supabase = await createServerSupabase();
    const [{ data: list }, { data: accounts }] = await Promise.all([
      supabase.from("klub").select("id, name").eq("region", session.region).order("name"),
      supabase.rpc("klub_account_list"),
    ]);
    const has = new Set(((accounts ?? []) as { klub_id: string }[]).map((a) => a.klub_id));
    klubs = ((list ?? []) as { id: string; name: string }[]).filter((k) => !has.has(k.id));
  }
  const defaultType = allowedTypes.includes(type as SubmissionType) ? (type as SubmissionType) : undefined;
  let region = session.region ?? "DKI Jakarta";
  if (session.role === "klub" && session.klubId) {
    const supabase = await createServerSupabase();
    const { data: k } = await supabase.from("klub").select("region").eq("id", session.klubId).maybeSingle();
    region = k?.region ?? region;
  }
  const submitter = session.role === "klub" ? `Pengurus Klub ${session.klubName ?? ""}`.trim() : `Pengurus Cabang FONI ${session.region ?? ""}`.trim();
  const templateContext = { submitter, region };
  const defaultExtra: Record<string, string> = defaultType === "club_account" && klub && klubs.some((k) => k.id === klub) ? { klub_id: klub } : {};

  return (
    <>
      <PageHeader title="Buat pengajuan" description="Lengkapi data, lampirkan dokumen pendukung, lalu kirim. Anda akan mendapat notifikasi saat ditinjau." />
      <SubmissionForm action={createSubmission} folder={folder} targetLabel={targetLabel} allowedTypes={allowedTypes} klubs={klubs} defaultType={defaultType} defaultExtra={defaultExtra} templateContext={templateContext} />
    </>
  );
}
