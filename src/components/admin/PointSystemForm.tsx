"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import { textareaClass } from "@/components/admin/ui";
import type { PointSystem } from "@/lib/points";
import type { PointSystemFormState } from "@/app/(admin)/admin/(dashboard)/sistem-poin/actions";

export default function PointSystemForm({
  action,
  initial,
}: {
  action: (prev: PointSystemFormState, formData: FormData) => Promise<PointSystemFormState>;
  initial?: PointSystem;
}) {
  const [state, formAction, pending] = useActionState<PointSystemFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="max-w-xl space-y-4">
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Nama tampil" htmlFor="name" error={fe.name} hint="Judul kolom di tabel, mis. NRE." required>
            <input id="name" name="name" className={inputClass} defaultValue={initial?.name} maxLength={30} required />
          </FormField>
          <FormField label="Kode" htmlFor="code" error={fe.code} hint="Huruf kecil/angka/_ , tidak bisa diubah setelah dipakai luas." required>
            <input id="code" name="code" className={`${inputClass} font-mono`} defaultValue={initial?.code} pattern="[a-z0-9_]{2,20}" required />
          </FormField>
        </div>
        <FormField label="Keterangan" htmlFor="description" error={fe.description} hint="Opsional, mis. National Ranking Event.">
          <textarea id="description" name="description" rows={2} className={textareaClass} defaultValue={initial?.description ?? ""} />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Urutan" htmlFor="sort_order" error={fe.sort_order} hint="Angka kecil tampil lebih dulu.">
            <input id="sort_order" name="sort_order" type="number" min={0} className={inputClass} defaultValue={initial?.sort_order ?? 0} />
          </FormField>
          <label className="flex items-center gap-2.5 self-end pb-2 text-[13.5px] text-slate-700">
            <input type="checkbox" name="is_active" defaultChecked={initial?.is_active ?? true} className="h-4 w-4 accent-foni-navy" />
            Aktif (tampil di situs dan form atlet)
          </label>
        </div>
      </div>
      <SubmitRow pending={pending} cancelHref="/admin/sistem-poin" error={state?.error} />
    </form>
  );
}
