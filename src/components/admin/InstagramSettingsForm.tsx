"use client";

import { useActionState, useState, useTransition } from "react";
import { CheckCircle2, AlertTriangle, RefreshCw, Unplug } from "lucide-react";
import InstagramIcon from "@/components/icons/InstagramIcon";
import FormField, { inputClass } from "@/components/admin/FormField";
import { selectClass, textareaClass, Notice, buttonClass } from "@/components/admin/ui";
import { IG_COUNTS, type InstagramSettings } from "@/lib/instagramTypes";
import { connectInstagram, disconnectInstagram, refreshInstagramNow, saveInstagramSettings, type IgState } from "@/app/(admin)/admin/(dashboard)/beranda/actions";

/** Status koneksi tanpa token (token tidak pernah dikirim ke browser). */
export type IgStatus = { connected: boolean; username: string | null; expiresAt: string | null; refreshedAt: string | null; lastError: string | null; feedOk: boolean; daysLeft: number | null } | null;

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }) : "–");

export default function InstagramSettingsForm({ initial, status }: { initial: InstagramSettings; status: IgStatus }) {
  const [saveState, saveAction, saving] = useActionState<IgState, FormData>(saveInstagramSettings, undefined);
  const [connState, connAction, connecting] = useActionState<IgState, FormData>(connectInstagram, undefined);
  const [msg, setMsg] = useState<{ error?: string; ok?: string } | null>(null);
  const [busy, start] = useTransition();
  const [showConnect, setShowConnect] = useState(!status?.connected);
  const daysLeft = status?.daysLeft ?? null;

  return (
    <div className="space-y-5">
      {/* Status koneksi */}
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[linear-gradient(135deg,#fa7e1e,#d62976,#4f5bd5)] text-white"><InstagramIcon className="h-5 w-5" /></span>
            <div>
              <p className="text-[14px] font-semibold text-slate-900">
                {status?.connected ? <>Terhubung ke <span className="text-foni-navy">@{status.username}</span></> : "Belum terhubung"}
              </p>
              {status?.connected ? (
                <p className="mt-0.5 text-[12.5px] text-slate-500">
                  {status.expiresAt
                    ? <>Token berlaku sampai {fmt(status.expiresAt)}{daysLeft != null ? ` (${daysLeft} hari lagi)` : ""} · diperpanjang otomatis tiap minggu · terakhir {fmt(status.refreshedAt)}</>
                    : <>Token Business Login (EAA…) · masa berlaku diatur Meta · dihubungkan {fmt(status.refreshedAt)}</>}
                </p>
              ) : (
                <p className="mt-0.5 text-[12.5px] text-slate-500">Bagian Instagram di beranda disembunyikan sampai akun terhubung. Pratinjau di bawah memakai data contoh.</p>
              )}
            </div>
          </div>
          {status?.connected ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => start(async () => setMsg(await refreshInstagramNow()))} className={buttonClass("secondary", "sm")}><RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} /> Segarkan data</button>
              <button type="button" onClick={() => setShowConnect((v) => !v)} className={buttonClass("ghost", "sm")}>Ganti token</button>
              <button type="button" disabled={busy} onClick={() => { if (confirm("Putuskan koneksi Instagram? Bagian Instagram di beranda akan disembunyikan.")) start(async () => { const r = await disconnectInstagram(); setMsg(r.error ? r : { ok: "Koneksi Instagram diputus." }); }); }} className={buttonClass("ghost", "sm")}><Unplug className="h-3.5 w-3.5" /> Putuskan</button>
            </div>
          ) : null}
        </div>
        {status?.connected && !status.feedOk ? <div className="mt-3"><Notice tone="danger">Data Instagram gagal dimuat{status.lastError ? `: ${status.lastError}` : ""}. Coba Segarkan data atau ganti token.</Notice></div> : null}
        {status?.connected && daysLeft != null && daysLeft <= 10 ? <div className="mt-3"><Notice tone="warning">Token hampir kedaluwarsa. Klik Segarkan data untuk memperpanjang, atau ganti token.</Notice></div> : null}
        {msg?.error ? <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-red-600"><AlertTriangle className="h-3.5 w-3.5" />{msg.error}</p> : null}
        {msg?.ok ? <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />{msg.ok}</p> : null}

        {showConnect ? (
          <form action={connAction} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
            <FormField label="Access token Instagram" htmlFor="ig-token" error={connState?.error}
              hint="Dari developers.facebook.com → aplikasi Anda → Instagram → API setup → Generate access tokens (akun @foni_jakarta). Diawali IGAA… atau EAA…. Token disimpan di tabel privat server dan tidak pernah ditampilkan lagi.">
              <textarea id="ig-token" name="token" rows={3} className={`${textareaClass} font-mono text-[12px]`} placeholder="IGAA… / EAA…" autoComplete="off" spellCheck={false} required />
            </FormField>
            <FormField label="ID akun Instagram" htmlFor="ig-account"
              hint="Wajib bila token diawali EAA…. Angka di samping nama akun pada halaman API setup Meta (mis. 1784…). Kosongkan untuk token IGAA….">
              <input id="ig-account" name="account_id" inputMode="numeric" className={`${inputClass} font-mono`} placeholder="17841…" autoComplete="off" />
            </FormField>
            <div className="flex items-center gap-3">
              <button type="submit" disabled={connecting} className={buttonClass("primary", "sm")}>{connecting ? "Memeriksa…" : "Hubungkan"}</button>
              {connState?.ok ? <span className="flex items-center gap-1.5 text-[12.5px] text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />{connState.ok}</span> : null}
            </div>
          </form>
        ) : null}
      </div>

      {/* Pengaturan tampilan */}
      <form action={saveAction} className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <label className="flex items-center gap-2.5 text-[13.5px] font-medium text-slate-700">
          <input type="checkbox" name="enabled" defaultChecked={initial.enabled} className="h-4 w-4 accent-foni-navy" /> Tampilkan bagian Instagram di beranda
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Judul" htmlFor="ig-title"><input id="ig-title" name="title" className={inputClass} defaultValue={initial.title} maxLength={80} /></FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Jumlah postingan" htmlFor="ig-count">
              <select id="ig-count" name="count" className={selectClass} defaultValue={String(initial.count)}>{IG_COUNTS.map((n) => <option key={n} value={n}>{n}</option>)}</select>
            </FormField>
            <FormField label="Username" htmlFor="ig-handle" hint="Cadangan tautan Ikuti.">
              <input id="ig-handle" name="handle" className={inputClass} defaultValue={initial.handle} maxLength={30} />
            </FormField>
          </div>
        </div>
        <FormField label="Deskripsi singkat" htmlFor="ig-desc"><input id="ig-desc" name="description" className={inputClass} defaultValue={initial.description} maxLength={200} /></FormField>
        <div className="flex items-center gap-3">
          <button type="submit" disabled={saving} className={buttonClass("primary", "sm")}>{saving ? "Menyimpan…" : "Simpan pengaturan"}</button>
          {saveState?.error ? <span className="text-[12.5px] text-red-600">{saveState.error}</span> : null}
          {saveState?.ok ? <span className="flex items-center gap-1.5 text-[12.5px] text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" />{saveState.ok}</span> : null}
        </div>
      </form>
    </div>
  );
}
