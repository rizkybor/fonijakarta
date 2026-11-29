"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw, X } from "lucide-react";
import { Button, Notice, textareaClass } from "@/components/admin/ui";
import { reviewSubmission } from "@/app/(admin)/admin/(dashboard)/pengajuan/actions";

export default function ReviewBox({ id }: { id: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const decide = (decision: "approved" | "rejected" | "revision") => {
    if ((decision === "rejected" || decision === "revision") && !note.trim()) return setError("Catatan wajib diisi untuk penolakan atau permintaan perbaikan.");
    const msg = decision === "approved" ? "Setujui pengajuan ini?" : decision === "rejected" ? "Tolak pengajuan ini?" : "Kembalikan untuk diperbaiki?";
    if (!window.confirm(msg)) return;
    setError(null);
    start(async () => {
      const r = await reviewSubmission(id, decision, note);
      if (r.error) setError(r.error); else router.refresh();
    });
  };

  return (
    <div className="space-y-3 rounded-lg border border-foni-orange/40 bg-foni-orange/[0.06] p-4">
      <div>
        <h2 className="text-[13.5px] font-bold text-foni-navy">Tinjauan</h2>
        <p className="text-[12.5px] text-slate-600">Catatan dikirim ke pengaju sebagai notifikasi.</p>
      </div>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className={textareaClass} placeholder="Catatan untuk pengaju (wajib bila menolak atau minta perbaikan)" />
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={pending} onClick={() => decide("approved")}>{pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Setujui</Button>
        <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={() => decide("revision")}><RotateCcw className="h-3.5 w-3.5" /> Minta perbaikan</Button>
        <Button type="button" size="sm" variant="danger" disabled={pending} onClick={() => decide("rejected")}><X className="h-3.5 w-3.5" /> Tolak</Button>
      </div>
    </div>
  );
}
