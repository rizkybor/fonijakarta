"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { buttonClass } from "@/components/admin/ui";
import { useConfirm } from "@/components/admin/ConfirmDialog";

/** `note`: keterangan tambahan di dialog konfirmasi (mis. dampak ke nomor FiDi). */
export default function DeleteButton({ label, action, note, iconOnly = true }: { label: string; action: () => Promise<{ error?: string }>; note?: ReactNode; /** Ikon saja (bawaan; label "Hapus" jadi tooltip). false = tampilkan teks. */ iconOnly?: boolean }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLSpanElement>(null);

  /** Sembunyikan baris tabel seketika (daftar infinite scroll menyimpan baris di state klien). */
  const hideRow = () => {
    const row = ref.current?.closest("tr");
    if (!row) return;
    row.style.transition = "opacity 180ms ease, transform 180ms ease";
    row.style.opacity = "0";
    row.style.transform = "translateX(8px)";
    setTimeout(() => { row.style.display = "none"; }, 190);
  };

  return (
    <span ref={ref} className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        title="Hapus"
        aria-label={`Hapus ${label}`}
        className={buttonClass("danger", "sm", iconOnly ? "px-2" : undefined)}
        onClick={async () => {
          const ok = await confirm({ title: "Hapus data?", description: <>Anda akan menghapus <span className="font-semibold text-slate-900">{label}</span>. Tindakan ini tidak bisa dibatalkan.{note ? <span className="mt-2 block">{note}</span> : null}</>, confirmLabel: "Ya, hapus", tone: "danger" });
          if (!ok) return;
          setError(null);
          start(async () => {
            const res = await action();
            if (res.error) { setError(res.error); return; }
            hideRow();
            // Segarkan angka/ringkasan di latar belakang tanpa menahan tombol
            setTimeout(() => router.refresh(), 0);
          });
        }}
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
        {iconOnly ? null : "Hapus"}
      </button>
      {error ? <span className="text-[11px] text-red-600">{error}</span> : null}
    </span>
  );
}
