"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw, X } from "lucide-react";
import { Button, Notice, textareaClass } from "@/components/admin/ui";
import { reviewSubmission } from "@/app/(admin)/admin/(dashboard)/pengajuan/actions";
import { useConfirm } from "@/components/admin/ConfirmDialog";

export default function ReviewBox({ id, hideApprove = false }: { id: string; hideApprove?: boolean }) {
  const router = useRouter();
  const ask = useConfirm();
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const decide = async (decision: "approved" | "rejected" | "revision") => {
    if ((decision === "rejected" || decision === "revision") && !note.trim()) return setError("Catatan wajib diisi untuk penolakan atau permintaan perbaikan.");
    const ok = await ask(
      decision === "approved"
        ? { title: "Setujui pengajuan?", description: "Pengaju akan menerima notifikasi persetujuan.", confirmLabel: "Ya, setujui" }
        : decision === "rejected"
          ? { title: "Tolak pengajuan?", description: <>Catatan Anda dikirim ke pengaju: <span className="italic">“{note.trim()}”</span></>, confirmLabel: "Ya, tolak", tone: "danger" }
          : { title: "Minta perbaikan?", description: <>Pengaju diminta memperbaiki dengan catatan: <span className="italic">“{note.trim()}”</span></>, confirmLabel: "Kirim permintaan", tone: "warning" },
    );
    if (!ok) return;
    setError(null);
    start(async () => {
      const r = await reviewSubmission(id, decision, note);
      if (r.error) setError(r.error); else setTimeout(() => router.refresh(), 0);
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
        {hideApprove ? null : <Button type="button" size="sm" disabled={pending} onClick={() => decide("approved")}>{pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Setujui</Button>}
        <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={() => decide("revision")}><RotateCcw className="h-3.5 w-3.5" /> Minta perbaikan</Button>
        <Button type="button" size="sm" variant="danger" disabled={pending} onClick={() => decide("rejected")}><X className="h-3.5 w-3.5" /> Tolak</Button>
      </div>
    </div>
  );
}
