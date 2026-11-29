"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export default function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <span className="w-20 shrink-0 text-[12px] text-slate-500">{label}</span>
      <code className="min-w-0 flex-1 truncate rounded border border-slate-200 bg-white px-2 py-1 font-mono text-[12.5px] text-slate-800">{value}</code>
      <button
        type="button"
        onClick={async () => {
          try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
        }}
        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        aria-label={`Salin ${label}`}
      >
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
