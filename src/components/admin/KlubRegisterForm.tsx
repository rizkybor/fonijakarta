"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search, Send, Upload } from "lucide-react";
import { Button, Notice, inputClass, textareaClass } from "@/components/admin/ui";

export type RegisterAthlete = { id: string; name: string; gender: "L" | "P" | null; class: string | null; member_no: string | null; suggested: string | null; inactive: boolean };
type State = { error?: string; ok?: string } | undefined;

/** Pengurus Klub memilih atlet klubnya untuk didaftarkan ke event (status menunggu konfirmasi panitia). */
export default function KlubRegisterForm({ athletes, action, paid, proofAccept }: {
  athletes: RegisterAthlete[];
  action: (prev: State, formData: FormData) => Promise<State>;
  paid: boolean;
  proofAccept: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<State, FormData>(action, undefined);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  useEffect(() => { if (state?.ok) router.refresh(); }, [state, router]);
  const list = useMemo(() => athletes.filter((a) => !q || a.name.toLowerCase().includes(q.toLowerCase())), [athletes, q]);
  // Atlet yang sudah terdaftar hilang dari daftar setelah refresh; hitung hanya yang masih ada.
  const chosen = athletes.filter((a) => sel.has(a.id)).length;
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <form action={formAction} className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari atlet…" className={`${inputClass} pl-8`} aria-label="Cari atlet" />
        </label>
        <span className="text-[12.5px] text-slate-500">{chosen} dipilih</span>
      </div>
      <ul className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200">
        {list.length === 0 ? <li className="px-3 py-3 text-[13px] text-slate-500">Tidak ada atlet yang bisa didaftarkan.</li> : list.map((a) => {
          const off = a.inactive || !a.gender;
          return (
            <li key={a.id} className={`flex items-center gap-3 px-3 py-2 ${off ? "opacity-60" : ""}`}>
              <input type="checkbox" name="athlete" value={a.id} disabled={off} checked={sel.has(a.id)} onChange={() => toggle(a.id)} className="h-4 w-4 accent-foni-navy" aria-label={`Pilih ${a.name}`} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px] font-medium text-slate-900">{a.name}</div>
                <div className="text-[11.5px] text-slate-400">{a.gender === "P" ? "Putri" : a.gender === "L" ? "Putra" : "Jenis kelamin belum diisi"}{a.member_no ? ` · ${a.member_no}` : " · belum punya FIDI"}{a.inactive ? " · tidak aktif" : ""}</div>
              </div>
              {a.suggested ? (
                // Kelas otomatis dari usia (tidak bisa diubah; dijaga juga oleh database).
                <span title="Kelas otomatis sesuai usia pada tanggal event" className="inline-flex h-8 w-20 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[12.5px] font-semibold text-slate-700">{a.suggested}</span>
              ) : (
                <input name={`class:${a.id}`} defaultValue={a.class ?? ""} placeholder="Kelas" maxLength={10} disabled={off}
                  className="h-8 w-20 rounded-md border border-slate-300 px-2 text-[12.5px] font-semibold uppercase" aria-label={`Kelas ${a.name}`} />
              )}
            </li>
          );
        })}
      </ul>
      {paid ? (
        <label className="block">
          <span className="text-[13px] font-medium text-slate-800">Bukti bayar <span className="font-normal text-slate-400">(opsional, PDF/JPG/PNG maks 1,5 MB; satu bukti untuk semua atlet yang dipilih)</span></span>
          <span className="mt-1 flex items-center gap-2"><Upload className="h-4 w-4 text-slate-400" /><input type="file" name="proof" accept={proofAccept} className="text-[13px]" /></span>
        </label>
      ) : null}
      <label className="block">
        <span className="text-[13px] font-medium text-slate-800">Catatan untuk panitia <span className="font-normal text-slate-400">(opsional)</span></span>
        <textarea name="notes" rows={2} maxLength={500} className={textareaClass} placeholder="Mis. pendamping: Coach Andi 0812…" />
      </label>
      {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
      {state?.ok ? <Notice tone="success">{state.ok}</Notice> : null}
      <Button type="submit" disabled={pending || chosen === 0}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Daftarkan {chosen || ""} atlet</Button>
    </form>
  );
}

/** Unggah bukti bayar menyusul untuk pendaftaran yang belum lunas. */
export function AttachProofForm({ action, proofAccept, count }: { action: (prev: State, formData: FormData) => Promise<State>; proofAccept: string; count: number }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<State, FormData>(action, undefined);
  useEffect(() => { if (state?.ok) router.refresh(); }, [state, router]);
  return (
    <form action={formAction} className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <input type="file" name="proof" accept={proofAccept} required className="text-[13px]" />
        <Button type="submit" size="sm" variant="secondary" disabled={pending}>{pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Kirim bukti ({count} peserta)</Button>
      </div>
      {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
      {state?.ok ? <Notice tone="success">{state.ok}</Notice> : null}
    </form>
  );
}
