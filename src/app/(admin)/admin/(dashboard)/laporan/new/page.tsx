import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import ReportForm from "@/components/admin/ReportForm";
import { createReport } from "../actions";

export const metadata: Metadata = { title: "Buat Laporan" };

export default async function NewLaporanPage() {
  const session = await requireAdmin();
  const target = session.role === "klub" ? "Pengurus Cabang wilayah klub Anda" : session.role === "cabang" ? "Pengurus Provinsi DKI Jakarta" : "Pengurus Pusat FONI";
  return (
    <>
      <PageHeader title="Buat laporan" description={`Ditujukan ke ${target}. Simpan sebagai draf dulu bila belum lengkap.`} />
      <ReportForm action={createReport} folder={crypto.randomUUID()} targetLabel={target} />
    </>
  );
}
