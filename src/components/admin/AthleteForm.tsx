"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { selectClass } from "@/components/admin/ui";
import SubmitRow from "@/components/admin/SubmitRow";
import { ATHLETE_CLASSES, type AthleteRow } from "@/lib/validations/klub";
import type { AthleteFormState } from "@/app/(admin)/admin/(dashboard)/klub/actions";

export default function AthleteForm({
  action,
  klubId,
  initial,
  cancelHref,
}: {
  action: (prev: AthleteFormState, formData: FormData) => Promise<AthleteFormState>;
  klubId: string;
  initial?: AthleteRow;
  cancelHref?: string;
}) {
  const [state, formAction, pending] = useActionState<AthleteFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="max-w-2xl space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-5">
        <FormField required label="Nama atlet" htmlFor="name" error={fe.name}>
          <input id="name" name="name" className={inputClass} defaultValue={initial?.name} required />
        </FormField>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Jenis kelamin" htmlFor="gender" error={fe.gender}>
            <select id="gender" name="gender" className={selectClass} defaultValue={initial?.gender ?? "L"}>
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>
          </FormField>
          <FormField required label="Kelas" htmlFor="class" error={fe.class} hint="Contoh: M21, W18.">
            <input id="class" name="class" list="athlete-classes" className={inputClass} defaultValue={initial?.class} required />
            <datalist id="athlete-classes">{ATHLETE_CLASSES.map((c) => <option key={c} value={c} />)}</datalist>
          </FormField>
          <FormField label="Poin NRE" htmlFor="nre" error={fe.nre} hint="Peringkat nasional. Kosongkan jika belum ada.">
            <input id="nre" name="nre" type="number" min={0} step={1} className={inputClass} defaultValue={initial?.nre ?? ""} />
          </FormField>
          <FormField label="Poin WRE" htmlFor="wre" error={fe.wre} hint="Peringkat dunia. Kosongkan jika belum ada.">
            <input id="wre" name="wre" type="number" min={0} step={1} className={inputClass} defaultValue={initial?.wre ?? ""} />
          </FormField>
        </div>
      </div>
      <SubmitRow pending={pending} cancelHref={cancelHref ?? `/admin/klub/${klubId}`} error={state?.error} />
    </form>
  );
}
