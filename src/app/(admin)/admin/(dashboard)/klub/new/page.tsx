import type { Metadata } from "next";
import { requireRole, regionScope } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import KlubForm from "@/components/admin/KlubForm";
import { createKlub } from "../actions";

export const metadata: Metadata = { title: "Tambah Klub" };

export default async function NewKlubPage() {
  const session = await requireRole("superadmin", "admin", "cabang");
  const scope = regionScope(session);
  return (
    <>
      <PageHeader title="Tambah klub" description="Setelah disimpan, Anda bisa menambahkan atlet." />
      <KlubForm action={createKlub} lockedRegion={scope} />
    </>
  );
}
