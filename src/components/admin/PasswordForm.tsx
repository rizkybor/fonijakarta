"use client";

import { useActionState, useState } from "react";
import { Check, Eye, EyeOff, KeyRound } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { Button, Notice } from "@/components/admin/ui";
import { changePassword, type PasswordFormState } from "@/app/(admin)/admin/(dashboard)/sandi/actions";

function strength(pw: string): { label: string; score: number } {
  let s = 0;
  if (pw.length >= 8) s++; if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++; if (/\d/.test(pw)) s++; if (/[^A-Za-z0-9]/.test(pw)) s++;
  return { score: s, label: s <= 1 ? "Lemah" : s <= 3 ? "Cukup" : "Kuat" };
}

export default function PasswordForm({ email }: { email: string }) {
  const [state, formAction, pending] = useActionState<PasswordFormState, FormData>(changePassword, undefined);
  const [show, setShow] = useState(false);
  const [pw, setPw] = useState("");
  const fe = (state && "fieldErrors" in state ? state.fieldErrors : undefined) ?? {};
  const err = state && "error" in state ? state.error : undefined;
  const ok = state && "ok" in state && state.ok;
  const st = strength(pw);
  const type = show ? "text" : "password";

  if (ok) {
    return (
      <div className="max-w-md rounded-xl border border-emerald-200 bg-emerald-50 p-5">
        <div className="flex items-center gap-2 text-[14px] font-bold text-emerald-800"><Check className="h-4 w-4" /> Kata sandi berhasil diubah</div>
        <p className="mt-1 text-[13px] text-emerald-900/80">Gunakan kata sandi baru saat masuk berikutnya. Sesi di perangkat ini tetap aktif; perangkat lain yang masih masuk dengan akun ini otomatis dikeluarkan.</p>
      </div>
    );
  }
  return (
    <form action={formAction} autoComplete="off" className="max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
      <input type="hidden" name="username" value={email} autoComplete="username" readOnly />
      <FormField label="Kata sandi saat ini" htmlFor="current" error={fe.current} required>
        <input id="current" name="current" type={type} className={inputClass} autoComplete="current-password" required />
      </FormField>
      <FormField label="Kata sandi baru" htmlFor="password" error={fe.password} hint="Minimal 8 karakter, memuat huruf dan angka." required>
        <input id="password" name="password" type={type} className={inputClass} autoComplete="new-password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} />
        {pw ? (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex flex-1 gap-1" aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i <= st.score ? (st.score <= 1 ? "bg-red-400" : st.score <= 3 ? "bg-amber-400" : "bg-emerald-500") : "bg-slate-200"}`} />)}</div>
            <span className="text-[11.5px] text-slate-500">{st.label}</span>
          </div>
        ) : null}
      </FormField>
      <FormField label="Ulangi kata sandi baru" htmlFor="confirm" error={fe.confirm} required>
        <input id="confirm" name="confirm" type={type} className={inputClass} autoComplete="new-password" required />
      </FormField>
      <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-slate-600">
        <input type="checkbox" className="h-4 w-4 accent-foni-navy" checked={show} onChange={(e) => setShow(e.target.checked)} />
        {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} Tampilkan kata sandi
      </label>
      {err ? <Notice tone="danger">{err}</Notice> : null}
      <Button type="submit" disabled={pending}><KeyRound className="h-4 w-4" /> {pending ? "Menyimpan…" : "Ubah kata sandi"}</Button>
    </form>
  );
}
