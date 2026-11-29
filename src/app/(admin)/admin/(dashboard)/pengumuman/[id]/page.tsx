import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AnnouncementForm from "@/components/admin/AnnouncementForm";
import type { AnnouncementRow } from "@/lib/validations/pengumuman";
import { updateAnnouncement } from "../actions";
import AuditTrail from "@/components/admin/AuditTrail";

export const metadata: Metadata = { title: "Ubah Pengumuman" };

export default async function EditPengumumanPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("pengumuman.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("announcements").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const row = data as AnnouncementRow;
  return (<><PageHeader title="Ubah pengumuman" description={row.title} /><AnnouncementForm action={updateAnnouncement.bind(null, row.id)} initial={row} /><AuditTrail row={row} className="mt-5 max-w-2xl" /></>);
}
