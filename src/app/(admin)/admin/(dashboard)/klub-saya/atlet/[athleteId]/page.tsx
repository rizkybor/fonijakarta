import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AthleteForm from "@/components/admin/AthleteForm";
import type { AthleteRow } from "@/lib/validations/klub";
import { submitAthleteUpdate } from "../../actions";

export const metadata: Metadata = { title: "Ajukan Ubah Atlet" };

export default async function AjukanUbahAtletPage({ params }: { params: Promise<{ athleteId: string }> }) {
  const session = await requireRole("klub");
  const { athleteId } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("athletes").select("*").eq("id", athleteId).eq("klub_id", session.klubId!).maybeSingle();
  if (!data) notFound();
  const athlete = data as AthleteRow;

  return (
    <>
      <PageHeader title="Ajukan perubahan atlet" description={athlete.name} />
      <AthleteForm action={submitAthleteUpdate.bind(null, athlete.id)} klubId={session.klubId!} initial={athlete} cancelHref="/admin/klub-saya" />
    </>
  );
}
