import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SubmissionForm from "@/components/admin/SubmissionForm";
import { Notice } from "@/components/admin/ui";
import type { SubmissionRow } from "@/lib/validations/submission";
import { updateSubmission } from "../../actions";

export const metadata: Metadata = { title: "Ubah Pengajuan" };

export default async function EditSubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole("klub", "cabang");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("submissions").select("*, submission_files(id, path, name, size, mime)").eq("id", id).eq("submitted_by", session.userId).maybeSingle();
  if (!data) notFound();
  const s = data as unknown as SubmissionRow;
  if (s.status === "approved" || s.status === "rejected") redirect(`/admin/pengajuan/${id}`);
  const targetLabel = session.role === "klub" ? "Pengurus Cabang wilayah klub Anda" : "Pengurus Provinsi DKI Jakarta";

  return (
    <>
      <PageHeader title="Ubah pengajuan" description={s.title} />
      {s.status === "revision" && s.review_note ? <div className="mb-4"><Notice tone="warning"><span className="font-semibold">Catatan peninjau:</span> {s.review_note}</Notice></div> : null}
      <SubmissionForm action={updateSubmission.bind(null, s.id)} initial={s} folder={s.folder} targetLabel={targetLabel} />
    </>
  );
}
