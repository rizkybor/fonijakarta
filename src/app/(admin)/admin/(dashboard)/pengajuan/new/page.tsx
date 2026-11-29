import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import SubmissionForm from "@/components/admin/SubmissionForm";
import { createSubmission } from "../actions";

export const metadata: Metadata = { title: "Buat Pengajuan" };

export default async function NewSubmissionPage() {
  const session = await requireRole("klub", "cabang");
  const folder = crypto.randomUUID();
  const targetLabel = session.role === "klub" ? "Pengurus Cabang wilayah klub Anda" : "Pengurus Provinsi DKI Jakarta";
  return (
    <>
      <PageHeader title="Buat pengajuan" description="Lengkapi data, lampirkan dokumen pendukung, lalu kirim. Anda akan mendapat notifikasi saat ditinjau." />
      <SubmissionForm action={createSubmission} folder={folder} targetLabel={targetLabel} />
    </>
  );
}
