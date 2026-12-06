"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, CheckCircle2, ExternalLink, Link2, Loader2, TriangleAlert } from "lucide-react";
import { restoreKasLinksNow, syncKasNow } from "@/app/(admin)/admin/(dashboard)/bendahara/actions";

type Status = { ok: boolean | null; at: string | null; error: string | null; rows: number; pulled?: { inserted: number; updated: number; deleted: number } };
const when = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB";

export default function KasSyncPanel({ status, sheetUrl, configured, serviceEmail }: { status: Status; sheetUrl: string; configured: boolean; serviceEmail: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [copyUrl, setCopyUrl] = useState("");

  type R = { ok?: boolean; error?: string; rows?: number; inserted?: number; updated?: number; deleted?: number; restored?: number; withLink?: number };
  const run = (fn: () => Promise<R>, okText: (r: R) => string) =>
    start(async () => { const r = await fn(); setMsg(r.error ? { tone: "err", text: r.error } : { tone: "ok", text: okText(r) }); router.refresh(); });

  return (
    <div className="mb-5 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
      <div className="flex flex-wrap items-center gap-3">
        {!configured ? <TriangleAlert className="h-5 w-5 text-amber-500" /> : status.ok ? <CheckCircle2 className="h-5 w-5 text-emerald-500" /> : status.ok === false ? <TriangleAlert className="h-5 w-5 text-rose-500" /> : <ArrowLeftRight className="h-5 w-5 text-slate-400" />}
        <div className="min-w-0 flex-1 text-[13px]">
          <div className="font-semibold text-slate-800">Sinkron dua arah dengan Google Sheets: TABLE KAS - FONI DKI (Buku Kas Master)</div>
          <div className="text-slate-500">
            {!configured ? "Belum aktif: akun layanan Google belum diatur di server (lihat Panduan)."
              : status.at ? (status.ok ? `Terakhir berhasil ${when(status.at)} · ${status.rows} transaksi${status.pulled && (status.pulled.inserted || status.pulled.updated || status.pulled.deleted) ? ` · dari spreadsheet: ${status.pulled.inserted} baru, ${status.pulled.updated} diubah, ${status.pulled.deleted} dihapus` : ""}` : `Gagal ${when(status.at)}: ${status.error}`)
              : "Belum pernah disinkronkan."}
          </div>
          {configured && serviceEmail ? <div className="text-[11.5px] text-slate-400">Akun layanan: {serviceEmail} (harus Editor di spreadsheet)</div> : null}
        </div>
        <a href={sheetUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-[12.5px] font-semibold text-foni-navy hover:bg-slate-50"><ExternalLink className="h-3.5 w-3.5" /> Buka spreadsheet</a>
        <button type="button" disabled={pending || !configured} onClick={() => run(syncKasNow, (r) => `Sinkron selesai: ${r.rows ?? 0} transaksi. Dari spreadsheet: ${r.inserted ?? 0} baru, ${r.updated ?? 0} diubah, ${r.deleted ?? 0} dihapus.`)} className="inline-flex items-center gap-1.5 rounded-full bg-foni-navy px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-foni-navy/90 disabled:opacity-40">
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ArrowLeftRight className="h-3.5 w-3.5" />} Sinkronkan sekarang
        </button>
      </div>
      <p className="mt-2 text-[11.5px] text-slate-400">Boleh mencatat di SISDAT maupun langsung di spreadsheet (baris baru di bawah data). Jangan mengubah atau menghapus kolom tersembunyi K (ID SISDAT). Sinkron berjalan setiap kali menyimpan di SISDAT, saat halaman ini dibuka, dan lewat tombol di atas.</p>
      <details className="mt-2 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-[12.5px]">
        <summary className="cursor-pointer font-semibold text-slate-700"><Link2 className="mr-1 inline h-3.5 w-3.5" />Pulihkan tautan nota dari salinan spreadsheet</summary>
        <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-slate-600">
          <li>Di spreadsheet utama: <b>File → Riwayat versi → Lihat riwayat versi</b>, pilih versi <b>sebelum sinkron pertama</b> (tautan nota masih ada).</li>
          <li>Klik ⋮ pada versi itu → <b>Buat salinan</b>, lalu bagikan salinannya ke akun layanan{serviceEmail ? ` (${serviceEmail})` : ""} sebagai Pelihat/Editor.</li>
          <li>Tempel tautan salinan di bawah, klik <b>Pulihkan</b>. Hanya transaksi yang belum punya tautan yang diisi.</li>
        </ol>
        <div className="mt-2 flex flex-wrap gap-2">
          <input value={copyUrl} onChange={(e) => setCopyUrl(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" className="min-w-[260px] flex-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[12.5px] focus:border-foni-navy focus:outline-none" />
          <button type="button" disabled={pending || !configured || !copyUrl.trim()} onClick={() => run(() => restoreKasLinksNow(copyUrl), (r) => `${r.restored ?? 0} tautan nota dipulihkan (${r.withLink ?? 0} baris bertautan di salinan) dan spreadsheet utama diperbarui.`)} className="inline-flex items-center gap-1.5 rounded-full bg-foni-navy px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-foni-navy/90 disabled:opacity-40">
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />} Pulihkan
          </button>
        </div>
      </details>
      {msg ? <p className={`mt-2 text-[12.5px] ${msg.tone === "ok" ? "text-emerald-700" : "text-rose-600"}`}>{msg.text}</p> : null}
    </div>
  );
}
