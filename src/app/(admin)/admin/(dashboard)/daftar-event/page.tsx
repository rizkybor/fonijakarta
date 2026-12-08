import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, MapPin, UserPlus, Users } from "lucide-react";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import { Badge, EmptyState, Notice, Panel, buttonClass } from "@/components/admin/ui";
import { REGISTRATION_MODES } from "@/lib/validations/events";
import { rupiah } from "@/lib/participants";
import { todayJakarta } from "@/lib/events";
import { closedReason, fetchKlubRegistered, fetchMyRegistrations, type OpenEvent } from "./data";

export const metadata: Metadata = { title: "Daftar event" };

const fmt = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export default async function DaftarEventPage() {
  const session = await requireRole("klub");
  const supabase = await createServerSupabase();
  const today = todayJakarta();
  const [{ data, error }, { rows: mine, error: regErr }, klub] = await Promise.all([
    supabase.from("events").select("*").eq("approval_status", "approved").gte("starts_at", new Date(Date.parse(`${today}T00:00:00Z`) - 60 * 86_400_000).toISOString().slice(0, 10))
      .order("starts_at", { ascending: true }).limit(100),
    fetchMyRegistrations(),
    fetchKlubRegistered(session.klubId!),
  ]);
  const byEvent = new Map<string, { total: number; pending: number; rejected: number }>();
  for (const r of mine) {
    const c = byEvent.get(r.event_id) ?? { total: 0, pending: 0, rejected: 0 };
    if (r.status === "pending") c.pending++; else if (r.status === "rejected") c.rejected++; else c.total++;
    byEvent.set(r.event_id, c);
  }
  const events = ((data ?? []) as OpenEvent[]).filter((e) => e.status === "registration_open" || byEvent.has(e.id));
  const modeLabel = (m: string) => REGISTRATION_MODES.find((x) => x.value === m)?.label ?? m;

  return (
    <>
      <PageHeader title="Daftar event" description={`Daftarkan atlet ${klub.name} ke event yang sedang membuka pendaftaran. Pendaftaran dikonfirmasi oleh panitia event.`} />
      {error || regErr ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error?.message ?? regErr}{regErr && /klub_registrations/.test(regErr) ? " (jalankan migrasi 5900)" : ""}</Notice></div> : null}
      {!klub.registered ? <div className="mb-4"><Notice tone="warning">Klub Anda belum berstatus <b>terdaftar</b> di FONI DKI Jakarta, sehingga belum bisa mengikuti event antar klub. Event terbuka untuk umum tetap bisa diikuti.</Notice></div> : null}
      <Panel>
        {events.length === 0 ? (
          <EmptyState icon={<CalendarDays />} title="Belum ada event yang membuka pendaftaran" description="Event yang membuka pendaftaran akan tampil di sini." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {events.map((e) => {
              const c = byEvent.get(e.id);
              const closed = closedReason(e, session, klub.registered);
              return (
                <li key={e.id} className="flex flex-col gap-3 px-4 py-3.5 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/daftar-event/${e.id}`} className="text-[14px] font-semibold text-slate-900 hover:text-foni-navy hover:underline">{e.title}</Link>
                      <Badge tone="neutral">{modeLabel(e.registration_mode)}</Badge>
                      {e.is_paid ? <Badge tone="warning">Biaya {rupiah(e.fee_amount)}</Badge> : null}
                      {closed ? <Badge tone="neutral">{closed}</Badge> : <Badge tone="success">Pendaftaran dibuka</Badge>}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[12.5px] text-slate-500">
                      <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{e.date ?? e.starts_at ?? "–"}</span>
                      {e.location ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{e.location}</span> : null}
                      {e.registration_deadline ? <span>Batas daftar {fmt(e.registration_deadline)}</span> : null}
                      {c ? <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{c.total} diterima{c.pending ? ` · ${c.pending} menunggu` : ""}{c.rejected ? ` · ${c.rejected} ditolak` : ""}</span> : null}
                    </div>
                  </div>
                  <Link href={`/admin/daftar-event/${e.id}`} className={buttonClass(closed ? "secondary" : "primary", "sm")}>
                    <UserPlus className="h-3.5 w-3.5" /> {closed ? "Lihat pendaftaran" : "Daftarkan atlet"}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}
