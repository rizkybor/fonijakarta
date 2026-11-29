"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { buttonClass } from "@/components/admin/ui";

export default function ActionButton({
  action,
  confirm,
  prompt,
  variant = "ghost",
  children,
}: {
  action: (note?: string) => Promise<{ error?: string }>;
  confirm?: string;
  prompt?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        className={buttonClass(variant, "sm")}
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
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        {children}
      </button>
      {error ? <span className="text-[11px] text-red-600">{error}</span> : null}
    </span>
  );
}
