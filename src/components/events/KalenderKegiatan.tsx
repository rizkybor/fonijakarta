"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Trophy, Footprints, GraduationCap, Users, ClipboardCheck, CalendarOff, Flag, MapPin, Clock, ArrowUpRight, type LucideIcon } from "lucide-react";
import { KALENDER_KINDS, kalenderKind, type CalItem, type KalenderKind } from "@/lib/kalender";

const ICONS: Record<KalenderKind, LucideIcon> = {
  kompetisi: Trophy, latihan: Footprints, workshop: GraduationCap, rapat: Users, pendaftaran: ClipboardCheck, libur: CalendarOff, lainnya: Flag,
};
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const DAYS_LONG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const iso = (d: Date) => d.toISOString().slice(0, 10);
const parse = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

/** 42 sel (6 minggu), minggu dimulai Senin. */
function monthCells(year: number, month: number) {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const start = addDays(first, -offset);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export default function KalenderKegiatan({ items, today, title, description, kinds }: { items: CalItem[]; today: string; title: string; description: string; kinds: KalenderKind[] }) {
  const t = parse(today);
  const [ym, setYm] = useState({ y: t.getUTCFullYear(), m: t.getUTCMonth() });
  const [selected, setSelected] = useState<string>(today);

  const byDay = useMemo(() => {
    const map = new Map<string, CalItem[]>();
    for (const it of items) {
      let d = parse(it.start); const end = parse(it.end);
      for (let guard = 0; d <= end && guard < 62; guard++, d = addDays(d, 1)) {
        const k = iso(d); (map.get(k) ?? map.set(k, []).get(k)!).push(it);
      }
    }
    for (const list of map.values()) list.sort((a, b) => Number(a.start !== a.end || !a.time) === Number(b.start !== b.end || !b.time) ? (a.time ?? "").localeCompare(b.time ?? "") : (a.start !== a.end || !a.time ? -1 : 1));
    return map;
  }, [items]);

  const cells = monthCells(ym.y, ym.m);
  const shift = (n: number) => setYm(({ y, m }) => { const d = new Date(Date.UTC(y, m + n, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });
  const goToday = () => { setYm({ y: t.getUTCFullYear(), m: t.getUTCMonth() }); setSelected(today); };
  const sel = byDay.get(selected) ?? [];
  const selDate = parse(selected);
  const usedKinds = KALENDER_KINDS.filter((k) => kinds.includes(k.value));
  const monthCount = items.filter((i) => i.end >= iso(new Date(Date.UTC(ym.y, ym.m, 1))) && i.start <= iso(new Date(Date.UTC(ym.y, ym.m + 1, 0)))).length;

  return (
    <section aria-label={title} className="mb-12 md:mb-20">
      <div className="mb-4 md:mb-6">
        <h2 className="text-xl font-black tracking-tight text-slate-900 md:text-3xl">{title}</h2>
        {description ? <p className="mt-1 text-sm text-slate-500 md:text-base">{description}</p> : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Kepala: bulan & navigasi */}
        <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4 md:px-6 md:pt-5">
          <p className="text-[22px] leading-none tracking-tight text-slate-900 md:text-[32px]">
            <span className="font-bold">{MONTHS[ym.m]}</span> <span className="font-light text-slate-500">{ym.y}</span>
          </p>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => shift(-1)} className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50" aria-label="Bulan sebelumnya"><ChevronLeft className="h-4 w-4" /></button>
            <button type="button" onClick={goToday} className="h-8 rounded-md border border-slate-200 px-3 text-[13px] font-medium text-slate-700 hover:bg-slate-50">Hari ini</button>
            <button type="button" onClick={() => shift(1)} className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50" aria-label="Bulan berikutnya"><ChevronRight className="h-4 w-4" /></button>
          </div>
        </div>
        <p className="px-4 pb-3 text-[12px] text-slate-400 md:px-6">{monthCount ? `${monthCount} agenda bulan ini` : "Belum ada agenda bulan ini"}</p>

        {/* Nama hari */}
        <div className="grid grid-cols-7 border-b border-slate-200">
          {DAYS.map((d, i) => <div key={d} className={`px-1 pb-1.5 text-center text-[11px] font-medium md:px-2 md:text-right md:text-[13px] ${i >= 5 ? "text-slate-400" : "text-slate-600"}`}>{d}</div>)}
        </div>

        {/* Grid tanggal */}
        <div className="grid grid-cols-7">
          {cells.map((d, i) => {
            const key = iso(d);
            const inMonth = d.getUTCMonth() === ym.m;
            const weekend = i % 7 >= 5;
            const isToday = key === today;
            const isSel = key === selected;
            const list = byDay.get(key) ?? [];
            const day = d.getUTCDate();
            return (
              <button
                type="button"
                key={key}
                onClick={() => setSelected(key)}
                aria-label={`${day} ${MONTHS[d.getUTCMonth()]}${list.length ? `, ${list.length} agenda` : ""}`}
                aria-pressed={isSel}
                className={`relative flex min-h-[52px] flex-col border-b border-r border-slate-200/80 p-1 text-left align-top transition-colors md:min-h-[118px] md:p-1.5 ${i % 7 === 6 ? "border-r-0" : ""} ${weekend ? "bg-slate-50/80" : "bg-white"} ${isSel ? "md:bg-foni-navy/[0.04]" : ""} hover:bg-slate-100/60`}
              >
                <span className="flex justify-center md:justify-end">
                  <span className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-[13px] tabular-nums md:text-[15px] ${
                    isToday ? "bg-foni-orange font-bold text-foni-navy" : isSel ? "bg-foni-navy font-semibold text-white md:bg-transparent md:text-slate-900" : inMonth ? (weekend ? "text-slate-500" : "text-slate-900") : "text-slate-300"
                  }`}>
                    {day === 1 && !isToday ? <span className="hidden md:inline">{`1 ${MONTHS_SHORT[d.getUTCMonth()]}`}</span> : null}
                    <span className={day === 1 && !isToday ? "md:hidden" : ""}>{day}</span>
                  </span>
                </span>

                {/* Ponsel: titik warna */}
                {list.length ? (
                  <span className="mt-0.5 flex justify-center gap-0.5 md:hidden">
                    {list.slice(0, 3).map((it, j) => <span key={j} className={`h-1.5 w-1.5 rounded-full ${kalenderKind(it.kind).dot} ${inMonth ? "" : "opacity-40"}`} />)}
                  </span>
                ) : null}

                {/* Desktop: label agenda */}
                <span className="mt-1 hidden min-w-0 flex-col gap-[3px] md:flex">
                  {list.slice(0, 3).map((it) => {
                    const k = kalenderKind(it.kind); const Icon = ICONS[it.kind];
                    const allDay = it.start !== it.end || !it.time;
                    return allDay ? (
                      <span key={it.id + key} className={`flex min-w-0 items-center gap-1 rounded-[5px] px-1.5 py-[1px] text-[12px] font-medium ${k.pill} ${inMonth ? "" : "opacity-50"}`} title={it.title}>
                        <Icon className="h-3 w-3 shrink-0" /><span className="truncate">{it.title}</span>
                      </span>
                    ) : (
                      <span key={it.id + key} className={`flex min-w-0 items-center gap-1.5 px-0.5 text-[12px] text-slate-700 ${inMonth ? "" : "opacity-50"}`} title={it.title}>
                        <span className={`h-3.5 w-[3px] shrink-0 rounded-full ${k.bar}`} />
                        <span className="truncate font-medium">{it.title}</span>
                        <span className="ml-auto shrink-0 text-[10.5px] text-slate-400">{it.time?.slice(0, 5)}</span>
                      </span>
                    );
                  })}
                  {list.length > 3 ? <span className="px-1 text-[11px] font-medium text-slate-400">+{list.length - 3} lagi</span> : null}
                </span>
              </button>
            );
          })}
        </div>

        {/* Agenda tanggal terpilih */}
        <div className="border-t border-slate-200 bg-slate-50/60 px-4 py-4 md:px-6">
          <p className="text-[13px] font-semibold text-slate-900">{DAYS_LONG[selDate.getUTCDay()]}, {selDate.getUTCDate()} {MONTHS[selDate.getUTCMonth()]} {selDate.getUTCFullYear()}</p>
          {sel.length === 0 ? <p className="mt-1 text-[13px] text-slate-500">Tidak ada agenda pada tanggal ini.</p> : (
            <ul className="mt-2 divide-y divide-slate-200/70">
              {sel.map((it) => {
                const k = kalenderKind(it.kind); const Icon = ICONS[it.kind];
                const range = it.start === it.end ? null : `${parse(it.start).getUTCDate()} ${MONTHS_SHORT[parse(it.start).getUTCMonth()]} – ${parse(it.end).getUTCDate()} ${MONTHS_SHORT[parse(it.end).getUTCMonth()]}`;
                const body = (
                  <>
                    <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${k.pill}`}><Icon className="h-3.5 w-3.5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold text-slate-900">{it.title}</span>
                      <span className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[12.5px] text-slate-500">
                        <span>{k.label}</span>
                        {it.time || range ? <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{range ?? it.time}</span> : null}
                        {it.location ? <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{it.location}</span> : null}
                      </span>
                    </span>
                    {it.href ? <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" /> : null}
                  </>
                );
                return (
                  <li key={it.id}>
                    {it.href ? (
                      /^https?:/.test(it.href)
                        ? <a href={it.href} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 py-2.5 hover:opacity-80">{body}</a>
                        : <Link href={it.href} className="flex items-start gap-3 py-2.5 hover:opacity-80">{body}</Link>
                    ) : <div className="flex items-start gap-3 py-2.5">{body}</div>}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Keterangan warna */}
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-slate-200 px-4 py-3 md:px-6">
          {usedKinds.map((k) => <span key={k.value} className="inline-flex items-center gap-1.5 text-[12px] text-slate-500"><span className={`h-2 w-2 rounded-full ${k.dot}`} />{k.label}</span>)}
        </div>
      </div>
    </section>
  );
}
