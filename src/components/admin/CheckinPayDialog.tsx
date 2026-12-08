"use client";

import { useState } from "react";
import { Banknote, Check, Clock, Loader2, Wallet, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { rupiah, type CheckinRow } from "@/lib/participants";

export type PayMethod = "tunai" | "qris" | "transfer";
const METHODS: [PayMethod, string][] = [["tunai", "Tunai"], ["qris", "QRIS"], ["transfer", "Transfer"]];

/**
 * Peserta event berbayar yang belum lunas: terima pembayaran lalu tandai hadir,
 * atau tandai hadir dengan catatan bayar menyusul.
 */
export default function CheckinPayDialog({ row, onsite, busy, onPay, onLater, onClose }: {
  row: CheckinRow;
  onsite: boolean;
  busy: boolean;
  onPay: (method: PayMethod, amount: number) => void;
  onLater: () => void;
  onClose: () => void;
}) {
  const due = row.amount_due ?? 0;
  const [method, setMethod] = useState<PayMethod>("tunai");
  const [amountText, setAmountText] = useState(due ? due.toLocaleString("id-ID") : "");
  const amount = Number(amountText.replace(/\D/g, "")) || 0;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Pembayaran peserta">
      <div className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-red-700"><Wallet className="h-3 w-3" /> Belum bayar</div>
            <div className="mt-1.5 truncate text-[17px] font-bold text-slate-900">{row.name}</div>
            <div className="truncate text-[12.5px] text-slate-500">{[row.class, row.bib ? `No. ${row.bib}` : null, row.klub_name ?? row.origin_name].filter(Boolean).join(" · ")}</div>
          </div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100" aria-label="Tutup"><X className="h-5 w-5" /></button>
        </div>

        <div className="mt-4 flex items-baseline justify-between rounded-xl bg-slate-50 px-4 py-3">
          <span className="text-[12.5px] font-medium text-slate-500">Tagihan</span>
          <span className="font-display text-[24px] leading-none text-foni-navy tabular-nums">{rupiah(due)}</span>
        </div>

        {onsite ? (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Metode pembayaran">
              {METHODS.map(([k, l]) => (
                <button key={k} type="button" role="radio" aria-checked={method === k} onClick={() => setMethod(k)}
                  className={cn("h-10 rounded-lg border text-[13.5px] font-semibold", method === k ? "border-foni-navy bg-foni-navy text-white" : "border-slate-200 text-slate-600 hover:border-slate-300")}>{l}</button>
              ))}
            </div>
            <label className="block">
              <span className="text-[12px] font-medium text-slate-500">Jumlah diterima</span>
              <input value={amountText} onChange={(e) => setAmountText(e.target.value)} inputMode="numeric"
                className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 text-[16px] font-semibold tabular-nums focus:border-foni-navy focus:outline-none focus:ring-2 focus:ring-foni-navy/15" />
              {amount && due && amount !== due ? <span className="mt-1 block text-[12px] text-amber-700">Berbeda dari tagihan ({rupiah(due)}).</span> : null}
            </label>
            <button type="button" disabled={busy || amount <= 0} onClick={() => onPay(method, amount)}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-[15px] font-bold text-white hover:bg-emerald-700 disabled:opacity-60">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Banknote className="h-5 w-5" />} Terima {rupiah(amount)} &amp; tandai hadir
            </button>
          </div>
        ) : (
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
            Event ini tidak menerima pembayaran di tempat. Arahkan peserta ke panitia/bendahara untuk pelunasan.
          </p>
        )}

        <button type="button" disabled={busy} onClick={onLater}
          className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-[13.5px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          <Clock className="h-4 w-4" /> {row.status === "checked_in" ? "Nanti saja (tetap belum bayar)" : "Tandai hadir, bayar menyusul"}
        </button>
        <p className="mt-2 flex items-center justify-center gap-1 text-[11.5px] text-slate-400"><Check className="h-3 w-3" /> Peserta yang hadir tetapi belum bayar tetap tercatat &quot;Belum bayar&quot; untuk ditagih.</p>
      </div>
    </div>
  );
}
