"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import ImageUpload from "@/components/admin/ImageUpload";
import { textareaClass } from "@/components/admin/ui";
import { KlubContactFields, KlubOfficerFields } from "@/components/admin/KlubProfileFields";
import type { KlubPrivate, KlubRow } from "@/lib/validations/klub";
import type { KlubNameState } from "@/app/(admin)/admin/(dashboard)/klub-saya/actions";

export default function KlubNameForm({
  action,
  initial,
  privateInitial,
}: {
  action: (prev: KlubNameState, formData: FormData) => Promise<KlubNameState>;
  initial: { name: string; logo: string | null; banner: string | null } & Partial<KlubRow>;
  privateInitial?: Partial<KlubPrivate> | null;
}) {
  const [state, formAction, pending] = useActionState<KlubNameState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="max-w-2xl space-y-4">
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <FormField label="Nama klub" htmlFor="name" error={fe.name} required>
          <input id="name" name="name" className={inputClass} defaultValue={initial.name} required />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Logo klub" error={fe.logo} hint="Persegi, PNG/SVG transparan disarankan. Hapus gambar untuk mengosongkan.">
            <ImageUpload name="logo" folder="klub" aspect="square" defaultValue={initial.logo ?? ""} />
          </FormField>
          <FormField label="Banner klub" error={fe.banner} hint="Lanskap, disarankan 1600×600 px.">
            <ImageUpload name="banner" folder="klub" defaultValue={initial.banner ?? ""} />
          </FormField>
        </div>
      </div>
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <div><h2 className="text-[13.5px] font-bold text-foni-navy">Profil & kontak</h2><p className="text-[12.5px] text-slate-500">Opsional. Tampil di halaman klub situs setelah disetujui.</p></div>
        <KlubContactFields initial={initial} fe={fe as Record<string, string | undefined>} />
      </div>
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <div><h2 className="text-[13.5px] font-bold text-foni-navy">Susunan pengurus klub</h2><p className="text-[12.5px] text-slate-500">Opsional. Periode serta ketua, sekretaris, dan bendahara.</p></div>
        <KlubOfficerFields initial={initial} priv={privateInitial} fe={fe as Record<string, string | undefined>} />
      </div>
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <FormField label="Catatan untuk peninjau" htmlFor="note" error={fe.note} hint="Opsional. Alasan perubahan.">
          <textarea id="note" name="note" rows={3} className={textareaClass} />
        </FormField>
      </div>
      <SubmitRow pending={pending} cancelHref="/admin/klub-saya" error={state?.error} label="Ajukan perubahan" />
    </form>
  );
}
