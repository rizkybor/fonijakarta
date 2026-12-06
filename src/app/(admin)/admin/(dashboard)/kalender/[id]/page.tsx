import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import KalenderForm from "@/components/admin/KalenderForm";
import AuditTrail from "@/components/admin/AuditTrail";
import type { KalenderRow } from "@/lib/kalender";
import { updateKalender } from "../actions";
import { fetchLinkableEvents } from "../linkable";

export const metadata: Metadata = { title: "Ubah Agenda Kalender" };

export default async function EditKalenderPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("events.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("kalender_kegiatan").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const row = data as KalenderRow;
  const events = await fetchLinkableEvents(supabase, row.event_id);
  return (<><PageHeader title="Ubah agenda" description={row.title} /><KalenderForm action={updateKalender.bind(null, row.id)} initial={row} events={events} /><AuditTrail row={row} className="mt-5 max-w-2xl" /></>);
}
