import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Trophy } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import ResultsEditor, { type ResultRow } from "@/components/admin/ResultsEditor";
import { EmptyState, Notice } from "@/components/admin/ui";
import { createServerSupabase } from "@/lib/supabase/server";
import { ATHLETE_CLASSES } from "@/lib/validations/klub";
import { type CertificateMode, type EventRow } from "@/lib/validations/events";
import { certModeFlags, certTexts, isWinnerCert } from "@/lib/certTexts";
import { originLabel } from "@/lib/participants";
import { fetchParticipants, requireResults } from "../../data";
import { commitTimingImport, previewTimingImport, publishResults, saveResults, unpublishResults } from "../../resultActions";
import TimingImport from "@/components/admin/TimingImport";

export const metadata: Metadata = { title: "Hasil & sertifikat" };

export default async function HasilPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  await requireResults(eventId);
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
  const ct = certTexts(evt.cert_texts), cf = certModeFlags(certMode);
  const certSummary = [
    cf.winner ? `${ct.winner.heading.toLowerCase().replace(/^./, (c) => c.toUpperCase())} untuk ${ct.winner.label} 1–${evt.certificate_top ?? 3} per kelas (hasil OK, sudah Hadir)` : null,
    cf.participant ? `${ct.participant.heading.toLowerCase().replace(/^./, (c) => c.toUpperCase())} untuk ${cf.winner ? "peserta Hadir lainnya" : "semua peserta Hadir"}` : null,
  ].filter(Boolean).join(" · ") || "tidak ada";

  const allRows: ResultRow[] = all.filter((p) => p.status !== "cancelled").map((p) => {
    const x = p as typeof p & { rank?: number | null; result_time?: string | null; result_status?: string | null; points?: Record<string, number> | null; cert_code?: string | null };
    return {
      id: p.id, name: p.name, class: p.class, bib: p.bib, present: p.status === "checked_in",
      origin: originLabel({ klub_name: p.klub?.name, origin_type: p.origin_type, origin_name: p.origin_name }),
      rank: x.rank ?? null, time: x.result_time ?? null, status: x.result_status ?? null, points: x.points ?? {}, cert: Boolean(x.cert_code),
    };
  });
  // Hanya peserta yang Hadir (sudah registrasi ulang) yang ditampilkan & diisi hasilnya.
  const rows = allRows.filter((r) => r.present);
  const absent = allRows.length - rows.length;
  const absentWithResult = allRows.filter((r) => !r.present && (r.rank != null || r.status != null || r.time != null)).length;

  // Sertifikat yang isinya (register, migrasi 8100) tidak lagi sesuai hasil terbaru → perlu Terbitkan ulang.
  let stale = 0;
  if (published && certMode !== "none") {
    const { data: reg } = await supabase.from("certificate_registry").select("participant_id, kind, name, class, rank, result_time").eq("event_id", eventId).eq("status", "valid");
    if (reg) {
      const byPid = new Map((reg as { participant_id: string | null; kind: string; name: string; class: string | null; rank: number | null; result_time: string | null }[]).map((x) => [x.participant_id, x]));
      for (const r of allRows) {
        const ok = (r.status ?? "ok") === "ok";
        const rank = ok ? r.rank : null, time = ok ? r.time : null;
        const win = isWinnerCert(certMode, evt.certificate_top, rank);
        const eligible = r.present && (cf.participant || win);
        const cur = byPid.get(r.id);
        if (eligible !== Boolean(cur)) stale++;
        else if (cur && (cur.name !== r.name || (cur.class ?? null) !== (r.class ?? null) || (cur.rank ?? null) !== (rank ?? null)
          || (cur.result_time ?? null) !== (time ?? null) || cur.kind !== (win ? "winner" : "participant"))) stale++;
      }
    }
  }

  // Sidik jari isi hasil (hash string sederhana).
  let resultsKey = 7;
  for (const ch of rows.map((r) => `${r.id}:${r.rank ?? ""}:${r.time ?? ""}:${r.status ?? ""}`).join("|")) resultsKey = (resultsKey * 31 + ch.charCodeAt(0)) % 2_147_483_647;

  return (
    <>
      <Link href={`/admin/peserta/${eventId}`} className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Daftar peserta</Link>
      <PageHeader title="Hasil & sertifikat" description={evt.title} />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error}</Notice></div> : null}
      <div className="mb-4">
        <Notice tone={published ? "success" : "info"}>
          {published ? <><b>Hasil sudah terbit</b> di halaman event. </> : <>Isi hasil lalu klik <b>Terbitkan hasil</b> agar tampil di situs. </>}
          Sertifikat: <b>{certSummary}</b>.
          {" "}Poin: <b>{systems.length ? systems.map((s) => s.name).join(", ") : "tidak dihitung"}</b>. Ubah pilihan ini di form event.
        </Notice>
      </div>
      {stale ? (
        <div className="mb-4">
          <Notice tone="warning"><b>{stale} sertifikat belum sesuai hasil terbaru.</b> Sertifikat yang sudah terbit tidak berubah otomatis; klik <b>Terbitkan ulang</b> agar sertifikat & halaman verifikasi diperbarui (kode lama dicabut dan diganti).</Notice>
        </div>
      ) : null}
      {absent ? (
        <div className="mb-4">
          <Notice tone="info">{absent} peserta belum Hadir tidak ditampilkan. Tandai Hadir di registrasi ulang, atau unggah hasil timing (pelari yang punya hasil otomatis ditandai Hadir).{absentWithResult ? <> <b>{absentWithResult} di antaranya sudah punya hasil</b> tetapi tidak dihitung sampai ditandai Hadir.</> : null}</Notice>
        </div>
      ) : null}
      {allRows.length ? (
        <TimingImport eventDate={evt.starts_at ? evt.starts_at.slice(0, 10) : null}
          preview={previewTimingImport.bind(null, eventId)} commit={commitTimingImport.bind(null, eventId)} />
      ) : null}
      {rows.length ? (
        // key berubah saat hasil berubah (mis. setelah unggah dari timing) agar isian editor dimuat ulang dari data terbaru.
        <ResultsEditor key={resultsKey} rows={rows} systems={systems} classOrder={[...ATHLETE_CLASSES]} published={published} certMode={certMode}
          save={saveResults.bind(null, eventId)} publish={publishResults.bind(null, eventId)} unpublish={unpublishResults.bind(null, eventId)}
          certHref={`/admin/peserta/${eventId}/sertifikat`} />
      ) : (
        <EmptyState icon={<Trophy />} title={allRows.length ? "Belum ada peserta Hadir" : "Belum ada peserta"} description={allRows.length ? "Hasil diisi untuk peserta yang sudah registrasi ulang (Hadir), atau unggah hasil timing di atas." : "Hasil bisa diisi setelah ada peserta terdaftar."} />
      )}
    </>
  );
}
