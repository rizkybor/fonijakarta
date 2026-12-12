import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import AthleteForm from "@/components/admin/AthleteForm";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchActivePointSystems } from "@/lib/points";
import { submitAthleteCreate } from "../../actions";
import { ButtonLink, Notice } from "@/components/admin/ui";
import { fetchKlubMissing, klubIncompleteMsg } from "@/lib/klubProfile";

export const metadata: Metadata = { title: "Ajukan Atlet Baru" };

export default async function AjukanAtletPage() {
  const session = await requireRole("klub");
  const supabase = await createServerSupabase();
  const [systems, missing] = await Promise.all([fetchActivePointSystems(supabase), fetchKlubMissing(supabase, session.klubId!)]);
  if (missing.length) {
    return (
      <>
        <PageHeader title="Ajukan atlet baru" description="Atlet tampil di situs setelah disetujui pengurus cabang." />
        <Notice tone="warning">{klubIncompleteMsg(missing, "klub")} Ajukan perubahan profil klub (Profil &amp; kontak serta Susunan pengurus), lalu tunggu persetujuan pengurus cabang.</Notice>
        <div className="mt-4"><ButtonLink href="/admin/klub-saya/ubah">Lengkapi profil klub</ButtonLink></div>
      </>
    );
  }
  return (
    <>
      <PageHeader title="Ajukan atlet baru" description="Atlet tampil di situs setelah disetujui pengurus cabang." />
      <AthleteForm action={submitAthleteCreate} klubId={session.klubId!} systems={systems} cancelHref="/admin/klub-saya" submitLabel="Ajukan" />
    </>
  );
}
