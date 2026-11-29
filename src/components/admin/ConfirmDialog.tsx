"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Info, Trash2, X } from "lucide-react";
import { Button, inputClass, textareaClass } from "@/components/admin/ui";

export type ConfirmOptions = {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger" | "warning";
  /** Bila diisi, dialog menampilkan kolom input dan mengembalikan nilainya. */
  input?: { label: string; placeholder?: string; multiline?: boolean; required?: boolean; defaultValue?: string; type?: "text" | "password" };
};

type Resolver = (value: string | null | true) => void;
const Ctx = createContext<((o: ConfirmOptions) => Promise<string | null | true>) | null>(null);

/** Dipakai komponen klien: `const confirm = useConfirm(); const ok = await confirm({...})`. */
export function useConfirm() {
  const fn = useContext(Ctx);
  if (!fn) throw new Error("useConfirm harus dipakai di dalam ConfirmProvider");
  return fn;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const resolver = useRef<Resolver | null>(null);
  const confirmBtn = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  const ask = useCallback((o: ConfirmOptions) => new Promise<string | null | true>((resolve) => {
    resolver.current = resolve;
    setValue(o.input?.defaultValue ?? "");
    setError(null);
    setOpts(o);
  }), []);

  const close = useCallback((result: string | null | true) => {
    resolver.current?.(result);
    resolver.current = null;
    setOpts(null);
  }, []);

  const submit = useCallback(() => {
    if (!opts) return;
    if (opts.input) {
      if (opts.input.required && !value.trim()) return setError(`${opts.input.label} wajib diisi.`);
      return close(value);
    }
    close(true);
  }, [opts, value, close]);

  useEffect(() => {
    if (!opts) return;
    const t = setTimeout(() => (opts.input ? inputRef.current : confirmBtn.current)?.focus(), 10);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(null);
      if (e.key === "Enter" && !(opts.input?.multiline && !(e.metaKey || e.ctrlKey))) { e.preventDefault(); submit(); }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { clearTimeout(t); document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [opts, close, submit]);

  const tone = opts?.tone ?? "primary";
  const Icon = tone === "danger" ? Trash2 : tone === "warning" ? AlertTriangle : Info;

  return (
    <Ctx.Provider value={ask}>
      {children}
      {opts ? (
        <div className="fixed inset-0 z-[70] flex items-end justify-center p-4 sm:items-center" role="presentation">
          <div className="absolute inset-0 bg-foni-navy/40 backdrop-blur-[2px]" onClick={() => close(null)} />
          <div role="dialog" aria-modal="true" aria-labelledby="confirm-title" className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl shadow-foni-navy/30 ring-1 ring-slate-200 animate-[dialog-in_.18s_ease-out]">
            <div className="h-1 w-full bg-foni-orange" />
            <button type="button" onClick={() => close(null)} className="absolute right-3 top-4 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Tutup"><X className="h-4 w-4" /></button>
            <div className="flex gap-4 p-5 sm:p-6">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tone === "danger" ? "bg-red-50 text-red-600" : tone === "warning" ? "bg-foni-orange/20 text-amber-700" : "bg-foni-navy/[0.08] text-foni-navy"}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1 pr-6">
                <h2 id="confirm-title" className="font-display text-[15px] uppercase leading-snug text-foni-navy">{opts.title}</h2>
                {opts.description ? <div className="mt-1.5 text-[13.5px] leading-relaxed text-slate-600">{opts.description}</div> : null}
                {opts.input ? (
                  <div className="mt-4">
                    <label className="mb-1.5 block text-[13px] font-medium text-slate-700">{opts.input.label}{opts.input.required ? <span className="ml-0.5 text-red-500">*</span> : null}</label>
                    {opts.input.multiline ? (
                      <textarea ref={inputRef as React.RefObject<HTMLTextAreaElement>} value={value} onChange={(e) => setValue(e.target.value)} rows={3} placeholder={opts.input.placeholder} className={textareaClass} />
                    ) : (
                      <input ref={inputRef as React.RefObject<HTMLInputElement>} type={opts.input.type ?? "text"} value={value} onChange={(e) => setValue(e.target.value)} placeholder={opts.input.placeholder} className={inputClass} />
                    )}
                    {error ? <p className="mt-1 text-[12.5px] text-red-600">{error}</p> : null}
                    {opts.input.multiline ? <p className="mt-1 text-[11.5px] text-slate-400">Ctrl/Cmd + Enter untuk mengirim.</p> : null}
                  </div>
                ) : null}
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 sm:flex-row sm:justify-end sm:px-6">
              <Button type="button" variant="secondary" onClick={() => close(null)}>{opts.cancelLabel ?? "Batal"}</Button>
              <Button ref={confirmBtn} type="button" variant={tone === "danger" ? "danger" : "primary"} className={tone === "danger" ? "bg-red-600 text-white hover:bg-red-700 hover:text-white active:bg-red-800" : undefined} onClick={submit}>
                {opts.confirmLabel ?? "Ya, lanjutkan"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </Ctx.Provider>
  );
}
