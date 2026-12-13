import { rupiah } from "@/lib/participants";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ClipboardCheck, Users, MapPin } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import EventThumb from "@/components/admin/EventThumb";
import FilterBar from "@/components/admin/FilterBar";
import { Badge, EmptyState, Notice, Panel, buttonClass } from "@/components/admin/ui";
import { createServerSupabase } from "@/lib/supabase/server";
import { todayJakarta } from "@/lib/events";
import { likePattern } from "@/lib/paging";
import { REGISTRATION_MODES } from "@/lib/validations/events";
import { requirePeserta } from "./data";
import ResultBadge, { resultStateOf } from "./ResultBadge";
import { ownsEvent } from "../events/access";

export const metadata: Metadata = { title: "Peserta event" };

type Row = { id: string; title: string; date: string | null; starts_at: string | null; ends_at: string | null; location: string | null; image?: string | null; registration_mode?: string | null; is_paid?: boolean | null; fee_amount?: number | null;
  owner_level?: "provinsi" | "cabang" | "klub" | null; owner_region?: string | null; owner_klub_id?: string | null; approval_status?: string | null; results_published_at?: string | null };

export default async function PesertaIndexPage({ searchParams }: { searchParams: Promise<{ q?: string; time?: string }> }) {
  const session = await requirePeserta();
  const { q = "", time = "" } = await searchParams;
  const supabase = await createServerSupabase();
  const today = todayJakarta();
  // Bawaan: event yang belum lewat lebih dari 30 hari.
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - 30 * 86_400_000).toISOString().slice(0, 10);
  let query = supabase.from("events").select("*").order("starts_at", { ascending: true, nullsFirst: false }).limit(60);
  // Pengurus Klub: hanya event klubnya sendiri (penyelenggara).
  if (session.role === "klub") query = query.eq("owner_level", "klub").eq("owner_klub_id", session.klubId ?? "-");
  if (q.trim()) query = query.ilike("title", likePattern(q.trim()));
  if (time === "past") query = query.lt("starts_at", today).order("starts_at", { ascending: false });
  else if (time !== "all") query = query.gte("starts_at", from);
  const { data, error } = await query;
  const events = ((data ?? []) as Row[]).sort((a, b) => (time === "past" ? (b.starts_at ?? "").localeCompare(a.starts_at ?? "") : (a.starts_at ?? "").localeCompare(b.starts_at ?? "")));

  // Jumlah peserta & hadir per event (sesuai cakupan akun).
  const counts = new Map<string, { total: number; hadir: number; pending: number; results: number }>();
  const owned = (e: Row) => ownsEvent(session, e);
  const manageOf = (e: Row) => session.canManage || owned(e);
  const checkinOf = (e: Row) => session.canCheckin || owned(e);
  if (events.some(manageOf)) {
    const { data: ps } = await supabase.from("event_participants").select("event_id, status, rank, result_status").in("event_id", events.filter(manageOf).map((e) => e.id)).not("status", "in", "(cancelled,rejected)");
    for (const p of ps ?? []) {
      const c = counts.get(p.event_id as string) ?? { total: 0, hadir: 0, pending: 0, results: 0 };
      if (p.rank != null || p.result_status != null) c.results += 1;
      if (p.status === "pending") { c.pending += 1; counts.set(p.event_id as string, c); continue; }
      c.total += 1; if (p.status === "checked_in") c.hadir += 1;
      counts.set(p.event_id as string, c);
    }
  }
  const modeLabel = (m?: string | null) => REGISTRATION_MODES.find((x) => x.value === (m ?? "antar_klub"))?.label ?? "Antar klub FONI";

  return (
    <>
      <PageHeader
        title="Peserta event"
        description={session.role === "klub"
          ? "Peserta event yang diselenggarakan klub Anda dan registrasi ulang di hari acara."
          : session.role === "cabang"
          ? `Daftar peserta dari klub di ${session.region} dan registrasi ulang di hari acara.`
          : "Daftar peserta per event, registrasi ulang di hari acara, rekap kehadiran, dan ekspor."}
      />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error.message}</Notice></div> : null}
      <Panel>
        <FilterBar fields={[
          { name: "q", label: "Cari event", type: "search", placeholder: "Cari judul event…" },
          { name: "time", label: "Waktu", type: "select", options: [{ value: "all", label: "Semua" }, { value: "past", label: "Sudah lewat" }] },
        ]} />
        {events.length === 0 ? (
          <EmptyState icon={<CalendarDays />} title="Tidak ada event" description={q || time ? "Ubah kata kunci atau filter." : "Belum ada event dalam 30 hari terakhir atau yang akan datang. Pilih Waktu: Semua untuk melihat event lama."} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {events.map((e) => {
              const c = counts.get(e.id), done = resultStateOf(e.results_published_at, c?.results ?? 0), isToday = e.starts_at != null && e.starts_at <= today && (e.ends_at ?? e.starts_at) >= today;
              return (
                <li key={e.id} className="flex flex-col gap-3 px-4 py-3.5 md:flex-row md:items-center md:justify-between">
                  <div className="flex min-w-0 items-start gap-3.5">
                  <EventThumb src={e.image} alt={`Poster ${e.title}`} width={52} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/peserta/${e.id}`} className="text-[14px] font-semibold text-slate-900 hover:text-foni-navy hover:underline">{e.title}</Link>
                      {done ? <ResultBadge state={done} /> : null}
                      {isToday && !done ? <Badge tone="success">Hari ini</Badge> : null}
                      {owned(e) ? <Badge tone="info">Penyelenggara</Badge> : null}
                      {c?.pending ? <Link href={`/admin/peserta/${e.id}#konfirmasi`}><Badge tone="warning">{c.pending} menunggu konfirmasi</Badge></Link> : null}
                      {e.approval_status && e.approval_status !== "approved" ? <Badge tone="warning">{e.approval_status === "pending" ? "Menunggu persetujuan" : e.approval_status === "draft" ? "Draf" : "Ditolak"}</Badge> : null}
                      <Badge tone="neutral">{modeLabel(e.registration_mode)}</Badge>
                      {e.is_paid ? <Badge tone="warning">Berbayar {rupiah(e.fee_amount)}</Badge> : null}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[12.5px] text-slate-500">
                      <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{e.date ?? e.starts_at ?? "–"}</span>
                      {e.location ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{e.location}</span> : null}
                      {manageOf(e) ? <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{c ? `${c.total} peserta · ${c.hadir} hadir${c.results ? ` · ${c.results} hasil` : ""}` : "Belum ada peserta"}</span> : null}
                    </div>
                  </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {manageOf(e) ? <Link href={`/admin/peserta/${e.id}`} className={buttonClass("secondary", "sm")}><Users className="h-3.5 w-3.5" /> Peserta</Link> : null}
                    {checkinOf(e) ? <Link href={`/admin/peserta/${e.id}/registrasi-ulang`} className={buttonClass(isToday ? "primary" : "secondary", "sm")}><ClipboardCheck className="h-3.5 w-3.5" /> Registrasi ulang</Link> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}
