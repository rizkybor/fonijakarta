"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { selectClass } from "@/components/admin/ui";
import SubmitRow from "@/components/admin/SubmitRow";
import ImageUpload from "@/components/admin/ImageUpload";
import { REGIONS } from "@/lib/regions";
import type { KlubRow } from "@/lib/validations/klub";
import type { KlubFormState } from "@/app/(admin)/admin/(dashboard)/klub/actions";

export default function KlubForm({
  action,
  initial,
  lockedRegion,
}: {
  action: (prev: KlubFormState, formData: FormData) => Promise<KlubFormState>;
  lockedRegion?: string | null;
  initial?: KlubRow;
}) {
  const [state, formAction, pending] = useActionState<KlubFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="max-w-2xl space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
        <FormField required label="Nama klub" htmlFor="name" error={fe.name}>
          <input id="name" name="name" className={inputClass} defaultValue={initial?.name} required />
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Logo klub" error={fe.logo} hint="Persegi, PNG/SVG transparan disarankan.">
            <ImageUpload name="logo" folder="klub" aspect="square" defaultValue={initial?.logo ?? ""} />
          </FormField>
          <FormField label="Banner klub" error={fe.banner} hint="Lanskap, disarankan 1600×600 px. Tampil di kepala halaman klub.">
            <ImageUpload name="banner" folder="klub" defaultValue={initial?.banner ?? ""} />
          </FormField>
        </div>
        <label className="flex items-center gap-2.5 text-[13.5px] text-slate-700">
          <input type="checkbox" name="registered" defaultChecked={initial?.registered ?? true} className="h-4 w-4 accent-foni-navy" />
          Terdaftar resmi di FONI DKI
        </label>
      </div>
      <SubmitRow pending={pending} cancelHref="/admin/klub" error={state?.error} label={initial ? "Simpan" : "Simpan & tambah atlet"} />
    </form>
  );
}
