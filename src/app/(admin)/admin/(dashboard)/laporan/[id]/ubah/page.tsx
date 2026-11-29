import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ReportForm from "@/components/admin/ReportForm";
import { Notice } from "@/components/admin/ui";
import { TARGET_LABEL, type ReportRow } from "@/lib/validations/laporan";
import { updateReport } from "../../actions";

export const metadata: Metadata = { title: "Ubah Laporan" };

export default async function EditLaporanPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("reports").select("*, report_files(id, path, name, size, mime)").eq("id", id).eq("submitted_by", session.userId).maybeSingle();
  if (!data) notFound();
  const r = data as unknown as ReportRow;
  if (r.status === "reviewed") redirect(`/admin/laporan/${id}`);
  return (
    <>
      <PageHeader title="Ubah laporan" description={r.title} />
      {r.status === "revision" && r.review_note ? <div className="mb-4"><Notice tone="warning"><span className="font-semibold">Catatan peninjau:</span> {r.review_note}</Notice></div> : null}
      <ReportForm action={updateReport.bind(null, r.id)} initial={r} folder={r.folder} targetLabel={TARGET_LABEL[r.target_level]} />
    </>
  );
}
