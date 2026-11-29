"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { buttonClass } from "@/components/admin/ui";
import { useConfirm } from "@/components/admin/ConfirmDialog";

export default function DeleteButton({ label, action }: { label: string; action: () => Promise<{ error?: string }> }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        title="Hapus"
        className={buttonClass("danger", "sm")}
        onClick={async () => {
          const ok = await confirm({ title: "Hapus data?", description: <>Anda akan menghapus <span className="font-semibold text-slate-900">{label}</span>. Tindakan ini tidak bisa dibatalkan.</>, confirmLabel: "Ya, hapus", tone: "danger" });
          if (!ok) return;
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
