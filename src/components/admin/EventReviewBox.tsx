"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { Button, Notice, textareaClass } from "@/components/admin/ui";
import { useConfirm } from "@/components/admin/ConfirmDialog";

/** Panel persetujuan event milik Cabang/Klub (atau hal lain yang diajukan, mis. fasilitas pendaftaran online). Pemilik menerima notifikasi. */
export default function EventReviewBox({ owner, review, title = "Persetujuan event", description, subject = "event ini", approveEffect, allowApprove = true }: {
  owner: string;
  review: (approve: boolean, note: string) => Promise<{ error?: string }>;
  title?: string;
  description?: string;
  /** Dipakai di dialog konfirmasi: "Setujui {subject}?" */
  subject?: string;
  approveEffect?: string;
  /** false = hanya tombol Tolak (mencabut yang sudah disetujui). */
  allowApprove?: boolean;
}) {
  const router = useRouter();
  const ask = useConfirm();
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const decide = async (approve: boolean) => {
    if (!approve && !note.trim()) return setError("Isi alasan penolakan agar penyelenggara bisa memperbaiki.");
    const ok = await ask(approve
      ? { title: `Setujui ${subject}?`, description: `${approveEffect ?? "Event langsung tayang di situs"} dan ${owner} menerima notifikasi.`, confirmLabel: "Ya, setujui" }
      : { title: `Tolak ${subject}?`, description: <>Alasan dikirim ke {owner}: <span className="italic">“{note.trim()}”</span></>, confirmLabel: "Tolak", tone: "warning" });
    if (!ok) return;
    setError(null);
    start(async () => { const r = await review(approve, note); if (r.error) setError(r.error); else setTimeout(() => router.refresh(), 0); });
  };
  return (
    <div className="space-y-3 rounded-lg border border-foni-orange/40 bg-foni-orange/[0.06] p-4">
      <div>
        <h2 className="text-[13.5px] font-bold text-foni-navy">{title}</h2>
        <p className="text-[12.5px] text-slate-600">Diajukan oleh {owner}. {description ?? "Periksa judul, tanggal, lokasi, deskripsi, poster, dan biaya sebelum menyetujui."}</p>
      </div>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={500} className={textareaClass} placeholder="Catatan untuk penyelenggara (wajib bila menolak)" />
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        {allowApprove ? <Button type="button" size="sm" disabled={pending} onClick={() => decide(true)}>{pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Setujui</Button> : null}
        <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={() => decide(false)}><X className="h-3.5 w-3.5" /> Tolak</Button>
      </div>
    </div>
  );
}
