import type { Metadata } from "next";
import { requireRole, regionScope } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import PetaForm from "@/components/admin/PetaForm";
import { createPeta } from "../actions";

export const metadata: Metadata = { title: "Tambah Peta" };

export default async function NewPetaPage() {
  const session = await requireRole("superadmin", "admin", "cabang");
  const scope = regionScope(session);
  return (
    <>
      <PageHeader title="Tambah peta" />
      <PetaForm action={createPeta} lockedRegion={scope} />
    </>
  );
}
