"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import ImageUpload from "@/components/admin/ImageUpload";
import { selectClass } from "@/components/admin/ui";
import { ATHLETE_CLASSES, ATHLETE_STATUS, profileOf, type AthleteRow } from "@/lib/validations/klub";
import { textareaClass } from "@/components/admin/ui";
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
  readOnly = false,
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
  /** Baca-saja: isian dinonaktifkan, tombol simpan disembunyikan. */
  readOnly?: boolean;
}) {
  const [state, formAction, pending] = useActionState<AthleteFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  const prof = profileOf(initial);

  return (
    <form action={formAction}><fieldset disabled={readOnly} className="max-w-2xl space-y-4">
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[180px_1fr]">
          <FormField label="Foto" error={fe.photo} hint="Opsional. Dipakai di halaman klub dan kartu anggota FIDI.">
            <ImageUpload name="photo" folder="klub" guide="foto" defaultValue={initial?.photo ?? ""} />
          </FormField>
          <div className="space-y-4">
            <FormField label="Nama atlet" htmlFor="name" error={fe.name} required>
              <input id="name" name="name" className={inputClass} defaultValue={initial?.name} required />
            </FormField>
            <FormField label="IOF ID" htmlFor="iof_id" error={fe.iof_id} hint="Opsional. Nomor atlet di IOF (International Orienteering Federation), contoh 33336. Tampil di situs.">
              <input id="iof_id" name="iof_id" inputMode="numeric" pattern="[0-9]{1,10}" maxLength={10} className={inputClass} defaultValue={initial?.iof_id ?? ""} placeholder="33336" />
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
          <FormField label="Status" htmlFor="status" error={fe.status} hint="Nonaktif: tetap tercatat, tidak tampil di situs.">
            <select id="status" name="status" className={selectClass} defaultValue={initial?.status ?? "active"}>
              {Object.entries(ATHLETE_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </FormField>
          <FormField label="Bergabung sejak" htmlFor="joined_at" error={fe.joined_at}>
            <input id="joined_at" name="joined_at" type="date" className={inputClass} defaultValue={prof.joined_at ?? ""} />
          </FormField>
        </div>
      </div>

      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <h2 className="text-[13.5px] font-bold text-foni-navy">Data diri</h2>
          <p className="text-[12.5px] text-slate-500">Tidak tampil di situs publik. Hanya terlihat oleh Pengurus Provinsi, Pengurus Cabang wilayahnya, dan klub pemilik.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Tanggal lahir" htmlFor="birth_date" error={fe.birth_date}>
            <input id="birth_date" name="birth_date" type="date" className={inputClass} defaultValue={prof.birth_date ?? ""} />
          </FormField>
          <FormField label="Tempat lahir" htmlFor="birth_place" error={fe.birth_place}>
            <input id="birth_place" name="birth_place" className={inputClass} defaultValue={prof.birth_place ?? ""} />
          </FormField>
          <FormField label="Telepon / WhatsApp" htmlFor="phone" error={fe.phone}>
            <input id="phone" name="phone" type="tel" className={inputClass} defaultValue={prof.phone ?? ""} placeholder="08xxxxxxxxxx" />
          </FormField>
          <FormField label="Email" htmlFor="email" error={fe.email}>
            <input id="email" name="email" type="email" className={inputClass} defaultValue={prof.email ?? ""} />
          </FormField>
          <FormField label="Nomor SI card" htmlFor="si_card" error={fe.si_card} hint="Kartu SPORTident, bila punya.">
            <input id="si_card" name="si_card" className={inputClass} defaultValue={prof.si_card ?? ""} />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Alamat" htmlFor="address" error={fe.address}>
              <input id="address" name="address" className={inputClass} defaultValue={prof.address ?? ""} />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <FormField label="Catatan" htmlFor="notes" error={fe.notes} hint="Riwayat cedera, prestasi, atau keterangan lain.">
              <textarea id="notes" name="notes" className={textareaClass} defaultValue={prof.notes ?? ""} rows={3} />
            </FormField>
          </div>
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

      {readOnly ? null : <SubmitRow pending={pending} cancelHref={cancelHref ?? `/admin/klub/${klubId}`} error={state?.error} label={submitLabel} />}
    </fieldset></form>
  );
}
