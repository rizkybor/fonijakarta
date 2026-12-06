import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import KalenderForm from "@/components/admin/KalenderForm";
import { createServerSupabase } from "@/lib/supabase/server";
import { createKalender } from "../actions";
import { fetchLinkableEvents } from "../linkable";

export const metadata: Metadata = { title: "Tambah Agenda Kalender" };

export default async function NewKalenderPage() {
  await requirePermission("events.manage");
  const events = await fetchLinkableEvents(await createServerSupabase());
  return (<><PageHeader title="Tambah agenda" description="Agenda tampil di Kalender Kegiatan halaman Events." /><KalenderForm action={createKalender} events={events} /></>);
}
