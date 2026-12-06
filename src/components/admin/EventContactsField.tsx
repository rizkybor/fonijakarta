"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { inputClass } from "@/components/admin/FormField";
import { EVENT_CONTACT_MAX, whatsappHref, type EventContact } from "@/lib/validations/events";

/** Daftar kontak informasi event (label + nilai), disimpan sebagai JSON di input tersembunyi `contacts`. */
export default function EventContactsField({ initial }: { initial?: EventContact[] | null }) {
  const [rows, setRows] = useState<EventContact[]>(initial?.length ? initial : [{ label: "WhatsApp", value: "" }]);
  const set = (i: number, patch: Partial<EventContact>) => setRows((r) => r.map((c, k) => (k === i ? { ...c, ...patch } : c)));

  return (
    <div className="space-y-2">
      <input type="hidden" name="contacts" value={JSON.stringify(rows.filter((c) => c.value.trim()))} />
      {rows.map((c, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-start gap-2">
          <input aria-label={`Label kontak ${i + 1}`} className={inputClass} value={c.label} maxLength={60} placeholder="WhatsApp Humas (Ferry)" onChange={(e) => set(i, { label: e.target.value })} />
          <div>
            <input aria-label={`Nomor/kontak ${i + 1}`} className={inputClass} value={c.value} maxLength={120} placeholder="0812-xxxx-xxxx" inputMode="tel" onChange={(e) => set(i, { value: e.target.value })} />
            {c.value.trim() ? <p className="mt-1 text-[11.5px] text-slate-400">{whatsappHref(c.value) ? "Tampil sebagai tombol WhatsApp." : "Tampil sebagai teks biasa."}</p> : null}
          </div>
          <button type="button" onClick={() => setRows((r) => (r.length > 1 ? r.filter((_, k) => k !== i) : [{ label: "WhatsApp", value: "" }]))}
            className="mt-1.5 rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Hapus kontak ${i + 1}`}><X className="h-4 w-4" /></button>
        </div>
      ))}
      {rows.length < EVENT_CONTACT_MAX ? (
        <button type="button" onClick={() => setRows((r) => [...r, { label: "WhatsApp", value: "" }])}
          className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-300 px-3 py-1.5 text-[12.5px] font-semibold text-foni-navy hover:bg-foni-navy/[0.04]"><Plus className="h-3.5 w-3.5" /> Tambah kontak</button>
      ) : null}
    </div>
  );
}
