import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import EventForm from "@/components/admin/EventForm";
import EventDocuments, { type EventDocument } from "@/components/admin/EventDocuments";
import type { EventRow } from "@/lib/validations/events";
import { updateEvent } from "../actions";
import AuditTrail from "@/components/admin/AuditTrail";

export const metadata: Metadata = { title: "Ubah Event" };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("events.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const [{ data }, { data: docs }] = await Promise.all([
    supabase.from("events").select("*").eq("id", id).maybeSingle(),
    supabase.from("event_documents").select("id, path, name, size, mime, label, created_at").eq("event_id", id).order("created_at"),
  ]);
  if (!data) notFound();
  const evt = data as EventRow;

  return (
    <>
      <PageHeader title="Ubah event" description={evt.title} />
      {!evt.starts_at ? (
        <p className="mb-4 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
          Tanggal event ini belum terbaca dari teks lama &quot;{evt.date}&quot;. Isi tanggal mulai lalu simpan.
        </p>
      ) : null}
      <EventForm action={updateEvent.bind(null, evt.id)} initial={evt} />
      <div className="mt-6">
        <EventDocuments eventId={evt.id} documents={(docs ?? []) as EventDocument[]} />
      </div>
      <AuditTrail row={evt} className="mt-5 max-w-2xl" />
    </>
  );
}
