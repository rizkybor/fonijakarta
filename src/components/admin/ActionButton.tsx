"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ActionButton({
  action,
  confirm,
  prompt,
  className,
  children,
}: {
  action: (note?: string) => Promise<{ error?: string }>;
  confirm?: string;
  /** Jika diisi, tampilkan prompt catatan dan kirim nilainya ke action. */
  prompt?: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold disabled:opacity-60", className)}
        onClick={() => {
          let note: string | undefined;
          if (prompt) {
            const v = window.prompt(prompt, "");
            if (v === null) return;
            note = v;
          } else if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            const res = await action(note);
            if (res.error) setError(res.error);
            else router.refresh();
          });
        }}
      >
        {pending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
        {children}
      </button>
      {error ? <span className="text-[11px] text-red-600">{error}</span> : null}
    </span>
  );
}
