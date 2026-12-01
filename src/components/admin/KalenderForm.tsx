"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import { selectClass, textareaClass } from "@/components/admin/ui";
import { KALENDER_KINDS, type KalenderRow } from "@/lib/kalender";
import type { KalenderFormState } from "@/app/(admin)/admin/(dashboard)/kalender/actions";

export default function KalenderForm({ action, initial }: { action: (p: KalenderFormState, fd: FormData) => Promise<KalenderFormState>; initial?: KalenderRow }) {
  const [state, formAction, pending] = useActionState<KalenderFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="max-w-2xl space-y-4">
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <FormField label="Judul agenda" htmlFor="title" error={fe.title} required>
          <input id="title" name="title" className={inputClass} defaultValue={initial?.title} required placeholder="Latihan rutin Senayan" />
        </FormField>
        <FormField label="Jenis" htmlFor="kind" error={fe.kind} required>
          <select id="kind" name="kind" className={selectClass} defaultValue={initial?.kind ?? "latihan"}>
            {KALENDER_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Tanggal mulai" htmlFor="starts_on" error={fe.starts_on} required>
            <input id="starts_on" name="starts_on" type="date" className={inputClass} defaultValue={initial?.starts_on} required />
          </FormField>
          <FormField label="Tanggal selesai" htmlFor="ends_on" error={fe.ends_on} hint="Kosongkan bila satu hari.">
            <input id="ends_on" name="ends_on" type="date" className={inputClass} defaultValue={initial?.ends_on ?? ""} />
          </FormField>
          <FormField label="Jam mulai" htmlFor="start_time" error={fe.start_time} hint="Kosongkan untuk agenda seharian.">
            <input id="start_time" name="start_time" type="time" className={inputClass} defaultValue={initial?.start_time?.slice(0, 5) ?? ""} />
          </FormField>
          <FormField label="Jam selesai" htmlFor="end_time" error={fe.end_time}>
            <input id="end_time" name="end_time" type="time" className={inputClass} defaultValue={initial?.end_time?.slice(0, 5) ?? ""} />
          </FormField>
        </div>
        <FormField label="Lokasi" htmlFor="location" error={fe.location}>
          <input id="location" name="location" className={inputClass} defaultValue={initial?.location ?? ""} />
        </FormField>
        <FormField label="Tautan" htmlFor="link" error={fe.link} hint="Opsional, mis. formulir pendaftaran.">
          <input id="link" name="link" type="url" className={inputClass} defaultValue={initial?.link ?? ""} placeholder="https://" />
        </FormField>
        <FormField label="Catatan internal" htmlFor="notes" error={fe.notes} hint="Tidak tampil di situs.">
          <textarea id="notes" name="notes" rows={2} className={textareaClass} defaultValue={initial?.notes ?? ""} />
        </FormField>
        <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
          <input type="checkbox" name="is_published" defaultChecked={initial?.is_published ?? true} className="h-4 w-4 accent-foni-navy" /> Tampilkan di kalender situs
        </label>
      </div>
      <SubmitRow pending={pending} cancelHref="/admin/kalender" error={state?.error} />
    </form>
  );
}
