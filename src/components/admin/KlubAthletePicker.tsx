"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown, ChevronRight, Loader2, Search, UserPlus, Users } from "lucide-react";
import { Badge, Notice, buttonClass, checkboxClass, inputClass, selectClass } from "@/components/admin/ui";
import type { PickerAthlete, PickerKlub } from "@/app/(admin)/admin/(dashboard)/peserta/data";
import type { BulkAddResult } from "@/app/(admin)/admin/(dashboard)/peserta/actions";

type ClassMode = "auto" | "athlete";

/** Alasan atlet tidak bisa dipilih (null = bisa). */
const athleteBlock = (a: PickerAthlete): string | null =>
  a.registered ? "Sudah terdaftar" : a.inactive ? "Tidak aktif" : !a.gender ? "Jenis kelamin kosong" : null;

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/**
 * Pilih peserta dari daftar klub & atlet SISDAT: centang klub (semua atlet aktifnya) atau atlet satu per satu,
 * kelas dihitung otomatis. Server memeriksa ulang semua aturan (cakupan, jenis pendaftaran, duplikat).
 */
export default function KlubAthletePicker({ klubs, add, backHref }: {
  klubs: PickerKlub[];
  add: (athleteIds: string[], classMode: ClassMode) => Promise<BulkAddResult>;
  backHref: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("");
  const [classMode, setClassMode] = useState<ClassMode>("auto");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [res, setRes] = useState<BulkAddResult | null>(null);
  const [pending, start] = useTransition();

  const regions = useMemo(() => [...new Set(klubs.map((k) => k.region))], [klubs]);
  const visible = useMemo(() => {
    const t = norm(q.trim());
    return klubs
      .filter((k) => !region || k.region === region)
      .map((k) => {
        if (!t || norm(k.name).includes(t)) return { klub: k, athletes: k.athletes };
        return { klub: k, athletes: k.athletes.filter((a) => norm(a.name).includes(t) || norm(a.member_no ?? "").includes(t)) };
      })
      .filter((v) => !t || v.athletes.length || norm(v.klub.name).includes(t));
  }, [klubs, q, region]);

  const pickable = (k: PickerKlub, list: PickerAthlete[]) => (k.blocked ? [] : list.filter((a) => !athleteBlock(a)));
  const allPickable = visible.flatMap((v) => pickable(v.klub, v.athletes));
  const classOf = (a: PickerAthlete) => (classMode === "athlete" ? a.athlete_class ?? a.auto_class : a.auto_class ?? a.athlete_class);

  const toggle = (ids: string[], on: boolean) => setSelected((prev) => {
    const next = new Set(prev);
    for (const id of ids) { if (on) next.add(id); else next.delete(id); }
    return next;
  });
  const toggleOpen = (id: string) => setOpen((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const submit = () => start(async () => {
    const r = await add([...selected], classMode);
    setRes(r);
    if (!r.error) { setSelected(new Set()); router.refresh(); }
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  const noClass = [...selected].filter((id) => { const a = klubs.flatMap((k) => k.athletes).find((x) => x.id === id); return a && !classOf(a); }).length;

  return (
    <div className="space-y-4">
      {res ? (
        <div className="space-y-2">
          {res.error ? <Notice tone="danger">{res.error}</Notice> : null}
          {res.added ? (
            <Notice tone="success">
              {res.added} peserta ditambahkan. <Link href={backHref} className="font-semibold underline">Lihat daftar peserta</Link>
            </Notice>
          ) : null}
          {res.skipped?.length ? (
            <details className="rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-2.5 text-[13px] text-amber-900">
              <summary className="cursor-pointer font-medium">{res.skipped.length} atlet dilewati</summary>
              <ul className="mt-2 space-y-0.5">
                {res.skipped.map((s, i) => <li key={i}><b>{s.name}</b>: {s.reason}</li>)}
              </ul>
            </details>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari klub, nama atlet, atau nomor FIDI…" className={`${inputClass} pl-9`} aria-label="Cari" />
        </div>
        {regions.length > 1 ? (
          <select value={region} onChange={(e) => setRegion(e.target.value)} className={`${selectClass} w-auto`} aria-label="Wilayah">
            <option value="">Semua wilayah</option>
            {regions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        ) : null}
        <select value={classMode} onChange={(e) => setClassMode(e.target.value as ClassMode)} className={`${selectClass} w-auto`} aria-label="Penentuan kelas">
          <option value="auto">Kelas: otomatis dari tahun lahir</option>
          <option value="athlete">Kelas: dari data atlet</option>
        </select>
        <button type="button" className={buttonClass("secondary", "md")} disabled={!allPickable.length}
          onClick={() => toggle(allPickable.map((a) => a.id), !allPickable.every((a) => selected.has(a.id)))}>
          <Users className="h-4 w-4" /> {allPickable.length && allPickable.every((a) => selected.has(a.id)) ? "Batalkan semua" : `Pilih semua yang memenuhi syarat (${allPickable.length})`}
        </button>
      </div>

      {!visible.length ? <p className="rounded-lg border border-slate-200 bg-white px-4 py-8 text-center text-[13px] text-slate-500">Tidak ada klub atau atlet yang cocok.</p> : null}

      <div className="space-y-2">
        {visible.map(({ klub: k, athletes }) => {
          const ok = pickable(k, athletes);
          const picked = ok.filter((a) => selected.has(a.id)).length;
          const all = ok.length > 0 && picked === ok.length;
          const isOpen = open.has(k.id) || Boolean(q.trim());
          const registered = k.athletes.filter((a) => a.registered).length;
          return (
            <div key={k.id} className={`rounded-lg border bg-white ${k.blocked ? "border-slate-200 opacity-70" : picked ? "border-foni-navy/30" : "border-slate-200"}`}>
              <div className="flex items-center gap-3 px-3 py-2.5">
                <input type="checkbox" className={checkboxClass} checked={all} disabled={!ok.length}
                  ref={(el) => { if (el) el.indeterminate = picked > 0 && !all; }}
                  onChange={(e) => toggle(ok.map((a) => a.id), e.target.checked)} aria-label={`Pilih semua atlet ${k.name}`} />
                <button type="button" onClick={() => toggleOpen(k.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  {isOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />}
                  <span className="truncate text-[13.5px] font-semibold text-slate-800">{k.name}</span>
                  <span className="shrink-0 text-[12px] text-slate-400">{k.region}</span>
                </button>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5 text-[12px]">
                  {!k.registered ? <Badge tone="warning">Belum terdaftar</Badge> : null}
                  {registered ? <Badge tone="info">{registered} sudah ikut</Badge> : null}
                  <span className="text-slate-500">{picked ? <b className="text-foni-navy">{picked} dipilih · </b> : null}{k.athletes.length} atlet</span>
                </div>
              </div>
              {k.blocked ? <p className="border-t border-slate-100 px-3 py-2 text-[12px] text-amber-700">{k.blocked}</p> : null}
              {isOpen && !k.blocked ? (
                <div className="border-t border-slate-100">
                  {!athletes.length ? <p className="px-10 py-3 text-[12.5px] text-slate-400">Belum ada atlet.</p> : (
                    <ul className="divide-y divide-slate-50">
                      {athletes.map((a) => {
                        const block = athleteBlock(a);
                        const cls = classOf(a);
                        return (
                          <li key={a.id}>
                            <label className={`flex items-center gap-3 px-3 py-1.5 pl-10 text-[13px] ${block ? "cursor-not-allowed text-slate-400" : "cursor-pointer hover:bg-foni-navy/[0.03]"}`}>
                              <input type="checkbox" className={checkboxClass} disabled={Boolean(block)} checked={selected.has(a.id)} onChange={(e) => toggle([a.id], e.target.checked)} />
                              <span className="min-w-0 flex-1 truncate">
                                <span className={block ? "" : "font-medium text-slate-800"}>{a.name}</span>
                                {a.member_no ? <span className="ml-2 text-[11.5px] text-slate-400">{a.member_no}</span> : null}
                              </span>
                              <span className="w-8 text-center text-[12px] text-slate-500">{a.gender ?? "–"}</span>
                              <span className="w-12 text-center text-[12px] text-slate-500">{a.birth_year ?? "–"}</span>
                              <span className="w-24 text-right text-[12px]">
                                {block ? <span className="text-slate-400">{block}</span> : cls ? <b className="text-foni-navy">{cls}</b> : <span className="text-amber-600">Kelas ?</span>}
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="sticky bottom-3 z-20 rounded-xl border border-slate-200 bg-white/95 shadow-lg shadow-foni-navy/10 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <p className="text-[13px] text-slate-600">
            <b className="text-foni-navy">{selected.size}</b> atlet dipilih
            {noClass ? <span className="ml-2 text-amber-700">· {noClass} belum bisa ditentukan kelasnya (isi tahun lahir atlet, atau ubah kelas setelah ditambahkan)</span> : null}
          </p>
          <div className="flex gap-2">
            <Link href={backHref} className={buttonClass("secondary", "md")}>Kembali</Link>
            <button type="button" onClick={submit} disabled={!selected.size || pending} className={buttonClass("primary", "md")}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : res?.added && !selected.size ? <CheckCircle2 className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
              Tambahkan {selected.size || ""} peserta
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
