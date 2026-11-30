"use client";

import { useActionState, useState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { selectClass } from "@/components/admin/ui";
import SubmitRow from "@/components/admin/SubmitRow";
import ImageUpload from "@/components/admin/ImageUpload";
import MultiFileUpload from "@/components/admin/MultiFileUpload";
import FileLink from "@/components/admin/FileLink";
import ActionButton from "@/components/admin/ActionButton";
import { Award, CircleDashed, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { REGIONS } from "@/lib/regions";
import { SDM_ROLES, type SdmDocument, type SdmRow } from "@/lib/validations/sdm";
import { deleteSdmDocument } from "@/app/(admin)/admin/(dashboard)/sdm/actions";
import type { SdmFormState } from "@/app/(admin)/admin/(dashboard)/sdm/actions";

export default function SdmForm({
  action,
  initial,
  klubs,
  lockedRegion,
  docFolder,
  documents = [],
  readOnly = false,
}: {
  action: (prev: SdmFormState, formData: FormData) => Promise<SdmFormState>;
  lockedRegion?: string | null;
  initial?: SdmRow;
  /** Folder lampiran dokumen sertifikat (UUID). */
  docFolder: string;
  /** Dokumen sertifikat yang sudah tersimpan. */
  documents?: SdmDocument[];
  /** Klub di sistem untuk ditautkan. */
  klubs: { id: string; name: string; region: string; registered: boolean }[];
  readOnly?: boolean;
}) {
  const [state, formAction, pending] = useActionState<SdmFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  const linked = initial?.klub_id && klubs.some((k) => k.id === initial.klub_id) ? initial.klub_id : "";
  const [klubId, setKlubId] = useState<string>(linked || (initial?.club ? "__other" : ""));
  const regions = Array.from(new Set(klubs.map((k) => k.region)));
  const [certified, setCertified] = useState<boolean>(initial?.certified ?? true);

  return (
    <form action={formAction}><fieldset disabled={readOnly} className="max-w-2xl space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[150px_1fr]">
          <FormField label="Foto" error={fe.photo} hint="Untuk kartu FIDI dan situs. Persegi, wajah jelas.">
            <ImageUpload name="photo" folder="klub" aspect="square" defaultValue={initial?.photo ?? ""} />
          </FormField>
          <div className="space-y-4">
            <FormField required label="Nama" htmlFor="name" error={fe.name}>
              <input id="name" name="name" className={inputClass} defaultValue={initial?.name} required />
            </FormField>
            {initial?.member_no ? <p className="text-[12.5px] text-slate-500">No. anggota: <span className="font-semibold tabular-nums text-foni-navy">{initial.member_no}</span></p> : null}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Bidang keahlian" htmlFor="role" error={fe.role}>
            <select id="role" name="role" className={selectClass} defaultValue={initial?.role ?? "mapper"}>
              {SDM_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </FormField>
          <FormField label="Wilayah" htmlFor="region" error={fe.region} hint={lockedRegion ? "Sesuai wilayah akun Anda." : undefined}>
              {lockedRegion ? (
                <>
                  <input type="hidden" name="region" value={lockedRegion} />
                  <input id="region" className={inputClass} value={lockedRegion} disabled />
                </>
              ) : (
                <select id="region" name="region" className={selectClass} defaultValue={initial?.region ?? "Jakarta Pusat"}>
                  {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              )}
            </FormField>
          <FormField required label="Telepon / WhatsApp" htmlFor="phone" error={fe.phone} hint="Tampil di halaman publik Keanggotaan.">
            <input id="phone" name="phone" className={inputClass} defaultValue={initial?.phone} placeholder="0812xxxx" required />
          </FormField>
          <FormField required label="Klub" htmlFor="klub_id" error={fe.klub_id ?? (klubId === "__other" ? undefined : fe.club)} hint={klubId && klubId !== "__other" ? "Tertaut ke klub di sistem: SDM ini tampil di halaman klub tersebut." : "Pilih klub di sistem, atau Klub lain untuk klub di luar sistem."}>
            <select id="klub_id" name="klub_id" className={selectClass} value={klubId} onChange={(e) => setKlubId(e.target.value)} required>
              <option value="" disabled>Pilih klub…</option>
              {regions.map((r) => (
                <optgroup key={r} label={r}>
                  {klubs.filter((k) => k.region === r).map((k) => <option key={k.id} value={k.id}>{k.name}{k.registered ? "" : " (belum terdaftar resmi)"}</option>)}
                </optgroup>
              ))}
              <option value="__other">Klub lain (di luar sistem)…</option>
            </select>
          </FormField>
          {klubId === "__other" ? (
            <FormField required label="Nama klub (di luar sistem)" htmlFor="club" error={fe.club} hint="Hanya dicatat pada data SDM ini; tidak membuat klub baru.">
              <input id="club" name="club" className={inputClass} defaultValue={linked ? "" : initial?.club} required maxLength={120} />
            </FormField>
          ) : <input type="hidden" name="club" value="" />}
        </div>
      </div>
      <input type="hidden" name="doc_folder" value={docFolder} />
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div>
          <h2 className="text-[13.5px] font-bold text-foni-navy">Status sertifikasi</h2>
          <p className="text-[12.5px] text-slate-500">Tenaga ahli tersertifikasi maupun belum tetap tampil di situs, dengan tanda yang berbeda.</p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {([[true, "Tersertifikasi", "Wajib melampirkan dokumen sertifikat.", Award], [false, "Belum tersertifikasi", "Tanpa dokumen sertifikat.", CircleDashed]] as const).map(([val, label, desc, Icon]) => (
            <label key={label} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 transition-colors", certified === val ? "border-foni-navy bg-foni-navy/[0.04]" : "border-slate-200 hover:bg-slate-50")}>
              <input type="radio" name="certified_choice" checked={certified === val} onChange={() => setCertified(val)} className="mt-0.5 accent-foni-navy" />
              <span><span className="flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-800"><Icon className={cn("h-4 w-4", val ? "text-foni-orange" : "text-slate-400")} />{label}</span><span className="block text-[12px] text-slate-500">{desc}</span></span>
            </label>
          ))}
        </div>
        {certified ? <input type="hidden" name="certified" value="on" /> : null}
        {certified ? (
          <FormField label="Dokumen sertifikat" error={fe.files} hint="Wajib minimal 1 berkas. PDF, gambar, Word, atau Excel; maks 1,5 MB per berkas, maks 8 berkas. Hanya terlihat oleh pengurus berwenang." required>
            {documents.length ? (
              <ul className="mb-2 divide-y divide-slate-100 rounded-md border border-slate-200">
                {documents.map((d) => (
                  <li key={d.id} className="flex items-center gap-1 pr-2">
                    <div className="min-w-0 flex-1"><FileLink path={d.path} name={d.name} size={d.size} /></div>
                    {readOnly ? null : <ActionButton action={deleteSdmDocument.bind(null, d.id)} title="Hapus dokumen?" confirm={`${d.name} dihapus dari penyimpanan.`} confirmLabel="Hapus" variant="danger"><Trash2 className="h-3.5 w-3.5" /></ActionButton>}
                  </li>
                ))}
              </ul>
            ) : null}
            {readOnly ? null : <MultiFileUpload folder={docFolder} prefix="sdm" />}
          </FormField>
        ) : documents.length ? (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800">{documents.length} dokumen sertifikat tersimpan tetap ada; status akan menjadi Belum tersertifikasi setelah disimpan.</p>
        ) : null}
      </div>
      {readOnly ? null : <SubmitRow pending={pending} cancelHref="/admin/sdm" error={state?.error} />}
    </fieldset></form>
  );
}
