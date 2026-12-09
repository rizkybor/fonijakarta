"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Search, X } from "lucide-react";
import DeleteButton from "@/components/admin/DeleteButton";
import { EmptyState, Notice, Panel, buttonClass, checkboxClass, inputClass } from "@/components/admin/ui";

export type RelayParticipant = { id: string; name: string; gender: "L" | "P"; class: string | null; bib: string | null; klub: string | null };
export type RelayTeam = { id: string; name: string; category: string | null; bib: string | null; members: string[] };
type Draft = { teamId: string | null; name: string; category: string; bib: string; members: string[] };

const MIX_CATEGORIES = ["Mix", "Men", "Women", "Mix Junior", "Open"];

export default function RelayTeams({ mode, min, max, canManage, participants, teams, save, remove }: {
  mode: "same" | "mix"; min: number; max: number | null; canManage: boolean;
  participants: RelayParticipant[]; teams: RelayTeam[];
  save: (input: Draft) => Promise<{ error?: string; id?: string }>;
  remove: (teamId: string) => Promise<{ error?: string }>;
}) {
  const byId = useMemo(() => new Map(participants.map((p) => [p.id, p])), [participants]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // Peserta yang sudah masuk tim lain (selain tim yang sedang diubah).
  const taken = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of teams) if (t.id !== draft?.teamId) for (const id of t.members) m.set(id, t.name);
    return m;
  }, [teams, draft?.teamId]);
  const inTeam = new Set(teams.flatMap((t) => t.members));
  const free = participants.filter((p) => !inTeam.has(p.id)).length;

  const open = (t?: RelayTeam) => {
    setError(null); setQ("");
    setDraft(t ? { teamId: t.id, name: t.name, category: t.category ?? "", bib: t.bib ?? "", members: t.members.filter((id) => byId.has(id)) }
      : { teamId: null, name: `Tim ${teams.length + 1}`, category: mode === "mix" ? "Mix" : "", bib: "", members: [] });
  };
  const toggle = (id: string) => setDraft((d) => d && ({ ...d, members: d.members.includes(id) ? d.members.filter((x) => x !== id) : [...d.members, id] }));
  const move = (i: number, dir: -1 | 1) => setDraft((d) => {
    if (!d) return d;
    const m = [...d.members]; const j = i + dir;
    if (j < 0 || j >= m.length) return d;
    [m[i], m[j]] = [m[j], m[i]];
    return { ...d, members: m };
  });

  const chosen = draft ? draft.members.map((id) => byId.get(id)).filter((p): p is RelayParticipant => Boolean(p)) : [];
  const classes = [...new Set(chosen.map((p) => p.class ?? "—"))];
  const lock = mode === "same" && chosen.length ? chosen[0].class : null; // kelas sama: kunci ke kelas anggota pertama
  const problems: string[] = [];
  if (draft) {
    if (chosen.length < min) problems.push(`Minimal ${min} atlet (baru ${chosen.length}).`);
    if (max && chosen.length > max) problems.push(`Maksimal ${max} atlet.`);
    if (mode === "same" && classes.length > 1) problems.push(`Semua anggota harus satu kelas (terpilih: ${classes.join(", ")}).`);
    if (mode === "mix" && !draft.category.trim()) problems.push("Isi kategori tim.");
    if (!draft.name.trim()) problems.push("Isi nama tim.");
  }

  const needle = q.trim().toLowerCase();
  const list = participants.filter((p) => !needle || `${p.name} ${p.klub ?? ""} ${p.class ?? ""} ${p.bib ?? ""}`.toLowerCase().includes(needle));

  const submit = () => {
    if (!draft || problems.length) return;
    setError(null);
    start(async () => {
      const r = await save(draft);
      if (r.error) setError(r.error); else setDraft(null);
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] text-slate-500">{teams.length} tim · {participants.length - free} dari {participants.length} peserta sudah masuk tim</span>
        {canManage && !draft ? <button type="button" onClick={() => open()} className={buttonClass("primary", "sm", "ml-auto")}><Plus className="h-4 w-4" /> Tambah tim</button> : null}
      </div>

      {draft ? (
        <Panel className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[14px] font-semibold text-slate-800">{draft.teamId ? "Ubah tim" : "Tim baru"}</h2>
            <button type="button" onClick={() => setDraft(null)} title="Tutup" aria-label="Tutup" className={buttonClass("ghost", "sm", "px-2")}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-[12.5px] font-medium text-slate-700">Nama tim
              <input className={`${inputClass} mt-1`} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={80} />
            </label>
            <label className="text-[12.5px] font-medium text-slate-700">Kategori
              {mode === "mix" ? (
                <>
                  <input className={`${inputClass} mt-1`} list="relay-cat" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} maxLength={40} placeholder="Mix / Men / Women" />
                  <datalist id="relay-cat">{MIX_CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
                </>
              ) : (
                <input className={`${inputClass} mt-1 bg-slate-50 text-slate-500`} value={lock ?? "Mengikuti kelas anggota"} readOnly />
              )}
            </label>
            <label className="text-[12.5px] font-medium text-slate-700">No. dada tim <span className="font-normal text-slate-400">(opsional)</span>
              <input className={`${inputClass} mt-1`} value={draft.bib} onChange={(e) => setDraft({ ...draft, bib: e.target.value })} maxLength={20} />
            </label>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div>
              <div className="mb-1.5 text-[12.5px] font-medium text-slate-700">Urutan pelari ({chosen.length}{max ? `/${max}` : ""})</div>
              {chosen.length ? (
                <ol className="divide-y divide-slate-100 rounded-md border border-slate-200">
                  {chosen.map((p, i) => (
                    <li key={p.id} className="flex items-center gap-2 px-3 py-1.5 text-[13px]">
                      <span className="w-5 text-right font-semibold text-slate-400">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate"><span className="font-medium text-slate-800">{p.name}</span> <span className="text-slate-400">· {p.class ?? "—"}{p.klub ? ` · ${p.klub}` : ""}</span></span>
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} title="Naik" aria-label="Naik" className={buttonClass("ghost", "sm", "px-1.5")}><ArrowUp className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === chosen.length - 1} title="Turun" aria-label="Turun" className={buttonClass("ghost", "sm", "px-1.5")}><ArrowDown className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => toggle(p.id)} title="Keluarkan" aria-label="Keluarkan" className={buttonClass("danger", "sm", "px-1.5")}><X className="h-3.5 w-3.5" /></button>
                    </li>
                  ))}
                </ol>
              ) : <p className="rounded-md border border-dashed border-slate-200 px-3 py-6 text-center text-[12.5px] text-slate-400">Centang peserta di daftar untuk menambahkannya ke tim.</p>}
            </div>
            <div>
              <div className="relative mb-1.5">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input className={`${inputClass} pl-8`} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, klub, kelas, no. dada" />
              </div>
              <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200">
                {list.map((p) => {
                  const other = taken.get(p.id);
                  const sel = draft.members.includes(p.id);
                  const wrongClass = !sel && lock != null && p.class !== lock;
                  const disabled = Boolean(other) || wrongClass;
                  return (
                    <li key={p.id}>
                      <label className={`flex items-center gap-2 px-3 py-1.5 text-[13px] ${disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer hover:bg-slate-50"}`}>
                        <input type="checkbox" className={checkboxClass} checked={sel} disabled={disabled} onChange={() => toggle(p.id)} />
                        <span className="min-w-0 flex-1 truncate"><span className="font-medium text-slate-800">{p.name}</span> <span className="text-slate-400">· {p.class ?? "—"}{p.klub ? ` · ${p.klub}` : " · Tanpa klub"}</span></span>
                        {other ? <span className="shrink-0 text-[11px] italic text-slate-400">{other}</span> : null}
                      </label>
                    </li>
                  );
                })}
                {list.length ? null : <li className="px-3 py-4 text-center text-[12.5px] text-slate-400">Tidak ada peserta yang cocok.</li>}
              </ul>
            </div>
          </div>

          {problems.length && chosen.length ? <p className="mt-3 text-[12px] italic text-amber-600">{problems.join(" ")}</p> : null}
          {error ? <div className="mt-3"><Notice tone="danger">{error}</Notice></div> : null}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setDraft(null)} className={buttonClass("secondary", "md")}>Batal</button>
            <button type="button" onClick={submit} disabled={pending || problems.length > 0} className={buttonClass("primary", "md")}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Simpan tim
            </button>
          </div>
        </Panel>
      ) : null}

      {teams.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((t) => {
            const ms = t.members.map((id) => byId.get(id));
            const short = ms.length < min;
            const clubs = new Set(ms.map((p) => p?.klub ?? "Tanpa klub"));
            return (
              <Panel key={t.id} className="p-3.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold text-slate-800">{t.name}{t.bib ? <span className="ml-1.5 text-[12px] font-medium text-slate-400">#{t.bib}</span> : null}</div>
                    <div className="text-[12px] text-slate-500">{t.category ?? "—"} · {ms.length} atlet{clubs.size > 1 ? ` · ${clubs.size} klub` : ""}</div>
                    {short ? <div className="text-[11px] italic text-red-600">Anggota kurang dari {min} (ada peserta yang dibatalkan/dihapus)</div> : null}
                  </div>
                  {canManage ? (
                    <div className="flex shrink-0">
                      <button type="button" onClick={() => open(t)} title="Ubah" aria-label="Ubah" className={buttonClass("ghost", "sm", "px-2")}><Pencil className="h-3.5 w-3.5" /></button>
                      <DeleteButton label="Hapus" action={() => remove(t.id)} note={<>Tim <b>{t.name}</b> dihapus; pesertanya tetap terdaftar di event.</>} />
                    </div>
                  ) : null}
                </div>
                <ol className="mt-2 space-y-0.5 text-[12.5px]">
                  {ms.map((p, i) => (
                    <li key={t.members[i]} className="flex gap-2"><span className="w-4 text-right text-slate-400">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate">{p ? <><span className="text-slate-800">{p.name}</span> <span className="text-slate-400">· {p.class ?? "—"}{p.klub ? ` · ${p.klub}` : ""}</span></> : <span className="italic text-slate-400">Peserta tidak aktif</span>}</span>
                    </li>
                  ))}
                </ol>
              </Panel>
            );
          })}
        </div>
      ) : draft ? null : (
        <Panel><EmptyState title="Belum ada tim relay" description={canManage ? "Klik Tambah tim, lalu pilih atlet dari peserta event (boleh lintas klub)." : "Panitia belum menyusun tim."} /></Panel>
      )}
    </div>
  );
}
