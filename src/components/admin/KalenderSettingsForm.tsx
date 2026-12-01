"use client";

import { useActionState } from "react";
import { Loader2, Save } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { Button, Notice } from "@/components/admin/ui";
import { KALENDER_KINDS, type KalenderSettings } from "@/lib/kalender";
import type { KalenderSettingsState } from "@/app/(admin)/admin/(dashboard)/kalender/actions";

export default function KalenderSettingsForm({ action, initial }: { action: (p: KalenderSettingsState, fd: FormData) => Promise<KalenderSettingsState>; initial: KalenderSettings }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-4">
      <label className="flex items-start gap-3">
        <input type="checkbox" name="enabled" defaultChecked={initial.enabled} className="mt-0.5 h-4 w-4 accent-foni-navy" />
        <span><span className="block text-[13.5px] font-semibold text-slate-900">Tampilkan kalender di halaman Events</span><span className="block text-[12.5px] text-slate-500">Muncul di atas Kegiatan Mendatang.</span></span>
      </label>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Judul bagian" htmlFor="kal-title"><input id="kal-title" name="title" className={inputClass} defaultValue={initial.title} maxLength={80} /></FormField>
        <FormField label="Deskripsi singkat" htmlFor="kal-desc"><input id="kal-desc" name="description" className={inputClass} defaultValue={initial.description} maxLength={240} /></FormField>
      </div>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="show_events" defaultChecked={initial.show_events} className="mt-0.5 h-4 w-4 accent-foni-navy" />
        <span><span className="block text-[13.5px] font-semibold text-slate-900">Sertakan event dari menu Events</span><span className="block text-[12.5px] text-slate-500">Event otomatis tampil sebagai Kompetisi atau Workshop sesuai kategorinya, tertaut ke halaman detail event.</span></span>
      </label>
      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold text-slate-900">Jenis agenda yang ditampilkan</legend>
        <div className="flex flex-wrap gap-2">
          {KALENDER_KINDS.map((k) => (
            <label key={k.value} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-slate-700 has-[:checked]:border-foni-navy has-[:checked]:bg-foni-navy/5">
              <input type="checkbox" name="kinds" value={k.value} defaultChecked={initial.kinds.includes(k.value)} className="h-3.5 w-3.5 accent-foni-navy" />
              <span className={`h-2 w-2 rounded-full ${k.dot}`} />{k.label}
            </label>
          ))}
        </div>
      </fieldset>
      {state?.error ? <Notice tone="danger">{state.error}</Notice> : state?.saved ? <Notice tone="success">Pengaturan kalender tersimpan.</Notice> : null}
      <Button type="submit" disabled={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan pengaturan</Button>
    </form>
  );
}
