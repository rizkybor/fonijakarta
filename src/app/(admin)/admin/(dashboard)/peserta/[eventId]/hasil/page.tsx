import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Trophy } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import ResultsEditor, { type ResultRow } from "@/components/admin/ResultsEditor";
import { EmptyState, Notice } from "@/components/admin/ui";
import { createServerSupabase } from "@/lib/supabase/server";
import { ATHLETE_CLASSES } from "@/lib/validations/klub";
import { CERTIFICATE_MODES, type CertificateMode, type EventRow } from "@/lib/validations/events";
import { originLabel } from "@/lib/participants";
import { fetchParticipants, requirePeserta } from "../../data";
import { publishResults, saveResults, unpublishResults } from "../../resultActions";

export const metadata: Metadata = { title: "Hasil & sertifikat" };

export default async function HasilPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const session = await requirePeserta("manage", eventId);
  // Sama dengan can_manage_results(): Pengprov atau penyelenggara.
  if (!(session.role === "superadmin" || session.role === "admin" || session.organizer)) redirect(`/admin/peserta/${eventId}`);
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("events").select("*").eq("id", eventId).maybeSingle();
  if (!data) notFound();
  const evt = data as EventRow;
  const { rows: all, error } = await fetchParticipants(eventId);
  const ids = evt.point_system_ids ?? [];
  const { data: ps } = ids.length ? await supabase.from("point_systems").select("id, name").in("id", ids).order("sort_order") : { data: [] };
  const systems = (ps ?? []) as { id: string; name: string }[];
  const certMode = (evt.certificate_mode ?? "none") as CertificateMode;
  const published = Boolean(evt.results_published_at);

  const rows: ResultRow[] = all.filter((p) => p.status !== "cancelled").map((p) => {
    const x = p as typeof p & { rank?: number | null; result_time?: string | null; result_status?: string | null; points?: Record<string, number> | null; cert_code?: string | null };
    return {
      id: p.id, name: p.name, class: p.class, bib: p.bib, present: p.status === "checked_in",
      origin: originLabel({ klub_name: p.klub?.name, origin_type: p.origin_type, origin_name: p.origin_name }),
      rank: x.rank ?? null, time: x.result_time ?? null, status: x.result_status ?? null, points: x.points ?? {}, cert: Boolean(x.cert_code),
    };
  });

  return (
    <>
      <Link href={`/admin/peserta/${eventId}`} className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Daftar peserta</Link>
      <PageHeader title="Hasil & sertifikat" description={evt.title} />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error}</Notice></div> : null}
      <div className="mb-4">
        <Notice tone={published ? "success" : "info"}>
          {published ? <><b>Hasil sudah terbit</b> di halaman event. </> : <>Isi hasil lalu klik <b>Terbitkan hasil</b> agar tampil di situs. </>}
          Sertifikat: <b>{CERTIFICATE_MODES.find((m) => m.value === certMode)?.label}</b>{certMode === "winners" ? ` (juara 1–${evt.certificate_top ?? 3} per kelas, hasil OK, sudah registrasi ulang)` : certMode === "attendees" ? " (peserta yang sudah registrasi ulang)" : ""}.
          {" "}Poin: <b>{systems.length ? systems.map((s) => s.name).join(", ") : "tidak dihitung"}</b>. Ubah pilihan ini di form event.
        </Notice>
      </div>
      {rows.length ? (
        <ResultsEditor rows={rows} systems={systems} classOrder={[...ATHLETE_CLASSES]} published={published} certMode={certMode}
          save={saveResults.bind(null, eventId)} publish={publishResults.bind(null, eventId)} unpublish={unpublishResults.bind(null, eventId)}
          certHref={`/admin/peserta/${eventId}/sertifikat`} />
      ) : (
        <EmptyState icon={<Trophy />} title="Belum ada peserta" description="Hasil bisa diisi setelah ada peserta terdaftar." />
      )}
    </>
  );
}
