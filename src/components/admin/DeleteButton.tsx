"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { buttonClass } from "@/components/admin/ui";

export default function DeleteButton({ label, action }: { label: string; action: () => Promise<{ error?: string }> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        title="Hapus"
        className={buttonClass("danger", "sm")}
        onClick={() => {
          if (!window.confirm(`Hapus "${label}"?\nTindakan ini tidak bisa dibatalkan.`)) return;
          setError(null);
          start(async () => {
            const res = await action();
            if (res.error) setError(res.error);
            else router.refresh();
          });
        }}
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
        Hapus
      </button>
      {error ? <span className="text-[11px] text-red-600">{error}</span> : null}
    </span>
  );
}
