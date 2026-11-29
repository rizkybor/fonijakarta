"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import ImageUpload from "@/components/admin/ImageUpload";
import { selectClass } from "@/components/admin/ui";
import { ATHLETE_CLASSES, type AthleteRow } from "@/lib/validations/klub";
import type { PointSystem } from "@/lib/points";
import type { AthleteFormState } from "@/app/(admin)/admin/(dashboard)/klub/actions";

export default function AthleteForm({
  action,
  klubId,
  initial,
  systems,
  initialPoints = {},
  cancelHref,
  submitLabel,
}: {
  action: (prev: AthleteFormState, formData: FormData) => Promise<AthleteFormState>;
  klubId: string;
  initial?: AthleteRow;
  /** Sistem poin aktif; bila kosong, bagian poin disembunyikan. */
  systems: PointSystem[];
  /** code -> poin */
  initialPoints?: Record<string, number>;
  cancelHref?: string;
  submitLabel?: string;
}) {
  const [state, formAction, pending] = useActionState<AthleteFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="max-w-2xl space-y-4">
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[180px_1fr]">
          <FormField label="Foto" error={fe.photo} hint="Opsional. Persegi, wajah terlihat jelas.">
            <ImageUpload name="photo" folder="klub" aspect="square" defaultValue={initial?.photo ?? ""} />
          </FormField>
          <div className="space-y-4">
            <FormField label="Nama atlet" htmlFor="name" error={fe.name} required>
              <input id="name" name="name" className={inputClass} defaultValue={initial?.name} required />
            </FormField>
            <p className="text-[12.5px] text-slate-500">Tanpa foto, situs menampilkan avatar default.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Jenis kelamin" htmlFor="gender" error={fe.gender} required>
            <select id="gender" name="gender" className={selectClass} defaultValue={initial?.gender ?? "L"}>
              <option value="L">Laki-laki (L)</option>
              <option value="P">Perempuan (P)</option>
            </select>
          </FormField>
          <FormField label="Kelas" htmlFor="class" error={fe.class} hint="Contoh: M21, W18." required>
            <input id="class" name="class" list="athlete-classes" className={inputClass} defaultValue={initial?.class} required />
            <datalist id="athlete-classes">{ATHLETE_CLASSES.map((c) => <option key={c} value={c} />)}</datalist>
          </FormField>
        </div>
      </div>

      {systems.length > 0 ? (
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-[13.5px] font-bold text-foni-navy">Poin</h2>
            <p className="text-[12.5px] text-slate-500">Kosongkan jika belum ada. Kolom mengikuti sistem poin yang aktif.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {systems.map((s) => (
              <FormField key={s.id} label={`Poin ${s.name}`} htmlFor={`points-${s.code}`} hint={s.description ?? undefined}>
                <input id={`points-${s.code}`} name={`points.${s.code}`} type="number" min={0} step={1} className={inputClass} defaultValue={initialPoints[s.code] || ""} />
              </FormField>
            ))}
          </div>
        </div>
      ) : null}

      <SubmitRow pending={pending} cancelHref={cancelHref ?? `/admin/klub/${klubId}`} error={state?.error} label={submitLabel} />
    </form>
  );
}
