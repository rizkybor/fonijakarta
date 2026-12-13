import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import CertSettingsForm from "@/components/admin/CertSettingsForm";
import { hasPermission, requireRole } from "@/lib/auth/admin";
import { getCertDefaults } from "@/lib/certAssets";
import { saveCertSettings } from "./actions";

export const metadata: Metadata = { title: "Pengaturan sertifikat" };

export default async function CertSettingsPage() {
  const session = await requireRole("superadmin", "admin");
  if (!hasPermission(session, "events.manage")) redirect("/admin/events");
  const d = await getCertDefaults();
  return (
    <>
      <Link href="/admin/events" className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Events</Link>
      <PageHeader title="Pengaturan sertifikat" description="Tanda tangan Ketua Umum dan stempel FONI DKI Jakarta yang bisa dipakai di sertifikat event Pengprov." />
      <CertSettingsForm action={saveCertSettings} initial={{ name: d.signer.name, title: d.signer.title, hasSignature: Boolean(d.signer.signature), hasStamp: Boolean(d.stamp), version: `${d.signer.signature ?? ""}${d.stamp ?? ""}` }} />
    </>
  );
}
