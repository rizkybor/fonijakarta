"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw } from "lucide-react";
import { Button, Notice, textareaClass } from "@/components/admin/ui";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { reviewReport } from "@/app/(admin)/admin/(dashboard)/laporan/actions";

export default function ReportReviewBox({ id, pusat }: { id: string; pusat?: boolean }) {
  const router = useRouter();
  const ask = useConfirm();
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const decide = async (decision: "reviewed" | "revision") => {
    if (decision === "revision" && !note.trim()) return setError("Catatan wajib diisi untuk permintaan perbaikan.");
    const ok = await ask(decision === "reviewed"
      ? { title: pusat ? "Tandai sudah diserahkan ke Pusat?" : "Terima laporan?", description: pusat ? "Catat tanggal atau penerima di kolom catatan bila perlu." : "Pembuat laporan menerima notifikasi.", confirmLabel: pusat ? "Ya, sudah diserahkan" : "Ya, terima" }
      : { title: "Minta perbaikan?", description: <>Catatan dikirim ke pembuat laporan: <span className="italic">“{note.trim()}”</span></>, confirmLabel: "Kirim permintaan", tone: "warning" });
    if (!ok) return;
    setError(null);
    start(async () => { const r = await reviewReport(id, decision, note); if (r.error) setError(r.error); else setTimeout(() => router.refresh(), 0); });
  };
  return (
    <div className="space-y-3 rounded-lg border border-foni-orange/40 bg-foni-orange/[0.06] p-4">
      <div><h2 className="text-[13.5px] font-bold text-foni-navy">{pusat ? "Penyerahan ke Pengurus Pusat" : "Tinjauan"}</h2><p className="text-[12.5px] text-slate-600">{pusat ? "Pengurus Pusat belum memakai sistem ini; tandai setelah laporan diserahkan." : "Catatan dikirim ke pembuat laporan sebagai notifikasi."}</p></div>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className={textareaClass} placeholder={pusat ? "Mis. Diserahkan 5 Des 2026 via email ke Sekjen" : "Catatan (wajib bila minta perbaikan)"} />
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={pending} onClick={() => decide("reviewed")}>{pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} {pusat ? "Sudah diserahkan" : "Terima"}</Button>
        {!pusat ? <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={() => decide("revision")}><RotateCcw className="h-3.5 w-3.5" /> Minta perbaikan</Button> : null}
      </div>
    </div>
  );
}
