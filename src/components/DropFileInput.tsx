"use client";

import { useRef, useState } from "react";
import { FileUp, X } from "lucide-react";
import { useFileDrop } from "@/components/admin/useFileDrop";

const fmt = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(2)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

/** Cocokkan berkas dengan atribut accept ("image/png,.pdf,image/*"). */
function accepts(file: File, accept?: string) {
  if (!accept) return true;
  const name = file.name.toLowerCase();
  return accept.split(",").map((a) => a.trim().toLowerCase()).filter(Boolean).some((a) =>
    a.startsWith(".") ? name.endsWith(a) : a.endsWith("/*") ? file.type.startsWith(a.slice(0, -1)) : file.type === a);
}

/**
 * Input berkas bawaan form (ikut terkirim bersama form) dengan area klik/seret.
 * Berkas yang diseret dimasukkan ke input asli lewat DataTransfer, jadi server action tidak berubah.
 */
export default function DropFileInput({
  name, accept, required, hint, size = "md", ariaLabel,
}: {
  name: string;
  accept?: string;
  required?: boolean;
  /** Teks kecil di bawah judul, mis. "PDF/JPG/PNG maks 1,5 MB". */
  hint?: string;
  size?: "sm" | "md";
  ariaLabel?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  function put(files: File[]) {
    const f = files[0];
    if (!f || !input.current) return;
    if (!accepts(f, accept)) { setError(`${f.name}: format tidak didukung.`); return; }
    const dt = new DataTransfer();
    dt.items.add(f);
    input.current.files = dt.files;
    setError(null);
    setFile(f);
  }
  function clear() {
    if (input.current) input.current.value = "";
    setFile(null);
  }
  const { dragging, dropProps } = useFileDrop(put);
  const pad = size === "sm" ? "px-3 py-2" : "px-4 py-3.5";

  return (
    <div className="mt-1 space-y-1">
      <label
        {...dropProps}
        className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border border-dashed text-left font-normal transition-colors ${pad} ${dragging ? "border-foni-navy bg-foni-navy/5 ring-2 ring-foni-navy/15" : file ? "border-emerald-300 bg-emerald-50/60" : "border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-slate-100"}`}
      >
        <FileUp className={`h-5 w-5 shrink-0 ${dragging ? "text-foni-navy" : file ? "text-emerald-600" : "text-slate-400"}`} />
        <span className="min-w-0 flex-1">
          {file ? (
            <span className="block truncate text-[13px] font-semibold text-slate-800">{file.name} <span className="font-normal text-slate-400">· {fmt(file.size)}</span></span>
          ) : (
            <span className="block text-[13px] font-semibold text-slate-700">{dragging ? "Lepaskan untuk memilih berkas" : <>Seret berkas ke sini atau <span className="text-foni-navy underline underline-offset-2">pilih</span></>}</span>
          )}
          {hint && !file ? <span className="block text-[11.5px] text-slate-400">{hint}</span> : null}
        </span>
        <input
          ref={input}
          type="file"
          name={name}
          accept={accept}
          required={required}
          aria-label={ariaLabel}
          className="sr-only"
          onChange={(e) => { setError(null); setFile(e.target.files?.[0] ?? null); }}
        />
      </label>
      {file ? <button type="button" onClick={clear} className="inline-flex items-center gap-1 text-[12px] text-slate-500 hover:text-red-600"><X className="h-3 w-3" /> Batalkan berkas</button> : null}
      {error ? <p className="text-[12px] text-red-600">{error}</p> : null}
    </div>
  );
}
