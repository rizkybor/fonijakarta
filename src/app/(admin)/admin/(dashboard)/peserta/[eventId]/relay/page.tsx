import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import { Notice } from "@/components/admin/ui";
import { createServerSupabase } from "@/lib/supabase/server";
import RelayTeams, { type RelayParticipant, type RelayTeam } from "@/components/admin/RelayTeams";
import { fetchPesertaEvent, requirePeserta } from "../../data";
import { deleteRelayTeam, saveRelayTeam } from "../../relayActions";

export const metadata: Metadata = { title: "Tim relay" };

export default async function RelayPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const session = await requirePeserta("any", eventId);
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) notFound();
  const back = <Link href={`/admin/peserta/${eventId}`} className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Daftar peserta</Link>;
  if (!evt.relay.enabled) {
    return (<>{back}<PageHeader title="Tim relay" description={evt.title} /><Notice tone="warning">Event ini bukan event relay. Aktifkan “Event relay (tim)” di pengaturan event terlebih dahulu.</Notice></>);
  }

  const supabase = await createServerSupabase();
  const [pRes, tRes] = await Promise.all([
    supabase.from("event_participants").select("id, name, gender, class, bib, origin_name, klub:klub_id(name)")
      .eq("event_id", eventId).not("status", "in", "(pending,rejected,cancelled)").order("class").order("name"),
    supabase.from("relay_teams").select("id, name, category, bib, members:relay_team_members(participant_id, leg)")
      .eq("event_id", eventId).order("category").order("name"),
  ]);
  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
  const participants: RelayParticipant[] = (pRes.data ?? []).map((p) => ({
    id: p.id as string, name: p.name as string, gender: p.gender as "L" | "P", class: (p.class as string) ?? null, bib: (p.bib as string) ?? null,
    klub: one(p.klub as { name: string } | { name: string }[] | null)?.name ?? (p.origin_name as string) ?? null,
  }));
  const teams: RelayTeam[] = (tRes.data ?? []).map((t) => ({
    id: t.id as string, name: t.name as string, category: (t.category as string) ?? null, bib: (t.bib as string) ?? null,
    members: ((t.members as { participant_id: string; leg: number }[]) ?? []).sort((a, b) => a.leg - b.leg).map((m) => m.participant_id),
  }));
  const rule = `${evt.relay.mode === "same" ? "Kelas sama" : "Mix kelas"} · ${evt.relay.max ? `${evt.relay.min}–${evt.relay.max}` : `min. ${evt.relay.min}`} atlet per tim · boleh lintas klub`;

  return (
    <>
      {back}
      <PageHeader title="Tim relay" description={`${evt.title} · ${rule}`} />
      {tRes.error ? (
        <Notice tone="warning">Tabel tim relay belum tersedia. Jalankan migrasi 20261210007200_relay_teams.sql terlebih dahulu.</Notice>
      ) : (
        <RelayTeams
          mode={evt.relay.mode} min={evt.relay.min} max={evt.relay.max} canManage={session.canManage}
          participants={participants} teams={teams}
          save={saveRelayTeam.bind(null, eventId)} remove={deleteRelayTeam.bind(null, eventId)}
        />
      )}
    </>
  );
}
