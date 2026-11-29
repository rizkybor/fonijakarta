import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole, assertRegion } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AthleteForm from "@/components/admin/AthleteForm";
import type { AthleteRow } from "@/lib/validations/klub";
import { updateAthlete } from "../../../actions";

export const metadata: Metadata = { title: "Ubah Atlet" };

export default async function EditAthletePage({ params }: { params: Promise<{ id: string; athleteId: string }> }) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const { id, athleteId } = await params;
  const supabase = await createServerSupabase();
  const [{ data }, { data: klub }] = await Promise.all([
    supabase.from("athletes").select("*").eq("id", athleteId).eq("klub_id", id).maybeSingle(),
    supabase.from("klub").select("region").eq("id", id).maybeSingle(),
  ]);
  if (!data || !klub) notFound();
  assertRegion(session, klub.region);
  const athlete = data as AthleteRow;

  return (
    <>
      <PageHeader title="Ubah atlet" description={athlete.name} />
      <AthleteForm action={updateAthlete.bind(null, id, athlete.id)} klubId={id} initial={athlete} />
    </>
  );
}
