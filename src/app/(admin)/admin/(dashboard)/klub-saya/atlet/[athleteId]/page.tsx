import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AthleteForm from "@/components/admin/AthleteForm";
import { ATHLETE_WITH_POINTS, fetchActivePointSystems, pointsBySystem, withPointsFallback } from "@/lib/points";
import type { AthleteRow } from "@/lib/validations/klub";
import { submitAthleteUpdate } from "../../actions";

export const metadata: Metadata = { title: "Ajukan Ubah Atlet" };

export default async function AjukanUbahAtletPage({ params }: { params: Promise<{ athleteId: string }> }) {
  const session = await requireRole("klub");
  const { athleteId } = await params;
  const supabase = await createServerSupabase();
  const [data, systems] = await Promise.all([
    withPointsFallback(
      () => supabase.from("athletes").select(ATHLETE_WITH_POINTS).eq("id", athleteId).eq("klub_id", session.klubId!).maybeSingle(),
      () => supabase.from("athletes").select("*").eq("id", athleteId).eq("klub_id", session.klubId!).maybeSingle(),
    ),
    fetchActivePointSystems(supabase),
  ]);
  if (!data) notFound();
  const athlete = data as AthleteRow;
  const bySystem = pointsBySystem(athlete.athlete_points);
  const initialPoints = Object.fromEntries(systems.map((s) => [s.code, bySystem[s.id] ?? 0]));

  return (
    <>
      <PageHeader title="Ajukan perubahan atlet" description={athlete.name} />
      <AthleteForm action={submitAthleteUpdate.bind(null, athlete.id)} klubId={session.klubId!} initial={athlete} systems={systems} initialPoints={initialPoints} cancelHref="/admin/klub-saya" submitLabel="Ajukan perubahan" />
    </>
  );
}
