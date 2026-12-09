"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import type { PengurusRow } from "@/lib/validations/pengurus";
import { PENGCAB_LEVEL, PENGCAB_POSITIONS } from "@/lib/pengcab";
import type { PengurusFormState } from "@/app/(admin)/admin/(dashboard)/pengurus/actions";

export default function PengurusForm({
  action,
  initial,
  levels,
  nextOrder,
}: {
  action: (prev: PengurusFormState, formData: FormData) => Promise<PengurusFormState>;
  initial?: PengurusRow;
  levels: string[];
  nextOrder: number;
}) {
  const [state, formAction, pending] = useActionState<PengurusFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="max-w-2xl space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
        <FormField required label="Kelompok / bidang" htmlFor="level" error={fe.level} hint="Pilih yang ada atau ketik kelompok baru.">
          <input id="level" name="level" list="pengurus-levels" className={inputClass} defaultValue={initial?.level} required />
          <datalist id="pengurus-levels">{Array.from(new Set([...levels, PENGCAB_LEVEL])).map((l) => <option key={l} value={l} />)}</datalist>
        </FormField>
        <FormField required label="Nama" htmlFor="name" error={fe.name}>
          <input id="name" name="name" className={inputClass} defaultValue={initial?.name} required />
        </FormField>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField required label="Jabatan" htmlFor="position" error={fe.position} hint={`Contoh: Kepala Bidang, Wakil Bidang I. Untuk kelompok ${PENGCAB_LEVEL}: Ketua Pengcab Jakarta Pusat (tampil di halaman Profil bersama nomor SK).`}>
            <input id="position" name="position" list="pengurus-positions" className={inputClass} defaultValue={initial?.position} required />
            <datalist id="pengurus-positions">{["Kepala Bidang", "Wakil Bidang", ...PENGCAB_POSITIONS].map((p) => <option key={p} value={p} />)}</datalist>
          </FormField>
          <FormField label="Urutan" htmlFor="sort_order" error={fe.sort_order} hint="Angka kecil tampil lebih dulu. Pola: kelompok×100 + urutan. Juga menjadi nomor FiDi pengurus (Urutan 101 → DKI-101), jadi harus unik.">
            <input id="sort_order" name="sort_order" type="number" min={0} step={1} className={inputClass} defaultValue={initial?.sort_order ?? nextOrder} />
          </FormField>
        </div>
      </div>
      <SubmitRow pending={pending} cancelHref="/admin/pengurus" error={state?.error} />
    </form>
  );
}
