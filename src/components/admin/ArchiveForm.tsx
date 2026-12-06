"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import MultiFileUpload from "@/components/admin/MultiFileUpload";
import SubmitRow from "@/components/admin/SubmitRow";
import { selectClass, textareaClass } from "@/components/admin/ui";
import { ARCHIVE_CATEGORIES, CONFIDENTIALITY, type ArchiveRow } from "@/lib/validations/arsip";
import type { ArchiveFormState } from "@/app/(admin)/admin/(dashboard)/arsip/actions";

export default function ArchiveForm({ action, initial, folder }: { action: (prev: ArchiveFormState, formData: FormData) => Promise<ArchiveFormState>; initial?: ArchiveRow; folder: string }) {
  const [state, formAction, pending] = useActionState<ArchiveFormState, FormData>(action, undefined);
  const fe = (state?.fieldErrors ?? {}) as Record<string, string | undefined>;
  return (
    <form action={formAction} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <input type="hidden" name="folder" value={folder} />
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
        <FormField label="Judul dokumen" htmlFor="title" error={fe.title} hint="Contoh: SK Kepengurusan FONI DKI Jakarta 2026–2030." required>
          <input id="title" name="title" className={inputClass} defaultValue={initial?.title} required />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Kategori" htmlFor="category" error={fe.category} required>
            <select id="category" name="category" className={selectClass} defaultValue={initial?.category ?? "surat_masuk"}>
              {Object.entries(ARCHIVE_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </FormField>
          <FormField label="Kerahasiaan" htmlFor="confidentiality" error={fe.confidentiality} hint="Rahasia: hanya pengingat; akses tetap Pengurus Provinsi.">
            <select id="confidentiality" name="confidentiality" className={selectClass} defaultValue={initial?.confidentiality ?? "internal"}>
              {Object.entries(CONFIDENTIALITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </FormField>
          <FormField label="Nomor dokumen" htmlFor="doc_number" error={fe.doc_number} hint="Nomor surat / SK bila ada."><input id="doc_number" name="doc_number" className={inputClass} defaultValue={initial?.doc_number ?? ""} /></FormField>
          <FormField label="Tanggal dokumen" htmlFor="doc_date" error={fe.doc_date}><input id="doc_date" name="doc_date" type="date" className={inputClass} defaultValue={initial?.doc_date ?? ""} /></FormField>
          <FormField label="Penerbit / pengirim" htmlFor="issuer" error={fe.issuer}><input id="issuer" name="issuer" className={inputClass} defaultValue={initial?.issuer ?? ""} placeholder="KORMI DKI, FONI Pusat, Dispora…" /></FormField>
          <FormField label="Tujuan / penerima" htmlFor="recipient" error={fe.recipient}><input id="recipient" name="recipient" className={inputClass} defaultValue={initial?.recipient ?? ""} /></FormField>
        </div>
        <FormField label="Keterangan" htmlFor="description" error={fe.description} hint="Isi singkat dokumen agar mudah dicari.">
          <textarea id="description" name="description" rows={3} className={textareaClass} defaultValue={initial?.description ?? ""} />
        </FormField>
        <FormField label="Tag" htmlFor="tags" error={fe.tags} hint="Pisahkan dengan koma, mis. fornas, 2027, sertifikasi.">
          <input id="tags" name="tags" className={inputClass} defaultValue={(initial?.tags ?? []).join(", ")} />
        </FormField>
      </div>
      <div className="space-y-5">
        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <FormField label="Berkas" error={fe.files} hint="Satu arsip bisa berisi banyak berkas (mis. surat + lampiran + foto). Pilih beberapa sekaligus atau seret ke kotak. PDF, gambar, Word, Excel; maks 1,5 MB per file, hingga 20 file." required>
            <MultiFileUpload folder={folder} prefix="arsip" initial={initial?.archive_files ?? []} max={20} />
          </FormField>
        </div>
        <SubmitRow pending={pending} cancelHref={initial ? `/admin/arsip/${initial.id}` : "/admin/arsip"} error={state?.error} label="Simpan arsip" />
      </div>
    </form>
  );
}
