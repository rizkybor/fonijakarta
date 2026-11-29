"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { textareaClass } from "@/components/admin/ui";
import SubmitRow from "@/components/admin/SubmitRow";
import type { KlubNameState } from "@/app/(admin)/admin/(dashboard)/klub-saya/actions";

export default function KlubNameForm({
  action,
  initialName,
}: {
  action: (prev: KlubNameState, formData: FormData) => Promise<KlubNameState>;
  initialName: string;
}) {
  const [state, formAction, pending] = useActionState<KlubNameState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="max-w-2xl space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
        <FormField required label="Nama klub" htmlFor="name" error={fe.name}>
          <input id="name" name="name" className={inputClass} defaultValue={initialName} required />
        </FormField>
        <FormField label="Catatan untuk peninjau" htmlFor="note" error={fe.note} hint="Opsional. Alasan perubahan.">
          <textarea id="note" name="note" rows={3} className={textareaClass} />
        </FormField>
      </div>
      <SubmitRow pending={pending} cancelHref="/admin/klub-saya" error={state?.error} label="Ajukan perubahan" />
    </form>
  );
}
