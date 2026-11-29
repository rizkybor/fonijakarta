"use client";

import { useActionState, useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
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
    <form action={formAction} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
      <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest">Tetapkan peran</h2>
      <p className="text-xs text-slate-500">
        User harus sudah ada di Supabase Auth (Dashboard, Authentication, Invite user). Form ini hanya menetapkan perannya.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <FormField label="Email" htmlFor="email" error={fe.email}>
          <input id="email" name="email" type="email" className={inputClass} required />
        </FormField>
        <FormField label="Peran" htmlFor="role" error={fe.role}>
          <select id="role" name="role" className={inputClass} value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
        </FormField>
        {role === "cabang" ? (
          <FormField label="Wilayah" htmlFor="region" error={fe.region}>
            <select id="region" name="region" className={inputClass} defaultValue="Jakarta Pusat">
              {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </FormField>
        ) : null}
        {role === "klub" ? (
          <FormField label="Klub" htmlFor="klub_id" error={fe.klub_id} hint="Satu akun per klub.">
            <select id="klub_id" name="klub_id" className={inputClass} defaultValue="">
              <option value="">Pilih klub...</option>
              {klubs.map((k) => <option key={k.id} value={k.id}>{k.name} ({k.region})</option>)}
            </select>
          </FormField>
        ) : null}
      </div>

      {state?.error ? <p role="alert" className="text-sm font-medium text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{state.error}</p> : null}
      {ok ? <p className="text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3">Peran tersimpan.</p> : null}

      <button type="submit" disabled={pending} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust disabled:opacity-60">
        {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />} Simpan peran
      </button>
    </form>
  );
}
