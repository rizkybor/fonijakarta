"use client";

import { useState, useTransition } from "react";
import { KeyRound, Loader2 } from "lucide-react";
import { buttonClass } from "@/components/admin/ui";
import CopyField from "@/components/admin/CopyField";
import { useConfirm } from "@/components/admin/ConfirmDialog";

export default function ResetPasswordButton({
  email,
  action,
}: {
  email: string;
  action: (newPassword?: string) => Promise<{ error?: string; password?: string }>;
}) {
  const ask = useConfirm();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ error?: string; password?: string } | null>(null);

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        className={buttonClass("ghost", "sm")}
        onClick={async () => {
          const v = await ask({ title: "Reset kata sandi", description: <>Untuk akun <span className="font-semibold text-slate-900">{email}</span>. Kosongkan untuk dibuat otomatis.</>, input: { label: "Kata sandi baru", placeholder: "Minimal 8 karakter, atau kosongkan" }, confirmLabel: "Reset sandi" });
          if (v === null) return;
          setResult(null);
          start(async () => setResult(await action(typeof v === "string" ? v : "")));
        }}
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />} Reset sandi
      </button>
      {result?.error ? <span className="text-[11px] text-red-600">{result.error}</span> : null}
      {result?.password ? (
        <span className="w-64 rounded-md border border-emerald-200 bg-emerald-50 p-2 text-left">
          <span className="mb-1 block text-[11.5px] text-emerald-800">Sandi baru, tampil sekali:</span>
          <CopyField label="Sandi" value={result.password} />
        </span>
      ) : null}
    </span>
  );
}
