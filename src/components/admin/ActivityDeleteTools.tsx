"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarRange, Loader2, Trash2, X } from "lucide-react";
import { buttonClass, inputClass } from "@/components/admin/ui";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { deleteActivity, deleteActivityRange } from "@/app/(admin)/admin/(dashboard)/aktivitas/actions";

/** Bar aksi untuk baris yang dicentang (kotak centang bernama "ids" di dalam <form> yang sama). */
export function ActivitySelectionBar() {
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const confirm = useConfirm();
  const [count, setCount] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    const form = ref.current?.closest("form"); if (!form) return;
    const update = () => setCount(form.querySelectorAll('input[name="ids"]:checked').length);
    form.addEventListener("change", update); update();
    return () => form.removeEventListener("change", update);
  }, []);

  const form = () => ref.current?.closest("form");
  const clear = () => { form()?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((el) => { el.checked = false; }); setCount(0); };
  const run = async () => {
    const boxes = [...(form()?.querySelectorAll<HTMLInputElement>('input[name="ids"]:checked') ?? [])];
    const ok = await confirm({ title: `Hapus ${boxes.length} riwayat aktivitas?`, description: "Catatan yang dihapus tidak bisa dikembalikan. Penghapusan ini sendiri akan tercatat.", confirmLabel: "Hapus", tone: "danger" });
    if (!ok) return;
    start(async () => {
      const res = await deleteActivity(boxes.map((b) => Number(b.value)));
      if (res.error) { setMsg(res.error); return; }
      boxes.forEach((b) => { const tr = b.closest("tr"); if (tr) tr.style.display = "none"; });
      clear(); setMsg(`${res.deleted ?? 0} catatan dihapus.`); router.refresh();
    });
  };

  return (
    <div ref={ref}>
      {msg ? <p className="mx-3 mt-3 rounded-md bg-slate-50 px-3 py-2 text-[12.5px] text-slate-600" role="status">{msg}</p> : null}
      <div className={count ? "sticky bottom-3 z-20 mx-3 my-3 flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur" : "hidden"} role="region" aria-live="polite">
        <Trash2 className="h-4 w-4 text-red-500" />
        <span className="text-[13px] font-semibold text-slate-800">{count} catatan dipilih</span>
        <span className="flex-1" />
        <button type="button" onClick={run} disabled={pending || count > 500} className={buttonClass("danger", "sm")}>
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Hapus terpilih
        </button>
        <button type="button" onClick={clear} className={buttonClass("ghost", "sm")} aria-label="Batalkan pilihan"><X className="h-3.5 w-3.5" /></button>
      </div>
    </div>
  );
}

/** Hapus riwayat berdasarkan rentang tanggal (WIB), opsional mengikuti filter aksi/modul yang aktif. */
export function ActivityRangeDelete({ action, entity, actionLabel, entityLabel }: { action?: string; entity?: string; actionLabel?: string; entityLabel?: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [useFilter, setUseFilter] = useState(true);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const hasFilter = Boolean(action || entity);
  const scope = [action ? `aksi ${actionLabel ?? action}` : null, entity ? `modul ${entityLabel ?? entity}` : null].filter(Boolean).join(", ");

  const run = async () => {
    if (!from || !to) { setMsg({ tone: "err", text: "Isi tanggal awal dan akhir." }); return; }
    if (to < from) { setMsg({ tone: "err", text: "Tanggal akhir harus sama atau setelah tanggal awal." }); return; }
    const limited = hasFilter && useFilter;
    const ok = await confirm({
      title: "Hapus riwayat dalam rentang ini?",
      description: <>Semua catatan dari <b>{from}</b> sampai <b>{to}</b> (WIB){limited ? <> dengan {scope}</> : null} akan dihapus permanen. Penghapusan ini sendiri akan tercatat.</>,
      confirmLabel: "Hapus rentang", tone: "danger",
    });
    if (!ok) return;
    start(async () => {
      const res = await deleteActivityRange(from, to, limited ? action : null, limited ? entity : null);
      if (res.error) { setMsg({ tone: "err", text: res.error }); return; }
      setMsg({ tone: "ok", text: `${res.deleted ?? 0} catatan dihapus.` }); router.refresh();
    });
  };

  if (!open) return <button type="button" onClick={() => setOpen(true)} className={buttonClass("secondary", "sm")}><CalendarRange className="h-3.5 w-3.5" /> Hapus rentang tanggal</button>;

  return (
    <div className="w-full rounded-lg border border-red-200 bg-red-50/40 p-3">
      <div className="flex flex-wrap items-end gap-2.5">
        <label className="text-[12px] font-medium text-slate-600">Dari
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={`${inputClass} mt-1 h-9 w-40`} />
        </label>
        <label className="text-[12px] font-medium text-slate-600">Sampai
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={`${inputClass} mt-1 h-9 w-40`} />
        </label>
        <button type="button" onClick={run} disabled={pending} className={buttonClass("danger", "sm")}>
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Hapus
        </button>
        <button type="button" onClick={() => { setOpen(false); setMsg(null); }} className={buttonClass("ghost", "sm")}>Batal</button>
      </div>
      {hasFilter ? (
        <label className="mt-2 flex items-center gap-2 text-[12.5px] text-slate-600">
          <input type="checkbox" checked={useFilter} onChange={(e) => setUseFilter(e.target.checked)} className="h-4 w-4 accent-foni-navy" />
          Hanya sesuai filter aktif ({scope})
        </label>
      ) : null}
      <p className="mt-2 text-[12px] text-slate-500">Tanggal dalam WIB, termasuk tanggal awal dan akhir. Catatan penghapusan riwayat oleh superadmin tidak ikut terhapus.</p>
      {msg ? <p className={`mt-2 text-[12.5px] font-medium ${msg.tone === "ok" ? "text-emerald-700" : "text-red-600"}`} role="status">{msg.text}</p> : null}
    </div>
  );
}
