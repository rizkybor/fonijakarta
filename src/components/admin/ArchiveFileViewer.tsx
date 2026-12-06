"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download, ExternalLink, FileImage, FileSpreadsheet, FileText, FileType2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { archiveFileUrl } from "@/app/(admin)/admin/(dashboard)/arsip/actions";

type F = { id?: string; path: string; name: string; size: number; mime: string };
const fmt = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(2)} MB` : `${Math.round(b / 1024)} KB`);
const kind = (m: string) => (m === "application/pdf" ? "pdf" : m.startsWith("image/") ? "image" : /sheet|excel/.test(m) ? "sheet" : "doc");
const Icon = ({ mime, className }: { mime: string; className?: string }) => {
  const k = kind(mime);
  const C = k === "pdf" ? FileType2 : k === "image" ? FileImage : k === "sheet" ? FileSpreadsheet : FileText;
  return <C className={className} />;
};

/**
 * Pratinjau berkas arsip: daftar di kiri, penampil di kanan. PDF & gambar tampil langsung (tautan 1 jam);
 * Word/Excel tidak dipratinjau (dokumen internal tidak dikirim ke layanan pihak ketiga), cukup Buka/Unduh.
 */
export default function ArchiveFileViewer({ files, urlAction = archiveFileUrl, note = "Tautan berkas bersifat sementara (1 jam) dan hanya untuk Pengurus Provinsi." }: { files: F[]; /** Server action pembuat tautan sementara (bawaan: berkas arsip). */ urlAction?: (path: string, download?: string) => Promise<{ url?: string; error?: string }>; note?: string }) {
  const [idx, setIdx] = useState(0);
  // Pratinjau disimpan per path; status muat/galat diturunkan dari path berkas yang sedang dipilih.
  const [preview, setPreview] = useState<{ path: string; url?: string; error?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cur = files[idx];
  const previewable = cur ? kind(cur.mime) === "pdf" || kind(cur.mime) === "image" : false;
  const ready = preview?.path === cur?.path ? preview : null;
  const loading = previewable && !ready;
  const url = ready?.url ?? null;
  const shownError = ready?.error ?? error;

  useEffect(() => {
    if (!cur || !previewable) return;
    let alive = true;
    urlAction(cur.path).then((r) => { if (alive) setPreview({ path: cur.path, url: r.url, error: r.url ? undefined : r.error ?? "Gagal memuat pratinjau." }); });
    return () => { alive = false; };
  }, [cur, previewable, urlAction]);

  const open = useCallback(async (f: F, download: boolean) => {
    const r = await urlAction(f.path, download ? f.name : undefined);
    if (!r.url) return setError(r.error ?? "Gagal membuka berkas.");
    if (download) { const a = document.createElement("a"); a.href = r.url; a.rel = "noopener"; a.click(); } else window.open(r.url, "_blank", "noopener");
  }, [urlAction]);

  if (!files.length) return <p className="px-4 py-6 text-[13px] text-slate-500">Belum ada berkas.</p>;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr]">
      <ul className="max-h-[640px] divide-y divide-slate-100 overflow-y-auto border-b border-slate-100 lg:border-b-0 lg:border-r">
        {files.map((f, i) => (
          <li key={f.path}>
            <button type="button" onClick={() => { setIdx(i); setError(null); }} className={cn("flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] transition-colors", i === idx ? "bg-foni-navy/[0.06] text-foni-navy" : "text-slate-700 hover:bg-slate-50")}>
              <span className="w-5 shrink-0 text-right text-[11.5px] tabular-nums text-slate-400">{i + 1}</span>
              <Icon mime={f.mime} className={cn("h-4 w-4 shrink-0", i === idx ? "text-foni-navy" : "text-slate-400")} />
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{f.name}</span><span className="text-[11.5px] text-slate-400">{fmt(f.size)}</span></span>
            </button>
          </li>
        ))}
      </ul>

      <div className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-2.5">
          <div className="min-w-0 flex-1 truncate text-[13px] font-semibold text-slate-800">{cur.name}</div>
          <span className="text-[12px] tabular-nums text-slate-400">{idx + 1} / {files.length}</span>
          <button type="button" onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Berkas sebelumnya"><ChevronLeft className="h-4 w-4" /></button>
          <button type="button" onClick={() => setIdx((i) => Math.min(files.length - 1, i + 1))} disabled={idx === files.length - 1} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30" aria-label="Berkas berikutnya"><ChevronRight className="h-4 w-4" /></button>
          <button type="button" onClick={() => open(cur, false)} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3 py-1.5 text-[12.5px] font-semibold text-foni-navy hover:bg-slate-50"><ExternalLink className="h-3.5 w-3.5" /> Buka</button>
          <button type="button" onClick={() => open(cur, true)} className="inline-flex items-center gap-1.5 rounded-full bg-foni-navy px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-foni-navy/90"><Download className="h-3.5 w-3.5" /> Unduh</button>
        </div>
        <div className="flex min-h-[420px] flex-1 items-center justify-center bg-slate-50 p-3 lg:min-h-[600px]">
          {loading ? <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            : shownError ? <p className="text-[13px] text-red-600">{shownError}</p>
            : url && kind(cur.mime) === "pdf" ? <iframe src={url} title={cur.name} className="h-[600px] w-full rounded-md border border-slate-200 bg-white" />
            : url && kind(cur.mime) === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt={cur.name} className="max-h-[600px] max-w-full rounded-md border border-slate-200 bg-white object-contain shadow-sm" />
            ) : (
              <div className="text-center">
                <Icon mime={cur.mime} className="mx-auto mb-3 h-12 w-12 text-slate-300" />
                <p className="text-[13.5px] font-semibold text-slate-700">Pratinjau tidak tersedia untuk {kind(cur.mime) === "sheet" ? "Excel" : "Word"}</p>
                <p className="mt-1 text-[12.5px] text-slate-500">Unduh atau buka berkas untuk melihat isinya.</p>
              </div>
            )}
        </div>
        <p className="border-t border-slate-100 px-4 py-2 text-[11.5px] text-slate-400">{note}</p>
      </div>
    </div>
  );
}
