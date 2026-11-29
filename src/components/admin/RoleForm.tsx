"use client";

import { useActionState, useState } from "react";
import FormField from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import { Notice, selectClass } from "@/components/admin/ui";
import { REGIONS } from "@/lib/regions";
import { ASSIGNABLE_ROLES, ROLE_LABELS } from "@/lib/auth/roles";
import type { RoleFormState } from "@/app/(admin)/admin/(dashboard)/akun/actions";

export default function RoleForm({
  action,
  initial,
  klubs,
}: {
  action: (prev: RoleFormState, formData: FormData) => Promise<RoleFormState>;
  initial: { role: string; region: string | null; klub_id: string | null };
  klubs: { id: string; name: string; region: string }[];
}) {
  const [state, formAction, pending] = useActionState<RoleFormState, FormData>(action, undefined);
  const [role, setRole] = useState(initial.role);
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="max-w-xl space-y-4">
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <FormField label="Peran" htmlFor="role" error={fe.role} required>
          <select id="role" name="role" className={selectClass} value={role} onChange={(e) => setRole(e.target.value)}>
            {ASSIGNABLE_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
        </FormField>
        {role === "cabang" ? (
          <FormField label="Wilayah" htmlFor="region" error={fe.region} required>
            <select id="region" name="region" className={selectClass} defaultValue={initial.region ?? "Jakarta Pusat"}>
              {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </FormField>
        ) : null}
        {role === "klub" ? (
          <FormField label="Klub" htmlFor="klub_id" error={fe.klub_id} hint="Satu akun per klub." required>
            <select id="klub_id" name="klub_id" className={selectClass} defaultValue={initial.klub_id ?? ""} required>
              <option value="">Pilih klub…</option>
              {klubs.map((k) => <option key={k.id} value={k.id}>{k.name} ({k.region})</option>)}
            </select>
          </FormField>
        ) : null}
        {state?.ok ? <Notice tone="success">Peran tersimpan.</Notice> : null}
      </div>
      <SubmitRow pending={pending} cancelHref="/admin/akun" error={state?.error} />
    </form>
  );
}
