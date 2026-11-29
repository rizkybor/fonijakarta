"use client";

import { useActionState, useState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import ImageUpload from "@/components/admin/ImageUpload";
import SubmitRow from "@/components/admin/SubmitRow";
import { PARTNER_KINDS, SPONSOR_TIERS, type PartnerRow } from "@/lib/validations/partner";
import type { PartnerFormState } from "@/app/(admin)/admin/(dashboard)/partner/actions";

export default function PartnerForm({
  action,
  initial,
}: {
  action: (prev: PartnerFormState, formData: FormData) => Promise<PartnerFormState>;
  initial?: PartnerRow;
}) {
  const [state, formAction, pending] = useActionState<PartnerFormState, FormData>(action, undefined);
  const [kind, setKind] = useState<string>(initial?.kind ?? "partner");
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <FormField label="Jenis" htmlFor="kind" error={fe.kind}>
          <select id="kind" name="kind" className={inputClass} value={kind} onChange={(e) => setKind(e.target.value)}>
            {PARTNER_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </FormField>
        <FormField label="Nama" htmlFor="name" error={fe.name}>
          <input id="name" name="name" className={inputClass} defaultValue={initial?.name} required />
        </FormField>
        <FormField label="Tautan" htmlFor="link" error={fe.link} hint="Opsional. Situs resmi mitra.">
          <input id="link" name="link" type="url" className={inputClass} defaultValue={initial?.link ?? ""} placeholder="https://" />
        </FormField>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {kind === "sponsor" ? (
            <FormField label="Tingkat sponsor" htmlFor="tier" error={fe.tier}>
              <select id="tier" name="tier" className={inputClass} defaultValue={initial?.tier ?? "gold"}>
                {SPONSOR_TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </FormField>
          ) : null}
          <FormField label="Urutan" htmlFor="sort_order" error={fe.sort_order} hint="Angka kecil tampil lebih dulu.">
            <input id="sort_order" name="sort_order" type="number" min={0} step={1} className={inputClass} defaultValue={initial?.sort_order ?? 0} />
          </FormField>
        </div>
        <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
          <input type="checkbox" name="is_active" defaultChecked={initial?.is_active ?? true} className="w-4 h-4 accent-foni-navy" />
          Tampilkan di situs
        </label>
      </div>

      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <FormField label="Logo" error={fe.logo} hint={kind === "partner" ? "Wajib. Disarankan SVG/PNG transparan." : "Opsional untuk sponsor."}>
            <ImageUpload name="logo" folder="logos" defaultValue={initial?.logo ?? ""} />
          </FormField>
        </div>
        <SubmitRow pending={pending} cancelHref="/admin/partner" error={state?.error} />
      </div>
    </form>
  );
}
