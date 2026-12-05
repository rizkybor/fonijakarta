"use client";

import { useActionState, useState } from "react";
import { Check, Construction, Eye, Globe } from "lucide-react";
import { Notice } from "@/components/admin/ui";
import SubmitRow from "@/components/admin/SubmitRow";
import { cn } from "@/lib/utils";
import type { MaintenanceSettings } from "@/lib/maintenance";
import { saveMaintenance, type MaintenanceFormState } from "@/app/(admin)/admin/(dashboard)/menu/actions";

const input = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13.5px] text-slate-800 focus:border-foni-navy focus:outline-none focus:ring-2 focus:ring-foni-navy/10";

/** ISO -> nilai datetime-local dalam WIB */
const toLocalWib = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 7 * 3600_000);
  return d.toISOString().slice(0, 16);
};

export default function MaintenanceForm({ initial }: { initial: MaintenanceSettings }) {
  const [state, action, pending] = useActionState<MaintenanceFormState, FormData>(saveMaintenance, undefined);
  const [on, setOn] = useState(initial.enabled);

  return (
    <form action={action} className={cn("rounded-xl border bg-white shadow-[0_1px_2px_rgba(8,8,89,0.04)]", on ? "border-amber-300" : "border-slate-200")}>
      <div className={cn("flex flex-wrap items-center gap-3 border-b px-5 py-3", on ? "border-amber-200 bg-amber-50" : "border-slate-100")}>
        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white", on ? "bg-amber-500" : "bg-foni-navy")}><Construction className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[13.5px] font-bold text-foni-navy">Mode maintenance</h2>
          <p className="text-[12.5px] text-slate-500">Saat aktif, publik tidak dapat membuka situs dan hanya melihat layar perbaikan. SISDAT tetap bisa dipakai.</p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-[13px] font-semibold">
          <input type="checkbox" name="enabled" checked={on} onChange={(e) => setOn(e.target.checked)} className="peer sr-only" />
          <span aria-hidden className={cn("relative h-6 w-11 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-foni-navy/40", on ? "bg-amber-500" : "bg-slate-300")}>
            <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-[22px]" : "left-0.5")} />
          </span>
          <span className={on ? "text-amber-700" : "text-slate-500"}>{on ? "Aktif" : "Nonaktif"}</span>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 px-5 py-4 md:grid-cols-2">
        <label className="block md:col-span-2">
          <span className="mb-1 block text-[12.5px] font-semibold text-slate-700">Judul</span>
          <input name="title" defaultValue={initial.title} maxLength={120} className={input} />
        </label>
        <label className="block md:col-span-2">
          <span className="mb-1 block text-[12.5px] font-semibold text-slate-700">Pesan untuk pengunjung</span>
          <textarea name="message" defaultValue={initial.message} maxLength={600} rows={3} className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-[12.5px] font-semibold text-slate-700">Perkiraan selesai <span className="font-normal text-slate-400">(opsional, WIB)</span></span>
          <input type="datetime-local" name="until" defaultValue={toLocalWib(initial.until)} className={input} />
        </label>
        <div className="flex items-end gap-2">
          <a href="/admin/pratinjau" target="_blank" rel="noopener" className="inline-flex h-[38px] items-center gap-1.5 rounded-full border border-slate-200 px-4 text-[13px] font-semibold text-foni-navy hover:bg-slate-50"><Eye className="h-4 w-4" /> Pratinjau situs</a>
          <a href="/pratinjau/keluar" target="_blank" rel="noopener" className="inline-flex h-[38px] items-center gap-1.5 rounded-full border border-slate-200 px-4 text-[13px] font-semibold text-slate-600 hover:bg-slate-50"><Globe className="h-4 w-4" /> Lihat seperti publik</a>
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-100 px-5 py-3">
        {on && !initial.enabled ? <Notice tone="warning">Setelah disimpan, seluruh halaman situs publik akan diganti layar perbaikan sampai mode ini dinonaktifkan.</Notice> : null}
        {state?.ok ? <Notice tone="success"><span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4" /> {state.enabled ? "Mode maintenance aktif. Publik kini melihat layar perbaikan." : "Tersimpan. Situs publik terbuka normal."}</span></Notice> : null}
        <SubmitRow pending={pending} cancelHref="/admin" error={state?.error} label="Simpan mode maintenance" />
      </div>
    </form>
  );
}
