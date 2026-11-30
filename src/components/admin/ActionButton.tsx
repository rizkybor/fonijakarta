"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { buttonClass } from "@/components/admin/ui";
import { useConfirm } from "@/components/admin/ConfirmDialog";

export default function ActionButton({
  action,
  confirm,
  prompt,
  title,
  confirmLabel,
  variant = "ghost",
  children,
}: {
  action: (note?: string) => Promise<{ error?: string }>;
  /** Teks konfirmasi; bila diisi, modal konfirmasi tampil dulu. */
  confirm?: string;
  /** Label input catatan; bila diisi, modal meminta teks dan mengirimkannya ke action. */
  prompt?: string;
  title?: string;
  confirmLabel?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  children: ReactNode;
}) {
  const router = useRouter();
  const ask = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        className={buttonClass(variant, "sm")}
        onClick={async () => {
          let note: string | undefined;
          const tone = variant === "danger" ? "danger" : "primary";
          if (prompt) {
            const v = await ask({ title: title ?? "Konfirmasi", description: confirm, input: { label: prompt, multiline: true }, confirmLabel: confirmLabel ?? "Kirim", tone });
            if (v === null) return;
            note = typeof v === "string" ? v : "";
          } else if (confirm) {
            const ok = await ask({ title: title ?? "Konfirmasi", description: confirm, confirmLabel: confirmLabel ?? "Ya, lanjutkan", tone });
            if (!ok) return;
          }
          setError(null);
          start(async () => {
            const res = await action(note);
            if (res.error) setError(res.error);
            // UI sudah diperbarui oleh revalidatePath di server action; penyegaran tambahan di latar belakang
            else setTimeout(() => router.refresh(), 0);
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
