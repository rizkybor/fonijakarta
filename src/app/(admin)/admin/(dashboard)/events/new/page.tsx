import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PageHeader from "@/components/admin/PageHeader";
import EventForm from "@/components/admin/EventForm";
import { createEvent } from "../actions";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchActivePointSystems } from "@/lib/points";
import { getCertDefaults } from "@/lib/certAssets";
import { canSetCertificate, ownerName, requireEventsAccess, reviewerOf } from "../access";

export const metadata: Metadata = { title: "Tambah Event" };

export default async function NewEventPage() {
  const session = await requireEventsAccess();
  const { access } = session;
  if (!access.full && !access.own) redirect("/admin/events");
  const systems = access.full ? await fetchActivePointSystems(await createServerSupabase()) : null;
  const cd = access.full ? await getCertDefaults() : null;
  const certDefaults = cd ? { signerName: cd.signer.name || null, signerTitle: cd.signer.title || null, hasStamp: Boolean(cd.stamp) } : null;
  const owner = access.full ? null : { name: ownerName(session), reviewer: reviewerOf(session.role) };
  return (
    <>
      <PageHeader title="Tambah event"
        description={owner ? `Penyelenggara: ${owner.name}. Event tampil di situs setelah disetujui ${owner.reviewer}.` : undefined} />
      <EventForm action={createEvent} owner={owner} pointSystems={systems?.map((p) => ({ id: p.id, name: p.name, description: p.description ?? null })) ?? null} allowInternal={session.role === "klub" && !access.full} canRequestOnline={session.role === "klub" && !access.full} allowCertificate={canSetCertificate(session)}
          certDefaults={certDefaults} />
    </>
  );
}
