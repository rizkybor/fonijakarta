import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import PartnerForm from "@/components/admin/PartnerForm";
import { createPartner } from "../actions";

export const metadata: Metadata = { title: "Tambah Mitra" };

export default async function NewPartnerPage() {
  await requireRole("superadmin");
  return (
    <>
      <PageHeader title="Tambah mitra / sponsor" />
      <PartnerForm action={createPartner} />
    </>
  );
}
