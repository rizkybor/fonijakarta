"use client";

import { useActionState } from "react";
import { ExternalLink, FileText, ImageIcon, Loader2, Sheet, Trophy, Trash2, Upload } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import ResultUpload from "@/components/admin/ResultUpload";
import ActionButton from "@/components/admin/ActionButton";
import { Button, EmptyState, Notice, Panel, PanelBody, PanelHeader } from "@/components/admin/ui";
import { RESULT_LABELS, fmtSize, resultKind, type EventResult } from "@/lib/validations/results";
import { deleteEventResult, saveEventResults } from "@/app/(admin)/admin/(dashboard)/events/actions";

/** Panel "Hasil lomba" di halaman ubah event: berkas tampil publik di halaman event. */
export default function EventResults({ eventId, results, publicBase }: { eventId: string; results: (EventResult & { url: string })[]; publicBase: string }) {
  const [state, action, pending] = useActionState(saveEventResults.bind(null, eventId), undefined);
  const groups = results.reduce<Record<string, typeof results>>((acc, d) => { const k = d.label ?? "Hasil"; (acc[k] ??= []).push(d); return acc; }, {});
  return (
    <Panel>
      <PanelHeader title={`Hasil lomba (${results.length})`} description="Tampil publik di halaman event situs. PDF, gambar, atau CSV/Excel; maks 2 MB per berkas." actions={<a href={`${publicBase}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-foni-navy hover:underline">Lihat di situs <ExternalLink className="h-3.5 w-3.5" /></a>} />
      <PanelBody className="space-y-5">
        {results.length === 0 ? (
          <EmptyState icon={<Trophy />} title="Belum ada hasil" description="Unggah hasil lomba setelah event selesai; pengunjung bisa langsung melihat dan mengunduhnya." />
        ) : (
          <div className="space-y-4">
            {Object.entries(groups).map(([label, items]) => (
              <div key={label}>
                <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-slate-400">{label}</div>
                <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
                  {items.map((r) => { const k = resultKind(r.mime); const I = k === "pdf" ? FileText : k === "image" ? ImageIcon : Sheet; return (
                    <li key={r.id} className="flex items-center gap-2.5 px-3 py-1.5 text-[13px]">
                      <I className="h-4 w-4 shrink-0 text-foni-orange" />
                      <a href={r.url} target="_blank" rel="noopener" className="min-w-0 flex-1 truncate text-slate-800 hover:text-foni-navy hover:underline">{r.name}</a>
                      <span className="shrink-0 tabular-nums text-[12px] text-slate-400">{fmtSize(r.size)}</span>
                      <ActionButton action={deleteEventResult.bind(null, r.id)} title="Hapus hasil?" confirm={`${r.name} dihapus dari situs dan penyimpanan.`} confirmLabel="Hapus" variant="danger"><Trash2 className="h-3.5 w-3.5" /></ActionButton>
                    </li>
                  ); })}
                </ul>
              </div>
            ))}
          </div>
        )}
        <form key={results.length} action={action} className="space-y-3 rounded-md border border-dashed border-slate-300 bg-slate-50/60 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[220px_1fr]">
            <FormField label="Kelompok / kategori" htmlFor="res-label" hint="Mis. Sprint, Kelas Putri, Hasil keseluruhan.">
              <input id="res-label" name="label" list="res-labels" className={inputClass} placeholder="Hasil keseluruhan" maxLength={60} />
              <datalist id="res-labels">{RESULT_LABELS.map((l) => <option key={l} value={l} />)}</datalist>
            </FormField>
            <FormField label="Berkas hasil" hint="Pilih beberapa berkas sekaligus.">
              <ResultUpload eventId={eventId} />
            </FormField>
          </div>
          {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
          {state?.ok ? <Notice tone="success">{state.ok} berkas hasil tersimpan dan tampil di situs.</Notice> : null}
          <Button type="submit" size="sm" disabled={pending}>{pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Simpan hasil</Button>
        </form>
      </PanelBody>
    </Panel>
  );
}
