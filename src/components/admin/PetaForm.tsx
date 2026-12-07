"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Loader2, Save } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { selectClass, textareaClass } from "@/components/admin/ui";
import ImageUpload from "@/components/admin/ImageUpload";
import { MAP_NORMS, MAP_SOFTWARE, REGIONS, type PetaRow } from "@/lib/validations/peta";
import SelectOrCustom from "@/components/admin/SelectOrCustom";
import MapperHistory from "@/components/admin/MapperHistory";
import type { PetaFormState } from "@/app/(admin)/admin/(dashboard)/peta/actions";

export default function PetaForm({
  action,
  initial,
  lockedRegion,
  readOnly = false,
  mapperSuggestions = [],
}: {
  /** Nama tenaga ahli Mapper terdaftar untuk saran isian. */
  mapperSuggestions?: string[];
  action: (prev: PetaFormState, formData: FormData) => Promise<PetaFormState>;
  lockedRegion?: string | null;
  initial?: PetaRow;
  readOnly?: boolean;
}) {
  const [state, formAction, pending] = useActionState<PetaFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  const v = (k: keyof PetaRow) => (initial?.[k] as string | null | undefined) ?? "";
  const [year, setYear] = useState(v("year"));

  return (
    <form action={formAction}><fieldset disabled={readOnly} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
          <FormField required label="Nama peta" htmlFor="name" error={fe.name}>
            <input id="name" name="name" className={inputClass} defaultValue={v("name")} required />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <FormField label="Wilayah" htmlFor="region" error={fe.region} hint={lockedRegion ? "Sesuai wilayah akun Anda." : undefined}>
              {lockedRegion ? (
                <>
                  <input type="hidden" name="region" value={lockedRegion} />
                  <input id="region" className={inputClass} value={lockedRegion} disabled />
                </>
              ) : (
                <select id="region" name="region" className={selectClass} defaultValue={v("region") || "Jakarta Pusat"}>
                  {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              )}
            </FormField>
            <FormField required label="Skala" htmlFor="scale" error={fe.scale}>
              <input id="scale" name="scale" className={inputClass} defaultValue={v("scale")} placeholder="1:4.000" required />
            </FormField>
            <FormField required label="Interval kontur" htmlFor="contour_interval" error={fe.contour_interval}>
              <input id="contour_interval" name="contour_interval" className={inputClass} defaultValue={v("contour_interval")} placeholder="2m" required />
            </FormField>
            <FormField required label="Tahun pembuatan" htmlFor="year" error={fe.year} hint="Tahun peta pertama kali dibuat.">
              <input id="year" name="year" inputMode="numeric" className={inputClass} value={year} onChange={(e) => setYear(e.target.value)} placeholder="2026" required />
            </FormField>
            <FormField required label="Luas area" htmlFor="area_size" error={fe.area_size}>
              <input id="area_size" name="area_size" className={inputClass} defaultValue={v("area_size")} placeholder="0.32 km²" required />
            </FormField>
            <FormField required label="Symbol" htmlFor="norm" error={fe.norm}>
              <SelectOrCustom id="norm" name="norm" options={MAP_NORMS} defaultValue={v("norm") || "ISSprOM"} required customPlaceholder="Mis. ISSprOM 2019-2 atau standar lain" />
            </FormField>
            <FormField label="Perangkat lunak" htmlFor="software" error={fe.software}>
              <SelectOrCustom id="software" name="software" options={MAP_SOFTWARE} defaultValue={v("software")} emptyLabel="Pilih perangkat lunak (opsional)" customPlaceholder="Nama perangkat lunak" />
            </FormField>
          </div>

          <FormField label="Catatan" htmlFor="notes" error={fe.notes}>
            <textarea id="notes" name="notes" rows={3} className={textareaClass} defaultValue={v("notes")} />
          </FormField>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-3">
          <div>
            <h2 className="text-[13px] font-semibold text-slate-900">Mapper & riwayat pembaruan</h2>
            <p className="text-[12.5px] text-slate-500">Catat pembuat pertama peta dan setiap pembaruan. Semuanya tetap tampil di situs.</p>
          </div>
          <MapperHistory initial={initial?.mappers} year={year} suggestions={mapperSuggestions} error={fe.mappers} />
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
          <h2 className="text-[13px] font-semibold text-slate-900">Kontak pemetaan</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <FormField label="Nama" htmlFor="contact_name" error={fe.contact_name}>
              <input id="contact_name" name="contact_name" className={inputClass} defaultValue={v("contact_name")} />
            </FormField>
            <FormField label="Telepon / WhatsApp" htmlFor="contact_phone" error={fe.contact_phone}>
              <input id="contact_phone" name="contact_phone" className={inputClass} defaultValue={v("contact_phone")} placeholder="0812xxxx" />
            </FormField>
            <FormField label="Email" htmlFor="contact_email" error={fe.contact_email} hint="Tujuan tombol Minta akses di situs. Kosongkan agar permintaan masuk ke fonijakarta@gmail.com.">
              <input id="contact_email" name="contact_email" type="email" className={inputClass} defaultValue={v("contact_email")} />
            </FormField>
            <FormField label="Instagram" htmlFor="contact_instagram" error={fe.contact_instagram}>
              <input id="contact_instagram" name="contact_instagram" className={inputClass} defaultValue={v("contact_instagram")} placeholder="@username" />
            </FormField>
            <FormField label="Twitter / X" htmlFor="contact_twitter" error={fe.contact_twitter}>
              <input id="contact_twitter" name="contact_twitter" className={inputClass} defaultValue={v("contact_twitter")} />
            </FormField>
            <FormField label="Facebook" htmlFor="contact_facebook" error={fe.contact_facebook}>
              <input id="contact_facebook" name="contact_facebook" className={inputClass} defaultValue={v("contact_facebook")} />
            </FormField>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <FormField required label="Gambar peta" error={fe.image}>
            <ImageUpload name="image" folder="maps" guide="peta" defaultValue={v("image")} />
          </FormField>
        </div>

        {state?.error ? (
          <p role="alert" className="text-sm font-medium text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{state.error}</p>
        ) : null}

        {readOnly ? null : <div className="flex items-center gap-3">
          <button type="submit" disabled={pending} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust disabled:opacity-60">
            {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Simpan
          </button>
          <Link href="/admin/peta" className="px-5 py-3 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200">Batal</Link>
        </div>}
      </div>
    </fieldset></form>
  );
}
