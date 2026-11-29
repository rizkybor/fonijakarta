"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { selectClass } from "@/components/admin/ui";
import SubmitRow from "@/components/admin/SubmitRow";
import ImageUpload from "@/components/admin/ImageUpload";
import { REGIONS } from "@/lib/regions";
import { SDM_ROLES, type SdmRow } from "@/lib/validations/sdm";
import type { SdmFormState } from "@/app/(admin)/admin/(dashboard)/sdm/actions";

export default function SdmForm({
  action,
  initial,
  clubNames,
  lockedRegion,
  readOnly = false,
}: {
  action: (prev: SdmFormState, formData: FormData) => Promise<SdmFormState>;
  lockedRegion?: string | null;
  initial?: SdmRow;
  clubNames: string[];
  readOnly?: boolean;
}) {
  const [state, formAction, pending] = useActionState<SdmFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction}><fieldset disabled={readOnly} className="max-w-2xl space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[150px_1fr]">
          <FormField label="Foto" error={fe.photo} hint="Untuk kartu FIDI. Persegi, wajah jelas.">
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
          <FormField label="Peran sertifikasi" htmlFor="role" error={fe.role}>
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
          <FormField required label="Klub" htmlFor="club" error={fe.club}>
            <input id="club" name="club" list="club-names" className={inputClass} defaultValue={initial?.club} required />
            <datalist id="club-names">{clubNames.map((c) => <option key={c} value={c} />)}</datalist>
          </FormField>
        </div>
      </div>
      {readOnly ? null : <SubmitRow pending={pending} cancelHref="/admin/sdm" error={state?.error} />}
    </fieldset></form>
  );
}
