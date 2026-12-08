"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, Loader2, RefreshCw, UserPlus } from "lucide-react";
import { Badge, Notice, buttonClass, checkboxClass, selectClass } from "@/components/admin/ui";
import type { SyncAdd, SyncPlan } from "@/app/(admin)/admin/(dashboard)/peserta/data";
import type { SyncResult } from "@/app/(admin)/admin/(dashboard)/peserta/actions";

type ClassMode = "auto" | "athlete";

/**
 * Pratinjau & penerapan sinkronisasi peserta event dengan data klub & atlet terbaru.
 * Bawaan: atlet baru dari klub yang sudah ikut + semua pembaruan data dicentang; klub yang belum ikut tidak.
 */
export default function ParticipantSync({ plan, apply, backHref }: {
  plan: SyncPlan;
  apply: (addIds: string[], updateIds: string[], classMode: ClassMode) => Promise<SyncResult>;
  backHref: string;
}) {
  const router = useRouter();
  const [classMode, setClassMode] = useState<ClassMode>("auto");
  const [adds, setAdds] = useState<Set<string>>(() => new Set(plan.addJoined.map((a) => a.id)));
  const [ups, setUps] = useState<Set<string>>(() => new Set(plan.updates.map((u) => u.id)));
  const [res, setRes] = useState<SyncResult | null>(null);
  const [pending, start] = useTransition();

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void, ids: string[], on: boolean) => {
    const next = new Set(set);
    for (const id of ids) { if (on) next.add(id); else next.delete(id); }
    setter(next);
  };
  const classOf = (a: SyncAdd) => (classMode === "athlete" ? a.athlete_class ?? a.auto_class : a.auto_class ?? a.athlete_class);
  const total = adds.size + ups.size;
  const nothing = !plan.addJoined.length && !plan.addNew.length && !plan.updates.length;

  const submit = () => start(async () => {
    const r = await apply([...adds], [...ups], classMode);
    setRes(r);
    if (!r.error) { setAdds(new Set()); setUps(new Set()); router.refresh(); }
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  const addGroup = (title: string, hint: string, rows: SyncAdd[]) => rows.length ? (
    <Section title={title} hint={hint} count={rows.length} checked={rows.filter((a) => adds.has(a.id)).length}
      onAll={(on) => toggle(adds, setAdds, rows.map((a) => a.id), on)}>
      {rows.map((a) => {
        const cls = classOf(a);
        return (
          <Row key={a.id} checked={adds.has(a.id)} onChange={(on) => toggle(adds, setAdds, [a.id], on)}>
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium text-slate-800">{a.name}</span>
              <span className="ml-2 text-[12px] text-slate-400">{a.klub_name}{a.member_no ? ` · ${a.member_no}` : ""}</span>
            </span>
            <span className="w-8 text-center text-[12px] text-slate-500">{a.gender}</span>
            <span className="w-12 text-center text-[12px] text-slate-500">{a.birth_year ?? "–"}</span>
            <span className="w-16 text-right text-[12px]">{cls ? <b className="text-foni-navy">{cls}</b> : <span className="text-amber-600">Kelas ?</span>}</span>
          </Row>
        );
      })}
    </Section>
  ) : null;

  return (
    <div className="space-y-4">
      {res ? (
        <div className="space-y-2">
          {res.error ? <Notice tone="danger">{res.error}</Notice> : null}
          {res.added || res.updated ? (
            <Notice tone="success">
              {[res.added ? `${res.added} peserta ditambahkan` : "", res.updated ? `${res.updated} peserta diperbarui` : ""].filter(Boolean).join(", ")}.{" "}
              <Link href={backHref} className="font-semibold underline">Lihat daftar peserta</Link>
            </Notice>
          ) : null}
          {res.skipped?.length ? (
            <details className="rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-2.5 text-[13px] text-amber-900">
              <summary className="cursor-pointer font-medium">{res.skipped.length} dilewati</summary>
              <ul className="mt-2 space-y-0.5">{res.skipped.map((s, i) => <li key={i}><b>{s.name}</b>: {s.reason}</li>)}</ul>
            </details>
          ) : null}
        </div>
      ) : null}

      {nothing && !plan.review.length ? (
        <Notice tone="success">Data peserta sudah sesuai dengan data klub & atlet terbaru. Tidak ada yang perlu disinkronkan.</Notice>
      ) : null}

      {plan.addJoined.length || plan.addNew.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] text-slate-600">Kelas peserta baru:</span>
          <select value={classMode} onChange={(e) => setClassMode(e.target.value as ClassMode)} className={`${selectClass} w-auto`} aria-label="Penentuan kelas">
            <option value="auto">Otomatis dari tahun lahir</option>
            <option value="athlete">Dari data atlet</option>
          </select>
        </div>
      ) : null}

      {addGroup("Atlet baru dari klub yang sudah ikut", "Atlet aktif yang belum terdaftar di event ini, dari klub yang sudah punya peserta.", plan.addJoined)}
      {addGroup("Atlet dari klub yang belum ikut", "Klub dalam cakupan Anda yang belum punya peserta di event ini. Tidak dicentang otomatis.", plan.addNew)}

      {plan.updates.length ? (
        <Section title="Perbarui data peserta" hint="Data atlet berubah sejak didaftarkan. Kelas hanya ikut diperbarui bila sebelumnya tidak diubah manual."
          count={plan.updates.length} checked={plan.updates.filter((u) => ups.has(u.id)).length}
          onAll={(on) => toggle(ups, setUps, plan.updates.map((u) => u.id), on)}>
          {plan.updates.map((u) => (
            <Row key={u.id} checked={ups.has(u.id)} onChange={(on) => toggle(ups, setUps, [u.id], on)}>
              <span className="min-w-0 flex-1">
                <span className="font-medium text-slate-800">{u.name}</span>
                {u.klub_name ? <span className="ml-2 text-[12px] text-slate-400">{u.klub_name}</span> : null}
                <span className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-[12px] text-slate-500">
                  {u.changes.map((c) => (
                    <span key={c.field} className="inline-flex items-center gap-1">
                      {c.label}: <s className="text-slate-400">{c.from ?? "–"}</s> <ArrowRight className="h-3 w-3" /> <b className="text-foni-navy">{c.to ?? "–"}</b>
                    </span>
                  ))}
                  {u.locked ? <span className="text-amber-700">{u.locked}</span> : null}
                </span>
              </span>
            </Row>
          ))}
        </Section>
      ) : null}

      {plan.review.length ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50/50">
          <div className="flex items-center gap-2 px-4 py-2.5 text-[13.5px] font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4" /> Perlu ditinjau manual <Badge tone="warning">{plan.review.length}</Badge>
          </div>
          <p className="px-4 pb-2 text-[12.5px] text-amber-800">Tidak diubah otomatis. Buka peserta untuk mengubah, membatalkan, atau menghapusnya.</p>
          <ul className="divide-y divide-amber-100 border-t border-amber-100">
            {plan.review.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 px-4 py-1.5 text-[13px]">
                <Link href={`${backHref}/${r.id}`} className="font-medium text-slate-800 hover:text-foni-navy hover:underline">{r.name}</Link>
                {r.klub_name ? <span className="text-[12px] text-slate-400">{r.klub_name}</span> : null}
                <span className="text-[12px] text-amber-800">{r.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {!nothing ? (
        <div className="sticky bottom-3 z-20 rounded-xl border border-slate-200 bg-white/95 shadow-lg shadow-foni-navy/10 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <p className="text-[13px] text-slate-600">
              <b className="text-foni-navy">{adds.size}</b> ditambahkan · <b className="text-foni-navy">{ups.size}</b> diperbarui
            </p>
            <div className="flex gap-2">
              <Link href={backHref} className={buttonClass("secondary", "md")}>Kembali</Link>
              <button type="button" onClick={submit} disabled={!total || pending} className={buttonClass("primary", "md")}>
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : adds.size ? <UserPlus className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
                Terapkan {total || ""} perubahan
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Section({ title, hint, count, checked, onAll, children }: {
  title: string; hint: string; count: number; checked: number; onAll: (on: boolean) => void; children: ReactNode;
}) {
  const all = checked === count;
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5">
        <input type="checkbox" className={`${checkboxClass} mt-0.5`} checked={all}
          ref={(el) => { if (el) el.indeterminate = checked > 0 && !all; }} onChange={(e) => onAll(e.target.checked)} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[13.5px] font-semibold text-slate-800">{title} <Badge tone="info">{count}</Badge>{checked ? <span className="text-[12px] font-normal text-slate-500">{checked} dipilih</span> : null}</span>
          <span className="block text-[12px] text-slate-500">{hint}</span>
        </span>
      </label>
      <ul className="max-h-[28rem] divide-y divide-slate-50 overflow-y-auto border-t border-slate-100">{children}</ul>
    </div>
  );
}

function Row({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <li>
      <label className="flex cursor-pointer items-center gap-3 px-3 py-1.5 pl-10 text-[13px] hover:bg-foni-navy/[0.03]">
        <input type="checkbox" className={checkboxClass} checked={checked} onChange={(e) => onChange(e.target.checked)} />
        {children}
      </label>
    </li>
  );
}
