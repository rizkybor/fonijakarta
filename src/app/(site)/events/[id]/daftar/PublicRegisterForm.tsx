"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import type { PublicRegisterState } from "./actions";

const field = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] focus:border-foni-navy focus:outline-none focus:ring-2 focus:ring-foni-navy/15";
const label = "block text-sm font-semibold text-slate-700";

export default function PublicRegisterForm({ action, paid, proofAccept, classes }: {
  action: (prev: PublicRegisterState, formData: FormData) => Promise<PublicRegisterState>;
  paid: boolean;
  proofAccept: string;
  classes: readonly string[];
}) {
  const [state, formAction, pending] = useActionState<PublicRegisterState, FormData>(action, undefined);
  const [started] = useState(() => String(Date.now()));
  const [origin, setOrigin] = useState(state?.fields?.origin_type ?? "sekolah");
  const v = state?.fields ?? {};

  if (state?.ok) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        <h2 className="mt-3 text-xl font-black text-slate-900">Pendaftaran terkirim</h2>
        <p className="mt-2 text-sm text-slate-600">
          Terima kasih, {state.ok.name}. Pendaftaran Anda <b>menunggu konfirmasi panitia</b>.
          {state.ok.mailed ? " Kami sudah mengirim email tanda terima; tiket dikirim lewat email setelah dikonfirmasi." : " Panitia akan menghubungi Anda melalui WhatsApp."}
        </p>
        {state.ok.code !== "-" ? <p className="mt-3 text-sm text-slate-600">Kode pendaftaran: <b className="font-mono text-base text-foni-navy">{state.ok.code}</b></p> : null}
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="t" value={started} />
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <label className={label}>Nama lengkap<input name="name" required maxLength={120} defaultValue={v.name} className={field} autoComplete="name" /></label>
      <div className="grid grid-cols-2 gap-4">
        <label className={label}>Jenis kelamin
          <select name="gender" required defaultValue={v.gender ?? ""} className={field}>
            <option value="" disabled>Pilih…</option><option value="L">Putra</option><option value="P">Putri</option>
          </select>
        </label>
        <label className={label}>Tahun lahir<input name="birth_year" required inputMode="numeric" maxLength={4} placeholder="mis. 2010" defaultValue={v.birth_year} className={field} /></label>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={label}>Nomor WhatsApp<input name="phone" required inputMode="tel" placeholder="0812xxxxxxx" defaultValue={v.phone} className={field} autoComplete="tel" /></label>
        <label className={label}>Email <span className="font-normal text-slate-400">(untuk tiket)</span><input name="email" type="email" maxLength={160} defaultValue={v.email} className={field} autoComplete="email" /></label>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={label}>Asal peserta
          <select name="origin_type" value={origin} onChange={(e) => setOrigin(e.target.value)} className={field}>
            <option value="sekolah">Sekolah / kampus / Sispala</option><option value="instansi">Instansi</option>
            <option value="komunitas">Komunitas</option><option value="perorangan">Perorangan</option>
          </select>
        </label>
        {origin !== "perorangan" ? (
          <label className={label}>Nama sekolah / instansi / komunitas<input name="origin_name" required maxLength={150} defaultValue={v.origin_name} className={field} /></label>
        ) : <div />}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className={label}>Kelas <span className="font-normal text-slate-400">(opsional)</span>
          <select name="class" defaultValue={v.class ?? ""} className={field}>
            <option value="">Belum tahu / ditentukan panitia</option>
            {classes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className={label}>Kontak darurat <span className="font-normal text-slate-400">(opsional)</span><input name="emergency" maxLength={150} placeholder="Nama & nomor" defaultValue={v.emergency} className={field} /></label>
      </div>
      {paid ? (
        <label className={label}>Bukti bayar <span className="font-normal text-slate-400">(opsional, PDF/JPG/PNG maks 1,5 MB)</span>
          <input type="file" name="proof" accept={proofAccept} className="mt-1 block w-full text-sm" />
        </label>
      ) : null}
      <label className="flex items-start gap-2.5 text-sm text-slate-600">
        <input type="checkbox" name="agree" required className="mt-0.5 h-4 w-4 accent-foni-navy" />
        <span>Saya setuju data ini dipakai panitia untuk keperluan event (tidak ditampilkan di situs).</span>
      </label>
      {state?.error ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{state.error}</p> : null}
      <button type="submit" disabled={pending} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-foni-navy px-8 py-4 text-sm font-bold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 sm:w-auto">
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Kirim pendaftaran
      </button>
    </form>
  );
}
