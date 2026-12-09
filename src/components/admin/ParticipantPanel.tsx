"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, ExternalLink, Loader2, Pencil, Plus, X } from "lucide-react";
import ParticipantForm from "@/components/admin/ParticipantForm";
import { Notice, buttonClass } from "@/components/admin/ui";
import type { ParticipantRow } from "@/lib/participants";
import type { ScopedKlub } from "@/app/(admin)/admin/(dashboard)/peserta/data";

type FormProps = Omit<ComponentProps<typeof ParticipantForm>, "inline" | "defaultKlubId" | "cancelHref" | "initial" | "onsite">;
type Loaded = { row?: ParticipantRow; klub?: ScopedKlub | null; error?: string };

const Ctx = createContext<{ openAdd: () => void; openEdit: (pid: string) => void } | null>(null);

/**
 * Panel samping peserta (desktop: dari kanan; HP: lembar dari bawah) untuk Tambah & Ubah tanpa pindah halaman.
 * Daftar peserta diperbarui lewat refresh() di server action. Bungkus halaman dengan provider ini, lalu pakai
 * AddParticipantButton / EditParticipantButton di mana saja di dalamnya.
 */
export function ParticipantPanelProvider({ subtitle, editHref, loadParticipant, children, ...form }: FormProps & {
  subtitle?: string;
  /** Halaman ubah lengkap (riwayat perubahan), mis. /admin/peserta/[eventId]. */
  editHref: string;
  loadParticipant: (pid: string) => Promise<Loaded>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [lastKlub, setLastKlub] = useState("");
  const [added, setAdded] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ pid: string; data: Loaded | null } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const reqId = useRef(0);

  const show = () => { setOpen(true); requestAnimationFrame(() => requestAnimationFrame(() => setShown(true))); };
  const close = useCallback(() => {
    setShown(false);
    reqId.current++;
    setTimeout(() => { setOpen(false); setEdit(null); setFormKey((k) => k + 1); }, 220);
  }, []);
  const openAdd = useCallback(() => { setEdit(null); setAdded([]); setFormKey((k) => k + 1); show(); }, []);
  const openEdit = useCallback((pid: string) => {
    const id = ++reqId.current;
    setEdit({ pid, data: null }); setFormKey((k) => k + 1); show();
    loadParticipant(pid).then((data) => { if (reqId.current === id) setEdit({ pid, data }); },
      () => { if (reqId.current === id) setEdit({ pid, data: { error: "Gagal memuat data peserta." } }); });
  }, [loadParticipant]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    panelRef.current?.focus();
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [open, close]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const onSaved = (name: string, again: boolean, klubId: string) => {
    if (edit) { setToast(`Perubahan ${name} disimpan`); close(); return; }
    setAdded((a) => [name, ...a]);
    setToast(`${name} ditambahkan`);
    if (again) { setLastKlub(klubId); setFormKey((k) => k + 1); panelRef.current?.scrollTo({ top: 0, behavior: "smooth" }); }
    else close();
  };

  const row = edit?.data?.row;
  const klubs = edit?.data?.klub ? [...form.klubs, edit.data.klub] : form.klubs;
  const title = edit ? "Ubah peserta" : "Tambah peserta";

  return (
    <Ctx.Provider value={{ openAdd, openEdit }}>
      {children}

      {open ? (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={title}>
          <div className={`absolute inset-0 bg-slate-900/50 transition-opacity duration-200 ${shown ? "opacity-100" : "opacity-0"}`} onClick={close} />
          <div
            ref={panelRef}
            tabIndex={-1}
            className={`absolute inset-x-0 bottom-0 flex max-h-[94dvh] flex-col overflow-y-auto overscroll-contain rounded-t-2xl bg-slate-50 shadow-2xl outline-none transition-transform duration-200 ease-out
              sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[min(36rem,100vw)] sm:rounded-none
              ${shown ? "translate-y-0 sm:translate-x-0" : "translate-y-full sm:translate-y-0 sm:translate-x-full"}`}
          >
            <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 backdrop-blur">
              <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-slate-300 sm:hidden" aria-hidden />
              <div className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <h2 className="truncate text-[15px] font-semibold text-slate-900">{row ? `Ubah: ${row.name}` : title}</h2>
                  <p className="truncate text-[12px] text-slate-500">{[subtitle, row ? `kode tiket ${row.ticket_code}` : null].filter(Boolean).join(" · ")}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {edit ? (
                    <Link href={`${editHref}/${edit.pid}`} title="Halaman lengkap (riwayat perubahan)" className="grid h-9 w-9 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-foni-navy"><ExternalLink className="h-4 w-4" /></Link>
                  ) : null}
                  <button type="button" onClick={close} className="grid h-9 w-9 place-items-center rounded-full text-slate-400 hover:bg-slate-100" aria-label="Tutup"><X className="h-5 w-5" /></button>
                </div>
              </div>
              {!edit && added.length ? (
                <div className="flex items-center gap-2 border-t border-emerald-100 bg-emerald-50 px-4 py-2 text-[12.5px] text-emerald-800 sm:px-5">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="truncate"><b>{added.length} ditambahkan</b>: {added.join(", ")}</span>
                </div>
              ) : null}
            </div>

            {edit && !edit.data ? (
              <div className="grid flex-1 place-items-center py-20 text-slate-400"><Loader2 className="h-6 w-6 animate-spin" /></div>
            ) : edit?.data?.error ? (
              <div className="p-5"><Notice tone="danger">{edit.data.error}</Notice></div>
            ) : (
              <ParticipantForm key={formKey} {...form} klubs={klubs} initial={row ?? null} cancelHref="#"
                defaultKlubId={!edit && lastKlub ? lastKlub : undefined} inline={{ onSaved, onCancel: close }} />
            )}
          </div>
        </div>
      ) : null}

      {toast && !open ? (
        <div className="fixed inset-x-0 bottom-4 z-[70] flex justify-center px-4" role="status" aria-live="polite">
          <div className="flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-[13px] font-medium text-white shadow-lg">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast}
          </div>
        </div>
      ) : null}
    </Ctx.Provider>
  );
}

const usePanel = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("ParticipantPanelProvider belum dipasang.");
  return c;
};

export function AddParticipantButton({ className, label = "Tambah peserta" }: { className?: string; label?: string } = {}) {
  const { openAdd } = usePanel();
  return <button type="button" onClick={openAdd} className={className ?? buttonClass("secondary", "md")} title="Tambah peserta manual"><Plus className="h-4 w-4" /> {label}</button>;
}

/** Tombol Ubah (variant "button") atau nama peserta yang bisa diklik (variant "name"). */
export function EditParticipantButton({ pid, variant = "button", children, iconOnly = false }: { pid: string; variant?: "button" | "name"; children?: ReactNode; /** Ikon saja (label jadi tooltip). */ iconOnly?: boolean }) {
  const { openEdit } = usePanel();
  return variant === "name" ? (
    <button type="button" onClick={() => openEdit(pid)} className="text-left font-medium text-slate-900 hover:text-foni-navy hover:underline">{children}</button>
  ) : (
    <button type="button" onClick={() => openEdit(pid)} title="Ubah" aria-label="Ubah" className={buttonClass("ghost", "sm", iconOnly ? "px-2" : undefined)}><Pencil className="h-3.5 w-3.5" />{iconOnly ? null : " Ubah"}</button>
  );
}
