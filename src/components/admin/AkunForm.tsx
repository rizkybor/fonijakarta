"use client";

import { useActionState, useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { Button, Notice, selectClass } from "@/components/admin/ui";
import CopyField from "@/components/admin/CopyField";
import { REGIONS } from "@/lib/regions";
import { ASSIGNABLE_ROLES, ROLE_LABELS, type Role } from "@/lib/auth/roles";
import type { AkunFormState } from "@/app/(admin)/admin/(dashboard)/akun/actions";

export default function AkunForm({
  action,
  klubs,
  defaultKlubId,
  takenRegions = [],
  takenKlubIds = [],
  roles = ASSIGNABLE_ROLES,
  description,
}: {
  action: (prev: AkunFormState, formData: FormData) => Promise<AkunFormState>;
  klubs: { id: string; name: string; region: string; email?: string | null }[];
  /** Prefill: langsung peran Pengurus Klub untuk klub ini (dari daftar Klub & atlet). */
  defaultKlubId?: string;
  /** Wilayah yang sudah punya akun Pengurus Cabang (satu wilayah satu akun). */
  takenRegions?: string[];
  /** Klub yang sudah punya akun Pengurus Klub (satu klub satu akun). */
  takenKlubIds?: string[];
  /** Peran yang boleh dipilih (Pengurus Cabang: hanya Pengurus Klub). */
  roles?: readonly Role[];
  description?: string;
}) {
  const [state, formAction, pending] = useActionState<AkunFormState, FormData>(action, undefined);
  const [role, setRole] = useState<string>(defaultKlubId || !roles.includes("cabang") ? (roles.includes("klub") ? "klub" : roles[0]) : "cabang");
  const klubEmail = (id: string) => klubs.find((k) => k.id === id)?.email?.trim() ?? "";
  const [klubId, setKlubId] = useState<string>(defaultKlubId ?? "");
  // Email terisi otomatis dari profil klub; autoEmail = nilai terakhir yang diisi otomatis.
  // Bila pengguna mengetik email sendiri, memilih klub lain tidak menimpanya.
  const [email, setEmail] = useState<string>(defaultKlubId ? klubEmail(defaultKlubId) : "");
  const [autoEmail, setAutoEmail] = useState<string>(defaultKlubId ? klubEmail(defaultKlubId) : "");
  const applyKlub = (id: string) => {
    const next = klubEmail(id);
    if (email.trim() === "" || email === autoEmail) setEmail(next);
    setAutoEmail(next);
  };
  const selectedEmail = role === "klub" && klubId ? klubEmail(klubId) : "";
  const emailHint = role !== "klub" || !klubId ? undefined
    : !selectedEmail ? "Klub ini belum mencantumkan email di profilnya. Isi email pengurus klub secara manual."
    : email === selectedEmail ? "Diisi otomatis dari email profil klub. Boleh diubah bila akun memakai email lain."
    : "Berbeda dari email profil klub; email yang Anda isi yang akan dipakai.";
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="h-fit space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div>
        <h2 className="text-[14px] font-semibold text-slate-900">Buat akun</h2>
        <p className="mt-0.5 text-[12.5px] text-slate-500">
          {description ?? "User dibuat langsung di Supabase Auth dengan email terkonfirmasi. Jika email sudah ada, hanya perannya yang diperbarui."}
        </p>
      </div>

      <FormField label="Email" htmlFor="email" error={fe.email} hint={emailHint} required>
        <input id="email" name="email" type="email" autoComplete="off" className={inputClass} required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={role === "klub" ? "Pilih klub untuk mengisi otomatis, atau ketik manual" : undefined} />
      </FormField>
      <FormField label="Kata sandi" htmlFor="password" error={fe.password} hint="Kosongkan untuk dibuat otomatis. Ditampilkan sekali setelah disimpan.">
        <input id="password" name="password" type="text" autoComplete="new-password" minLength={8} className={inputClass} placeholder="Otomatis" />
      </FormField>
      <FormField label="Peran" htmlFor="role" error={fe.role} required>
        <select id="role" name="role" className={selectClass} value={role} onChange={(e) => { setRole(e.target.value); if (e.target.value === "klub" && klubId) applyKlub(klubId); }}>
          {roles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
      </FormField>
      {role === "cabang" ? (
        <FormField label="Wilayah" htmlFor="region" error={fe.region} hint="Satu wilayah satu akun Pengurus Cabang. Wilayah yang sudah punya akun tidak bisa dipilih." required>
          <select id="region" name="region" className={selectClass} defaultValue={REGIONS.find((r) => !takenRegions.includes(r)) ?? "Jakarta Pusat"}>
            {REGIONS.map((r) => <option key={r} value={r} disabled={takenRegions.includes(r)}>{r}{takenRegions.includes(r) ? " (sudah punya akun)" : ""}</option>)}
          </select>
        </FormField>
      ) : null}
      {role === "klub" ? (
        <FormField label="Klub" htmlFor="klub_id" error={fe.klub_id} hint="Satu akun per klub." required>
          <select id="klub_id" name="klub_id" className={selectClass} value={klubId} onChange={(e) => { setKlubId(e.target.value); applyKlub(e.target.value); }} required>
            <option value="">Pilih klub…</option>
            {klubs.map((k) => <option key={k.id} value={k.id} disabled={takenKlubIds.includes(k.id)}>{k.name} ({k.region}){takenKlubIds.includes(k.id) ? " · sudah punya akun" : ""}</option>)}
          </select>
        </FormField>
      ) : null}

      {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
      {state?.ok ? (
        <div className="space-y-2 rounded-md border border-emerald-200 bg-emerald-50 p-3">
          <p className="text-[13px] text-emerald-800">
            {state.created ? "Akun dibuat." : "Email sudah ada di Auth, peran diperbarui."} Bagikan kredensial ini sekarang, kata sandi tidak ditampilkan lagi.
          </p>
          <CopyField label="Email" value={state.email ?? ""} />
          {state.password ? <CopyField label="Kata sandi" value={state.password} /> : null}
        </div>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Simpan akun
      </Button>
    </form>
  );
}
