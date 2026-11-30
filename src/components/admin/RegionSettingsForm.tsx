"use client";

import { useActionState, useState } from "react";
import { Check, Eye, EyeOff, Map, Users } from "lucide-react";
import { Notice } from "@/components/admin/ui";
import SubmitRow from "@/components/admin/SubmitRow";
import { cn } from "@/lib/utils";
import { REGIONS } from "@/lib/regions";
import type { RegionSettings } from "@/lib/siteSettings";
import { saveRegionSettings, type RegionFormState } from "@/app/(admin)/admin/(dashboard)/wilayah/actions";

type Counts = Record<string, { maps: number; clubs: number; sdm: number }>;

export default function RegionSettingsForm({ initial, counts }: { initial: RegionSettings; counts: Counts }) {
  const [state, action, pending] = useActionState<RegionFormState, FormData>(saveRegionSettings, undefined);
  const [maps, setMaps] = useState<string[]>(initial.maps);
  const [anggota, setAnggota] = useState<string[]>(initial.keanggotaan);
  const toggle = (list: string[], set: (v: string[]) => void, r: string) => set(list.includes(r) ? list.filter((x) => x !== r) : [...list, r]);

  const column = (title: string, desc: string, Icon: typeof Map, name: "maps" | "keanggotaan", list: string[], set: (v: string[]) => void, info: (r: string) => string, hasData: (r: string) => boolean) => (
    <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-3">
        <div className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foni-navy text-white"><Icon className="h-4 w-4" /></span>
          <div><h2 className="text-[13.5px] font-bold text-foni-navy">{title}</h2><p className="text-[12.5px] text-slate-500">{desc}</p></div>
        </div>
        <div className="flex shrink-0 gap-1 text-[12px]">
          <button type="button" onClick={() => set([...REGIONS])} className="rounded-md px-2 py-1 font-semibold text-foni-navy hover:bg-foni-navy/[0.05]">Semua</button>
          <button type="button" onClick={() => set([])} className="rounded-md px-2 py-1 font-semibold text-slate-500 hover:bg-slate-100">Kosongkan</button>
        </div>
      </div>
      <ul className="divide-y divide-slate-100">
        {REGIONS.map((r) => {
          const on = list.includes(r);
          return (
            <li key={r}>
              <label className={cn("flex cursor-pointer items-center gap-3 px-5 py-2.5 transition-colors", on ? "hover:bg-foni-navy/[0.03]" : "bg-slate-50/70 hover:bg-slate-100/70")}>
                <input type="checkbox" name={name} value={r} checked={on} onChange={() => toggle(list, set, r)} className="h-4 w-4 accent-foni-navy" />
                <span className={cn("flex-1 text-[13.5px]", on ? "font-medium text-slate-800" : "text-slate-400 line-through decoration-slate-300")}>{r}</span>
                <span className="text-[12px] tabular-nums text-slate-400">{info(r)}</span>
                {on ? <Eye className="h-4 w-4 text-emerald-500" /> : <EyeOff className={cn("h-4 w-4", hasData(r) ? "text-amber-500" : "text-slate-300")} />}
              </label>
            </li>
          );
        })}
      </ul>
      <div className="border-t border-slate-100 px-5 py-2.5 text-[12px] text-slate-500">{list.length} dari {REGIONS.length} wilayah tampil{list.length === 0 ? " · halaman akan menampilkan keterangan belum ada data" : ""}</div>
    </section>
  );

  const hiddenWithData = [
    ...REGIONS.filter((r) => !maps.includes(r) && counts[r]?.maps).map((r) => `${r} (${counts[r].maps} peta)`),
    ...REGIONS.filter((r) => !anggota.includes(r) && (counts[r]?.clubs || counts[r]?.sdm)).map((r) => `${r} (${counts[r].clubs} klub, ${counts[r].sdm} tenaga ahli)`),
  ];

  return (
    <form action={action} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {column("Galeri peta (/maps)", "Wilayah yang petanya ditampilkan.", Map, "maps", maps, setMaps, (r) => `${counts[r]?.maps ?? 0} peta`, (r) => Boolean(counts[r]?.maps))}
        {column("Keanggotaan (/keanggotaan)", "Wilayah yang klub, atlet, dan tenaga ahlinya ditampilkan.", Users, "keanggotaan", anggota, setAnggota, (r) => `${counts[r]?.clubs ?? 0} klub · ${counts[r]?.sdm ?? 0} tenaga ahli`, (r) => Boolean(counts[r]?.clubs || counts[r]?.sdm))}
      </div>
      {hiddenWithData.length ? <Notice tone="warning">Wilayah berikut punya data tetapi akan disembunyikan dari situs: {hiddenWithData.join(", ")}. Datanya tetap tersimpan dan bisa ditampilkan lagi kapan saja.</Notice> : null}
      {state?.ok ? <Notice tone="success"><span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4" /> Tersimpan. Halaman publik sudah diperbarui.</span></Notice> : null}
      <SubmitRow pending={pending} cancelHref="/admin" error={state?.error} label="Simpan wilayah tampil" />
    </form>
  );
}
