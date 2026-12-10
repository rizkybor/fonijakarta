import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, ClipboardCheck, Info, MapPin, Plane, Trophy, Users } from "lucide-react";
import EventThumb from "@/components/admin/EventThumb";
import { Badge, EmptyState, Panel, PanelHeader, buttonClass } from "@/components/admin/ui";
import { DELEGATION_STATUS, type DelegationStatus } from "@/lib/validations/delegasi";
import { fmtDate } from "@/lib/datetime";
import type { ActionItem, ActiveDelegation, ClassIssue, SeasonStandings, UpcomingEvent } from "@/lib/dashboard";

const TONE = {
  danger: { chip: "bg-red-50 text-red-600 ring-red-100", icon: AlertTriangle },
  warning: { chip: "bg-amber-50 text-amber-700 ring-amber-100", icon: AlertTriangle },
  info: { chip: "bg-sky-50 text-sky-700 ring-sky-100", icon: Info },
} as const;

/** "Perlu tindakan": hanya item dengan jumlah > 0; kosong = semua beres. */
export function ActionPanel({ items }: { items: ActionItem[] }) {
  const list = items.filter((i) => i.count > 0);
  return (
    <Panel className="mb-6">
      <PanelHeader title="Perlu tindakan" description={list.length ? `${list.reduce((n, i) => n + i.count, 0)} hal menunggu Anda.` : undefined} />
      {list.length === 0 ? (
        <div className="flex items-center gap-2.5 px-4 py-4 text-[13.5px] text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Semua beres, tidak ada yang menunggu tindakan Anda.</div>
      ) : (
        <ul className="grid grid-cols-1 gap-2.5 p-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((i) => {
            const t = TONE[i.tone];
            return (
              <li key={i.label}>
                <Link href={i.href} className="group flex h-full items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 transition-all hover:border-foni-navy/25 hover:shadow-sm">
                  <span className={`font-display flex h-10 min-w-10 shrink-0 items-center justify-center rounded-lg px-2 text-[17px] tabular-nums ring-1 ring-inset ${t.chip}`}>{i.count}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium leading-snug text-slate-800">{i.label}</span>
                    {i.hint ? <span className="block truncate text-[12px] text-slate-400">{i.hint}</span> : null}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-foni-orange" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/** Event terdekat dengan poster, jumlah peserta/hadir, dan tombol Peserta / Registrasi ulang. */
export function UpcomingEventsPanel({ events, scopeNote, moreHref = "/admin/events?time=upcoming" }: { events: UpcomingEvent[]; scopeNote?: string; moreHref?: string }) {
  return (
    <Panel>
      <PanelHeader title="Event terdekat" description={scopeNote} actions={<Link href={moreHref} className={buttonClass("secondary", "sm")}>Semua event</Link>} />
      {events.length === 0 ? (
        <EmptyState icon={<CalendarDays />} title="Belum ada event terdekat" description="Event yang sudah disetujui dan akan datang tampil di sini." />
      ) : (
        <ul className="divide-y divide-slate-100">
          {events.map((e) => (
            <li key={e.id} className={`flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center ${e.isToday ? "bg-emerald-50/60" : ""}`}>
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <EventThumb src={e.image} alt={`Poster ${e.title}`} width={40} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-[13.5px] font-semibold text-slate-900">{e.title}</span>
                    {e.isToday ? <Badge tone="success">Hari ini</Badge> : null}
                    {e.status === "registration_open" ? <Badge tone="info">Pendaftaran dibuka</Badge> : null}
                  </div>
                  <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] text-slate-500">
                    <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{e.date ?? (e.startsAt ? fmtDate(e.startsAt) : "–")}</span>
                    {e.location ? <span className="inline-flex min-w-0 max-w-[22rem] items-center gap-1"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{e.location}</span></span> : null}
                    {e.canManage ? <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{e.total} peserta{e.isToday ? ` · ${e.hadir} hadir` : ""}</span> : null}
                    {e.canManage && e.pending ? <span className="font-medium text-amber-600">{e.pending} menunggu konfirmasi</span> : null}
                  </div>
                </div>
              </div>
              {e.canManage || e.canCheckin ? (
                <div className="flex shrink-0 gap-1.5 sm:justify-end">
                  {e.canManage ? <Link href={`/admin/peserta/${e.id}`} className={buttonClass("secondary", "sm")}><Users className="h-3.5 w-3.5" /> Peserta</Link> : null}
                  {e.canCheckin ? <Link href={`/admin/peserta/${e.id}/registrasi-ulang`} className={buttonClass(e.isToday ? "primary" : "secondary", "sm")}><ClipboardCheck className="h-3.5 w-3.5" /> Registrasi ulang</Link> : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Atlet yang kelasnya tidak sesuai usia / segera naik kelas (maks. 6 nama). */
export function ClassIssuesPanel({ issues, showRegion }: { issues: ClassIssue[]; showRegion: boolean }) {
  if (!issues.length) return null;
  const invalid = issues.filter((i) => i.status === "invalid").length;
  return (
    <Panel>
      <PanelHeader title="Kelas atlet perlu dicek" description={`${invalid ? `${invalid} tidak sesuai usia` : ""}${invalid && issues.length - invalid ? " · " : ""}${issues.length - invalid ? `${issues.length - invalid} segera naik kelas` : ""}`} />
      <ul className="divide-y divide-slate-100">
        {issues.slice(0, 6).map((i) => (
          <li key={i.id}>
            <Link href={`/admin/atlet/${i.id}`} className="flex items-start gap-2.5 px-4 py-2 hover:bg-foni-navy/[0.03]">
              <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${i.status === "invalid" ? "bg-red-500" : "bg-amber-400"}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-slate-800">{i.name} <span className="font-normal text-slate-400">· {i.class}</span></span>
                <span className="block truncate text-[11.5px] text-slate-400">{i.klub}{showRegion ? ` · ${i.region}` : ""} · <span className={i.status === "invalid" ? "text-red-600" : "text-amber-600"}>{i.message}</span></span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {issues.length > 6 ? <p className="border-t border-slate-100 px-4 py-2 text-[12px] text-slate-400">dan {issues.length - 6} atlet lainnya. Lihat kolom Usia di menu <Link href="/admin/atlet" className="font-medium text-foni-navy hover:underline">Atlet</Link>.</p> : null}
    </Panel>
  );
}

/** Delegasi berjalan (Draf/Final). */
export function DelegationsPanel({ items, scopeNote }: { items: ActiveDelegation[]; scopeNote?: string }) {
  if (!items.length) return null;
  return (
    <Panel>
      <PanelHeader title="Delegasi berjalan" description={scopeNote} actions={<Link href="/admin/delegasi" className={buttonClass("secondary", "sm")}>Semua</Link>} />
      <ul className="divide-y divide-slate-100">
        {items.map((d) => (
          <li key={d.id}>
            <Link href={`/admin/delegasi/${d.id}`} className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-foni-navy/[0.03]">
              <Plane className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-slate-800">{d.name}</span>
                <span className="block text-[11.5px] text-slate-400">{d.startsAt ? fmtDate(d.startsAt) : "Tanggal belum diisi"} · {d.athletes} atlet</span>
              </span>
              <Badge tone={DELEGATION_STATUS[d.status as DelegationStatus]?.tone ?? "neutral"}>{DELEGATION_STATUS[d.status as DelegationStatus]?.label ?? d.status}</Badge>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Atlet aktif per wilayah: satu seri, batang mendatar dengan label langsung (tanpa legenda). */
export function RegionBarsPanel({ rows }: { rows: { region: string; count: number }[] }) {
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => r.count), 1);
  const total = rows.reduce((n, r) => n + r.count, 0);
  return (
    <Panel>
      <PanelHeader title="Atlet aktif per wilayah" description={`${total} atlet aktif`} />
      <div className="sr-only"><table><tbody>{rows.map((r) => <tr key={r.region}><th scope="row">{r.region}</th><td>{r.count} atlet</td></tr>)}</tbody></table></div>
      <ul className="space-y-2 px-4 py-3" aria-hidden="true">
        {rows.map((r) => (
          <li key={r.region} className="group grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-2 text-[12.5px]" title={`${r.region}: ${r.count} atlet (${Math.round((r.count / total) * 100)}%)`}>
            <Link href={`/admin/atlet?region=${encodeURIComponent(r.region)}`} className="truncate text-slate-600 group-hover:text-foni-navy">{r.region}</Link>
            <span className="h-2.5 rounded-full bg-slate-100">
              <span className="block h-full rounded-full bg-foni-navy transition-colors group-hover:bg-foni-stardust" style={{ width: `${Math.max(2, (r.count / max) * 100)}%` }} />
            </span>
            <span className="text-right tabular-nums text-slate-700">{r.count}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Medali peringkat 1–3, angka biasa untuk sisanya. */
function RankDot({ n }: { n: number }) {
  const tone = n === 1 ? "bg-amber-400 text-amber-950" : n === 2 ? "bg-slate-300 text-slate-800" : n === 3 ? "bg-orange-300 text-orange-950" : "bg-slate-100 text-slate-500";
  return <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11.5px] font-bold tabular-nums ${tone}`}>{n}</span>;
}
const tallyText = (t: { wins: number; podiums: number }) => [t.wins ? `${t.wins}× juara 1` : null, t.podiums ? `${t.podiums} podium` : null].filter(Boolean).join(" · ");

/** Klub & atlet terbaik satu musim; pilihan musim lewat ?musim=YYYY. */
export function SeasonPanel({ data, years, scope }: { data: SeasonStandings | null; years: number[]; scope: string | null }) {
  if (data === null) {
    return (
      <Panel>
        <PanelHeader title="Terbaik musim ini" />
        <div className="p-4 text-[12.5px] text-slate-500">Klasemen musim belum aktif. Jalankan migrasi 20261211007600_season_standings.sql.</div>
      </Panel>
    );
  }
  const empty = !data.athletes.length && !data.clubs.length;
  return (
    <Panel>
      <PanelHeader
        title={`Terbaik musim ${data.year}`}
        description={`Dari event FONI DKI ${data.year} yang memakai sistem poin dan hasilnya sudah diterbitkan${scope ? ` · wilayah ${scope}` : ""}.`}
        actions={years.length > 1 ? (
          <div className="flex flex-wrap gap-1">
            {years.map((y) => (
              <Link key={y} href={`/admin?musim=${y}`} scroll={false} aria-current={y === data.year ? "page" : undefined}
                className={`rounded-md px-2 py-1 text-[12px] font-semibold tabular-nums ${y === data.year ? "bg-foni-navy text-white" : "text-slate-500 hover:bg-slate-100 hover:text-foni-navy"}`}>{y}</Link>
            ))}
          </div>
        ) : undefined}
      />
      {empty ? (
        <EmptyState icon={<Trophy />} title={`Belum ada poin musim ${data.year}`} description="Klasemen muncul setelah hasil event yang memakai sistem poin diterbitkan. Event tanpa sistem poin tidak dihitung." />
      ) : (
        <div className="grid grid-cols-1 divide-y divide-slate-100 md:grid-cols-2 md:divide-x md:divide-y-0">
          <section className="px-4 py-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{data.clubs.length} klub terbaik</h3>
            <ol className="mt-2 space-y-2.5">
              {data.clubs.map((k, i) => (
                <li key={k.id} className="flex items-center gap-2.5">
                  <RankDot n={i + 1} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/klub/${k.id}`} className="block truncate text-[13.5px] font-medium text-slate-900 hover:text-foni-navy hover:underline">{k.name}</Link>
                    <div className="truncate text-[11.5px] text-slate-400">{[scope ? null : k.region, `${k.athletes} atlet`, tallyText(k)].filter(Boolean).join(" · ")}</div>
                  </div>
                  <div className="text-right"><div className="font-display text-[16px] leading-none tabular-nums text-foni-navy">{k.points}</div><div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">poin</div></div>
                </li>
              ))}
            </ol>
          </section>
          <section className="px-4 py-3">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{data.athletes.length} atlet terbaik</h3>
            <ol className="mt-2 space-y-2.5">
              {data.athletes.map((a, i) => (
                <li key={a.id} className="flex items-center gap-2.5">
                  <RankDot n={i + 1} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/atlet/${a.id}`} className="block truncate text-[13.5px] font-medium text-slate-900 hover:text-foni-navy hover:underline">{a.name}</Link>
                    <div className="truncate text-[11.5px] text-slate-400">{[a.klub, tallyText(a)].filter(Boolean).join(" · ")}</div>
                  </div>
                  <div className="text-right"><div className="font-display text-[16px] leading-none tabular-nums text-foni-navy">{a.points}</div><div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">poin</div></div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </Panel>
  );
}
