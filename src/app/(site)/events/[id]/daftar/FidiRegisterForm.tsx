"use client";

import { useActionState, useState, useTransition } from "react";
import { CheckCircle2, Loader2, Search, Send } from "lucide-react";
import type { FidiCheckResult, FidiPreview, FidiRegisterState } from "./actions";
import DropFileInput from "@/components/DropFileInput";

const field = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] focus:border-foni-navy focus:outline-none focus:ring-2 focus:ring-foni-navy/15";
const label = "block text-sm font-semibold text-slate-700";

/** Jalur FiDi: atlet ber-FiDi aktif mendaftar dengan nomor FiDi + tanggal lahir; data diambil dari SISDAT. */
export default function FidiRegisterForm({ check, action, paid, proofAccept }: {
  check: (memberNo: string, birthDate: string) => Promise<FidiCheckResult>;
  action: (prev: FidiRegisterState, formData: FormData) => Promise<FidiRegisterState>;
  paid: boolean;
  proofAccept: string;
}) {
  const [state, formAction, pending] = useActionState<FidiRegisterState, FormData>(action, undefined);
  const [started] = useState(() => String(Date.now()));
  const [memberNo, setMemberNo] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [preview, setPreview] = useState<FidiPreview | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [checking, startCheck] = useTransition();

  if (state?.ok) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        <h2 className="mt-3 text-xl font-black text-slate-900">Pendaftaran terkirim</h2>
        <p className="mt-2 text-sm text-slate-600">
          Terima kasih, {state.ok.name}. Pendaftaran Anda <b>menunggu konfirmasi panitia</b>.
          {state.ok.mailed ? " Kami sudah mengirim email tanda terima; tiket dikirim lewat email setelah dikonfirmasi." : " Panitia akan menghubungi Anda melalui WhatsApp yang terdaftar di FiDi."}
        </p>
        {state.ok.code !== "-" ? <p className="mt-3 text-sm text-slate-600">Kode pendaftaran: <b className="font-mono text-base text-foni-navy">{state.ok.code}</b></p> : null}
      </div>
    );
  }

  const onCheck = () => {
    setCheckError(null);
    setPreview(null);
    startCheck(async () => {
      const res = await check(memberNo, birthDate);
      if (res.error) setCheckError(res.error);
      else if (res.preview) setPreview(res.preview);
    });
  };
  const reset = () => { setPreview(null); setCheckError(null); };

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="t" value={started} />
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={label}>Nomor FiDi
          <input name="member_no" required value={memberNo} onChange={(e) => { setMemberNo(e.target.value.toUpperCase()); reset(); }}
            placeholder="FIDI-A-P-00012" maxLength={24} autoComplete="off" spellCheck={false} className={`${field} font-mono`} />
        </label>
        <label className={label}>Tanggal lahir
          <input name="birth_date" type="date" required value={birthDate} onChange={(e) => { setBirthDate(e.target.value); reset(); }} className={field} />
        </label>
      </div>

      {!preview ? (
        <>
          {checkError ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{checkError}</p> : null}
          <button type="button" onClick={onCheck} disabled={checking || !memberNo.trim() || !birthDate}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-foni-navy px-8 py-4 text-sm font-bold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 sm:w-auto">
            {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} Cek data FiDi
          </button>
        </>
      ) : (
        <>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Data FiDi</div>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-slate-700">
              <dt className="text-slate-500">Nama</dt><dd className="font-semibold text-slate-900">{preview.name}</dd>
              <dt className="text-slate-500">Klub</dt><dd>{preview.klub ?? "-"}</dd>
              <dt className="text-slate-500">Kelas</dt><dd>{preview.className ?? "Ditentukan panitia"}</dd>
            </dl>
            <p className="mt-3 text-xs text-slate-500">Bukan Anda, atau datanya salah? Hubungi Pengurus Klub Anda untuk memperbarui data FiDi.</p>
          </div>
          {preview.already ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">{preview.name} sudah terdaftar di event ini.</p>
          ) : (
            <>
              <label className={label}>Email <span className="font-normal text-slate-400">(opsional, untuk tiket; kosongkan untuk memakai email di FiDi)</span>
                <input name="email" type="email" maxLength={160} className={field} autoComplete="email" />
              </label>
              {paid ? (
                <div className={label}>Bukti bayar <span className="font-normal text-slate-400">(opsional)</span>
                  <DropFileInput name="proof" accept={proofAccept} hint="PDF, JPG, atau PNG · maks 1,5 MB" ariaLabel="Bukti bayar" />
                </div>
              ) : null}
              <label className="flex items-start gap-2.5 text-sm text-slate-600">
                <input type="checkbox" name="agree" required className="mt-0.5 h-4 w-4 accent-foni-navy" />
                <span>Saya setuju data FiDi saya dipakai panitia untuk keperluan event ini.</span>
              </label>
              {state?.error ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{state.error}</p> : null}
              <button type="submit" disabled={pending} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-foni-navy px-8 py-4 text-sm font-bold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 sm:w-auto">
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Kirim pendaftaran
              </button>
            </>
          )}
        </>
      )}
    </form>
  );
}
