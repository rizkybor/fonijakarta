import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole, assertRegion } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AthleteForm from "@/components/admin/AthleteForm";
import { fetchActivePointSystems, pointsBySystem } from "@/lib/points";
import type { AthleteRow } from "@/lib/validations/klub";
import { updateAthlete } from "../../../actions";

export const metadata: Metadata = { title: "Ubah Atlet" };

export default async function EditAthletePage({ params }: { params: Promise<{ id: string; athleteId: string }> }) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const { id, athleteId } = await params;
  const supabase = await createServerSupabase();
  const [{ data }, { data: klub }, systems] = await Promise.all([
    supabase.from("athletes").select("*, athlete_points(system_id, points)").eq("id", athleteId).eq("klub_id", id).maybeSingle(),
    supabase.from("klub").select("region").eq("id", id).maybeSingle(),
    fetchActivePointSystems(supabase),
  ]);
  if (!data || !klub) notFound();
  assertRegion(session, klub.region);
  const athlete = data as AthleteRow;
  const bySystem = pointsBySystem(athlete.athlete_points);
  const initialPoints = Object.fromEntries(systems.map((s) => [s.code, bySystem[s.id] ?? 0]));

  return (
    <>
      <PageHeader title="Ubah atlet" description={athlete.name} />
      <AthleteForm action={updateAthlete.bind(null, id, athlete.id)} klubId={id} initial={athlete} systems={systems} initialPoints={initialPoints} />
    </>
  );
}
