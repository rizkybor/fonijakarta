import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { assertRegion, requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AthleteForm from "@/components/admin/AthleteForm";
import { fetchActivePointSystems } from "@/lib/points";
import { createAthlete } from "../../../actions";
import { ButtonLink, Notice } from "@/components/admin/ui";
import { fetchKlubMissing, klubIncompleteMsg } from "@/lib/klubProfile";

export const metadata: Metadata = { title: "Tambah Atlet" };

export default async function NewAthletePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("klub.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const [{ data: klub }, systems] = await Promise.all([
    supabase.from("klub").select("id, name, region").eq("id", id).maybeSingle(),
    fetchActivePointSystems(supabase),
  ]);
  if (!klub) notFound();
  assertRegion(session, klub.region);
  const missing = session.role === "cabang" ? await fetchKlubMissing(supabase, klub.id) : [];
  if (missing.length) {
    return (
      <>
        <PageHeader title="Tambah atlet" description={klub.name} />
        <Notice tone="warning">{klubIncompleteMsg(missing, "cabang")} Isi di bagian <b>Profil &amp; kontak</b> dan <b>Susunan pengurus klub</b> pada halaman klub.</Notice>
        <div className="mt-4"><ButtonLink href={`/admin/klub/${klub.id}`}>Lengkapi profil klub</ButtonLink></div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Tambah atlet" description={klub.name} />
      <AthleteForm action={createAthlete.bind(null, klub.id)} klubId={klub.id} systems={systems} />
    </>
  );
}
