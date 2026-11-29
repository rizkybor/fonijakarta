"use client";

import { useActionState, useRef } from "react";
import { Loader2, Save, Send } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import MultiFileUpload from "@/components/admin/MultiFileUpload";
import { Button, ButtonLink, Notice, selectClass, textareaClass } from "@/components/admin/ui";
import { REPORT_METRICS, REPORT_SECTIONS, REPORT_TYPES, type ReportRow } from "@/lib/validations/laporan";
import type { ReportFormState } from "@/app/(admin)/admin/(dashboard)/laporan/actions";

export default function ReportForm({ action, initial, folder, targetLabel }: {
  action: (prev: ReportFormState, formData: FormData) => Promise<ReportFormState>;
  initial?: ReportRow; folder: string; targetLabel: string;
}) {
  const [state, formAction, pending] = useActionState<ReportFormState, FormData>(action, undefined);
  const intent = useRef<HTMLInputElement>(null);
  const fe = (state?.fieldErrors ?? {}) as Record<string, string | undefined>;
  const sec = initial?.sections ?? {}, met = initial?.metrics ?? {};

  return (
    <form action={formAction} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <input type="hidden" name="folder" value={folder} />
      <input ref={intent} type="hidden" name="intent" value="draft" />
      <div className="space-y-5 lg:col-span-2">
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Jenis laporan" htmlFor="type" error={fe.type} required>
              <select id="type" name="type" className={selectClass} defaultValue={initial?.type ?? "monthly"}>
                {Object.entries(REPORT_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Periode dari" htmlFor="period_start" error={fe.period_start} required><input id="period_start" name="period_start" type="date" className={inputClass} defaultValue={initial?.period_start ?? ""} required /></FormField>
              <FormField label="sampai" htmlFor="period_end" error={fe.period_end} required><input id="period_end" name="period_end" type="date" className={inputClass} defaultValue={initial?.period_end ?? ""} required /></FormField>
            </div>
          </div>
          <FormField label="Judul" htmlFor="title" error={fe.title} hint="Contoh: Laporan Bulanan November 2026." required>
            <input id="title" name="title" className={inputClass} defaultValue={initial?.title} maxLength={150} required />
          </FormField>
          <FormField label="Ringkasan" htmlFor="summary" error={fe.summary} hint="Inti laporan dalam beberapa kalimat; ini yang dibaca pertama." required>
            <textarea id="summary" name="summary" rows={4} className={textareaClass} defaultValue={initial?.summary} required />
          </FormField>
        </div>

        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-[13.5px] font-bold text-foni-navy">Isi laporan</h2>
          {REPORT_SECTIONS.map((s) => (
            <FormField key={s.key} label={s.label} htmlFor={`sec-${s.key}`} error={fe[`section.${s.key}`]} hint={s.hint} required={s.required}>
              <textarea id={`sec-${s.key}`} name={`section.${s.key}`} rows={s.required ? 5 : 3} className={textareaClass} defaultValue={sec[s.key] ?? ""} />
            </FormField>
          ))}
        </div>
      </div>

      <div className="space-y-5">
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <div className="rounded-md bg-foni-navy/[0.05] px-3 py-2 text-[12.5px] text-foni-navy">Ditujukan ke <span className="font-semibold">{targetLabel}</span></div>
          <h2 className="text-[13.5px] font-bold text-foni-navy">Angka ringkas</h2>
          <div className="grid grid-cols-2 gap-3">
            {REPORT_METRICS.map((m) => (
              <FormField key={m.key} label={m.unit ? `${m.label} (${m.unit})` : m.label} htmlFor={`met-${m.key}`} error={fe[`metric.${m.key}`]}>
                <input id={`met-${m.key}`} name={`metric.${m.key}`} inputMode="numeric" className={inputClass} defaultValue={met[m.key] ?? ""} placeholder="0" />
              </FormField>
            ))}
          </div>
        </div>
        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <FormField label="Lampiran" error={fe.files} hint="Foto kegiatan, daftar hadir, bukti keuangan. Maks 1,5 MB per file.">
            <MultiFileUpload folder={folder} prefix="laporan" initial={initial?.report_files ?? []} />
          </FormField>
        </div>
        {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={pending} onClick={() => { if (intent.current) intent.current.value = "submit"; }}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Kirim laporan</Button>
          <Button type="submit" variant="secondary" disabled={pending} onClick={() => { if (intent.current) intent.current.value = "draft"; }}><Save className="h-4 w-4" /> Simpan draf</Button>
          <ButtonLink href={initial ? `/admin/laporan/${initial.id}` : "/admin/laporan"} variant="ghost">Batal</ButtonLink>
        </div>
        <p className="text-[12px] text-slate-400">Draf hanya terlihat oleh Anda. Setelah dikirim, penerima mendapat notifikasi dan laporan tetap bisa Anda perbaiki sampai ditinjau.</p>
      </div>
    </form>
  );
}
