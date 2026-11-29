"use client";

import { useActionState, useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { Button, Notice } from "@/components/admin/ui";
import FormField, { inputClass } from "@/components/admin/FormField";
import { selectClass } from "@/components/admin/ui";
import { REGIONS } from "@/lib/regions";
import { ROLES, ROLE_LABELS } from "@/lib/auth/roles";
import type { AkunFormState } from "@/app/(admin)/admin/(dashboard)/akun/actions";

export default function AkunForm({
  action,
  klubs,
}: {
  action: (prev: AkunFormState, formData: FormData) => Promise<AkunFormState>;
  klubs: { id: string; name: string; region: string }[];
}) {
  const [state, formAction, pending] = useActionState<AkunFormState, FormData>(action, undefined);
  const [role, setRole] = useState<string>("cabang");
  const fe = state?.fieldErrors ?? {};
  const ok = Boolean(state?.ok);

  return (
    <form action={formAction} className="h-fit rounded-lg border border-slate-200 bg-white p-5 space-y-4">
      <h2 className="text-[13px] font-semibold text-slate-900">Tetapkan peran</h2>
      <p className="text-[12.5px] text-slate-500">
        User harus sudah ada di Supabase Auth (Dashboard, Authentication, Invite user). Form ini hanya menetapkan perannya.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <FormField required label="Email" htmlFor="email" error={fe.email}>
          <input id="email" name="email" type="email" className={inputClass} required />
        </FormField>
        <FormField label="Peran" htmlFor="role" error={fe.role}>
          <select id="role" name="role" className={selectClass} value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
        </FormField>
        {role === "cabang" ? (
          <FormField label="Wilayah" htmlFor="region" error={fe.region}>
            <select id="region" name="region" className={selectClass} defaultValue="Jakarta Pusat">
              {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </FormField>
        ) : null}
        {role === "klub" ? (
          <FormField label="Klub" htmlFor="klub_id" error={fe.klub_id} hint="Satu akun per klub.">
            <select id="klub_id" name="klub_id" className={selectClass} defaultValue="">
              <option value="">Pilih klub...</option>
              {klubs.map((k) => <option key={k.id} value={k.id}>{k.name} ({k.region})</option>)}
            </select>
          </FormField>
        ) : null}
      </div>

      {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
      {ok ? <Notice tone="success">Peran tersimpan.</Notice> : null}

      <Button type="submit" disabled={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Simpan peran</Button>
    </form>
  );
}
