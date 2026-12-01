"use client";

import { useState } from "react";
import { inputClass } from "@/components/admin/FormField";
import { selectClass } from "@/components/admin/ui";

const CUSTOM = "__custom__";

/**
 * Pilihan tetap + "Ketik sendiri…". Nilai dikirim lewat input bernama `name`.
 * Nilai lama yang tidak ada di pilihan otomatis tampil sebagai isian "Ketik sendiri".
 */
export default function SelectOrCustom({ id, name, options, defaultValue, required, emptyLabel, customPlaceholder, maxLength = 60 }: {
  id: string; name: string; options: readonly string[]; defaultValue?: string | null; required?: boolean;
  /** Bila diisi, tersedia pilihan kosong (untuk field opsional). */
  emptyLabel?: string; customPlaceholder?: string; maxLength?: number;
}) {
  const init = (defaultValue ?? "").trim();
  const [choice, setChoice] = useState(init === "" ? (emptyLabel ? "" : options[0] ?? "") : options.includes(init) ? init : CUSTOM);
  const [custom, setCustom] = useState(options.includes(init) ? "" : init);

  return (
    <div className="space-y-2">
      <select id={id} className={selectClass} value={choice} onChange={(e) => setChoice(e.target.value)} required={required}>
        {emptyLabel ? <option value="">{emptyLabel}</option> : null}
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
        <option value={CUSTOM}>Ketik sendiri…</option>
      </select>
      {choice === CUSTOM ? (
        <input name={name} aria-label={`${id} (ketik sendiri)`} className={inputClass} value={custom} onChange={(e) => setCustom(e.target.value)} required={required}
          placeholder={customPlaceholder} maxLength={maxLength} autoFocus={!init} />
      ) : <input type="hidden" name={name} value={choice} />}
    </div>
  );
}
