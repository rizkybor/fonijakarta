"use client";

import { useState, useTransition } from "react";
import { Download, FileText, Loader2 } from "lucide-react";
import { signedFileUrl } from "@/app/(admin)/admin/(dashboard)/pengajuan/actions";

const fmt = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(2)} MB` : `${Math.round(b / 1024)} KB`);

export default function FileLink({ path, name, size }: { path: string; name: string; size: number }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => {
        const r = await signedFileUrl(path);
        if (r.url) window.open(r.url, "_blank", "noopener"); else setError(r.error ?? "Gagal");
      })}
      className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[13px] text-slate-800 hover:bg-foni-navy/[0.05]"
    >
      <FileText className="h-4 w-4 shrink-0 text-slate-400" />
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <span className="shrink-0 tabular-nums text-slate-400">{fmt(size)}</span>
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" /> : <Download className="h-3.5 w-3.5 text-slate-400" />}
      {error ? <span className="text-[11px] text-red-600">{error}</span> : null}
    </button>
  );
}
