import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import AthleteForm from "@/components/admin/AthleteForm";
import { submitAthleteCreate } from "../../actions";

export const metadata: Metadata = { title: "Ajukan Atlet Baru" };

export default async function AjukanAtletPage() {
  const session = await requireRole("klub");
  return (
    <>
      <PageHeader title="Ajukan atlet baru" description="Atlet tampil di situs setelah disetujui pengurus cabang." />
      <AthleteForm action={submitAthleteCreate} klubId={session.klubId!} cancelHref="/admin/klub-saya" />
    </>
  );
}
