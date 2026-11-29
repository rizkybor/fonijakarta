import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole, assertRegion } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AthleteForm from "@/components/admin/AthleteForm";
import { fetchActivePointSystems } from "@/lib/points";
import { createAthlete } from "../../../actions";

export const metadata: Metadata = { title: "Tambah Atlet" };

export default async function NewAthletePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const [{ data: klub }, systems] = await Promise.all([
    supabase.from("klub").select("id, name, region").eq("id", id).maybeSingle(),
    fetchActivePointSystems(supabase),
  ]);
  if (!klub) notFound();
  assertRegion(session, klub.region);

  return (
    <>
      <PageHeader title="Tambah atlet" description={klub.name} />
      <AthleteForm action={createAthlete.bind(null, klub.id)} klubId={klub.id} systems={systems} />
    </>
  );
}
