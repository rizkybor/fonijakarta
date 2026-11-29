"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound, Loader2 } from "lucide-react";
import { Button, Notice } from "@/components/admin/ui";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { approveClubAccount } from "@/app/(admin)/admin/(dashboard)/pengajuan/actions";

/** Tombol "Setujui & buat akun" untuk permohonan akun klub; sandi ditampilkan sekali. */
export default function ClubAccountApprove({ id, email, klubName }: { id: string; email: string; klubName: string }) {
  const router = useRouter();
  const ask = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ email: string; password?: string; existed?: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  const approve = async () => {
    const ok = await ask({ title: "Setujui & buat akun klub?", description: <>Akun Pengurus Klub <b>{klubName}</b> dibuat untuk <b>{email}</b>. Sandi awal ditampilkan sekali setelah ini; teruskan ke pengurus klub atau cabang pengaju.</>, confirmLabel: "Ya, buat akun" });
    if (!ok) return;
    setError(null);
    start(async () => {
      const r = await approveClubAccount(id);
      if (r.error) setError(r.error); else { setResult({ email: r.email!, password: r.password, existed: r.existed }); router.refresh(); }
    });
  };
  const copy = async () => { if (!result) return; await navigator.clipboard.writeText(`Email: ${result.email}\nSandi: ${result.password ?? "(sandi lama)"}\nMasuk: ${window.location.origin}/admin/login`); setCopied(true); setTimeout(() => setCopied(false), 2000); };

  if (result) {
    return (
      <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
        <div className="flex items-center gap-2 text-[13.5px] font-bold text-emerald-800"><Check className="h-4 w-4" /> Akun klub {result.existed ? "ditautkan" : "dibuat"}</div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
          <dt className="text-slate-500">Email</dt><dd className="font-medium text-slate-900">{result.email}</dd>
          <dt className="text-slate-500">Sandi awal</dt><dd className="font-mono font-semibold text-slate-900">{result.password ?? "Email sudah terdaftar; sandi lama tetap berlaku."}</dd>
        </dl>
        <p className="text-[12px] text-emerald-900/80">Sandi hanya ditampilkan sekali. Salin dan kirim ke pengurus klub (atau cabang pengaju). Superadmin bisa mereset sandi dari menu Akun bila hilang.</p>
        <Button type="button" size="sm" variant="secondary" onClick={copy}>{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? "Tersalin" : "Salin email & sandi"}</Button>
      </div>
    );
  }
  return (
    <div className="space-y-3 rounded-lg border border-foni-navy/20 bg-foni-navy/[0.04] p-4">
      <div>
        <h2 className="text-[13.5px] font-bold text-foni-navy">Setujui & buat akun</h2>
        <p className="text-[12.5px] text-slate-600">Membuat akun Pengurus Klub <b>{klubName}</b> dengan email <b>{email}</b> dan sandi acak, lalu menandai pengajuan disetujui.</p>
      </div>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button type="button" size="sm" disabled={pending} onClick={approve}>{pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />} Setujui & buat akun</Button>
    </div>
  );
}
