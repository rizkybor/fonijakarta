"use client";

import { useActionState } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import MultiFileUpload from "@/components/admin/MultiFileUpload";
import FileLink from "@/components/admin/FileLink";
import ActionButton from "@/components/admin/ActionButton";
import { Button, EmptyState, Notice, Panel, PanelBody, PanelHeader } from "@/components/admin/ui";
import { deleteEventDocument, saveEventDocuments } from "@/app/(admin)/admin/(dashboard)/events/actions";

export type EventDocument = { id: string; path: string; name: string; size: number; mime: string; label: string | null; created_at: string };

export default function EventDocuments({ eventId, documents }: { eventId: string; documents: EventDocument[] }) {
  const [state, action, pending] = useActionState(saveEventDocuments.bind(null, eventId), undefined);
  const groups = documents.reduce<Record<string, EventDocument[]>>((acc, d) => { const k = d.label ?? "Lainnya"; (acc[k] ??= []).push(d); return acc; }, {});

  return (
    <Panel>
      <PanelHeader title={`Dokumen event (${documents.length})`} description="Dokumen internal: proposal, surat, dokumentasi. Hanya Pengurus Provinsi yang bisa membuka. Hasil lomba untuk publik ada di panel Hasil lomba." />
      <PanelBody className="space-y-5">
        {documents.length === 0 ? (
          <EmptyState icon={<Upload />} title="Belum ada dokumen" description="Unggah dokumen terkait event di bawah." />
        ) : (
          <div className="space-y-4">
            {Object.entries(groups).map(([label, docs]) => (
              <div key={label}>
                <div className="mb-1 text-[11px] font-bold uppercase tracking-widest text-slate-400">{label}</div>
                <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
                  {docs.map((d) => (
                    <li key={d.id} className="flex items-center gap-1 pr-2">
                      <div className="min-w-0 flex-1"><FileLink path={d.path} name={d.name} size={d.size} /></div>
                      <ActionButton action={deleteEventDocument.bind(null, d.id)} title="Hapus dokumen?" confirm={`${d.name} dihapus dari penyimpanan.`} confirmLabel="Hapus" variant="danger"><Trash2 className="h-3.5 w-3.5" /></ActionButton>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        <form action={action} className="space-y-3 rounded-md border border-dashed border-slate-300 bg-slate-50/60 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[200px_1fr]">
            <FormField label="Kelompok" htmlFor="doc-label" hint="Opsional, mis. Proposal, Surat tugas, Hasil.">
              <input id="doc-label" name="label" list="doc-labels" className={inputClass} placeholder="Lainnya" />
              <datalist id="doc-labels">{["Proposal", "Surat tugas", "Surat izin", "Hasil lomba", "Dokumentasi", "Laporan"].map((l) => <option key={l} value={l} />)}</datalist>
            </FormField>
            <FormField label="Berkas" hint="Beberapa file sekaligus, maks 1,5 MB per file.">
              <MultiFileUpload folder={eventId} prefix="events" />
            </FormField>
          </div>
          {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
          {state?.ok ? <Notice tone="success">Dokumen tersimpan.</Notice> : null}
          <Button type="submit" size="sm" disabled={pending}>{pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Simpan dokumen</Button>
        </form>
      </PanelBody>
    </Panel>
  );
}
