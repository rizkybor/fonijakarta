import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import PetaForm from "@/components/admin/PetaForm";
import { createPeta } from "../actions";

export const metadata: Metadata = { title: "Tambah Peta" };

export default async function NewPetaPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Tambah peta" />
      <PetaForm action={createPeta} />
    </>
  );
}
