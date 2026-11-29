import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { assertRegion, requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AthleteForm from "@/components/admin/AthleteForm";
import { fetchActivePointSystems, pointsBySystem, withPointsFallback } from "@/lib/points";
import { ATHLETE_FULL, type AthleteRow } from "@/lib/validations/klub";
import { updateAthlete } from "../../../actions";
import AuditTrail from "@/components/admin/AuditTrail";

export const metadata: Metadata = { title: "Ubah Atlet" };

export default async function EditAthletePage({ params }: { params: Promise<{ id: string; athleteId: string }> }) {
  const session = await requirePermission("klub.manage");
  const { id, athleteId } = await params;
  const supabase = await createServerSupabase();
  const [data, { data: klub }, systems] = await Promise.all([
    withPointsFallback(
      () => supabase.from("athletes").select(ATHLETE_FULL).eq("id", athleteId).eq("klub_id", id).maybeSingle(),
      () => supabase.from("athletes").select("*").eq("id", athleteId).eq("klub_id", id).maybeSingle(),
    ),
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
      <AuditTrail row={athlete} className="mt-5 max-w-2xl" />
    </>
  );
}
