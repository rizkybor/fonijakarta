"use client";

import { useActionState, useState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import MultiFileUpload from "@/components/admin/MultiFileUpload";
import SubmitRow from "@/components/admin/SubmitRow";
import { cn } from "@/lib/utils";
import { textareaClass } from "@/components/admin/ui";
import type { KasRow } from "@/lib/validations/kas";
import type { KasFormState } from "@/app/(admin)/admin/(dashboard)/bendahara/actions";

const toDigits = (v: string) => v.replace(/[^\d]/g, "");
const group = (d: string) => (d ? Number(d).toLocaleString("id-ID") : "");

export default function KasForm({ action, initial, folder, categories, today, defaultPic }: {
  action: (prev: KasFormState, formData: FormData) => Promise<KasFormState>;
  initial?: KasRow; folder: string; categories: string[]; today: string; defaultPic?: string;
}) {
  const [state, formAction, pending] = useActionState<KasFormState, FormData>(action, undefined);
  const fe = (state?.fieldErrors ?? {}) as Record<string, string | undefined>;
  const [tipe, setTipe] = useState<"pemasukan" | "pengeluaran">(initial?.tipe ?? "pengeluaran");
  const [jumlah, setJumlah] = useState(initial ? String(initial.jumlah) : "");

  return (
    <form action={formAction} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <input type="hidden" name="folder" value={folder} />
      <input type="hidden" name="tipe" value={tipe} />
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
        <FormField label="Tipe transaksi" error={fe.tipe} required>
          <div className="grid grid-cols-2 gap-2">
            {(["pemasukan", "pengeluaran"] as const).map((t) => (
              <button key={t} type="button" onClick={() => setTipe(t)} className={cn("rounded-lg border px-4 py-2.5 text-[13.5px] font-semibold transition-colors", tipe === t ? (t === "pemasukan" ? "border-emerald-500 bg-emerald-50 text-emerald-700" : "border-rose-500 bg-rose-50 text-rose-700") : "border-slate-200 text-slate-500 hover:bg-slate-50")}>
                {t === "pemasukan" ? "↓ Pemasukan (Debit)" : "↑ Pengeluaran (Kredit)"}
              </button>
            ))}
          </div>
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Tanggal" htmlFor="tanggal" error={fe.tanggal} required>
            <input id="tanggal" name="tanggal" type="date" className={inputClass} defaultValue={initial?.tanggal ?? today} required />
          </FormField>
          <FormField label="Jumlah (Rp)" htmlFor="jumlah_view" error={fe.jumlah} required>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13.5px] text-slate-400">Rp</span>
              <input id="jumlah_view" inputMode="numeric" className={cn(inputClass, "pl-9 text-right tabular-nums")} value={group(jumlah)} onChange={(e) => setJumlah(toDigits(e.target.value))} placeholder="0" required />
              <input type="hidden" name="jumlah" value={jumlah} />
            </div>
          </FormField>
        </div>
        <FormField label="Kategori" htmlFor="kategori" error={fe.kategori} hint="Pilih dari daftar atau ketik kategori baru, mis. nama kegiatan." required>
          <input id="kategori" name="kategori" list="kas-kategori" className={inputClass} defaultValue={initial?.kategori ?? ""} required placeholder="Kegiatan Musyawarah Cabang" />
          <datalist id="kas-kategori">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </FormField>
        <FormField label="Keterangan / deskripsi" htmlFor="keterangan" error={fe.keterangan} required>
          <textarea id="keterangan" name="keterangan" rows={2} className={textareaClass} defaultValue={initial?.keterangan ?? ""} required placeholder="Konsumsi rapat, ATK, sewa lapangan…" />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="PIC" htmlFor="pic" error={fe.pic} hint="Orang yang membayar / menerima.">
            <input id="pic" name="pic" className={inputClass} defaultValue={initial?.pic ?? defaultPic ?? ""} />
          </FormField>
          <FormField label="Catatan nota (opsional)" htmlFor="nota_text" error={fe.nota_text} hint="Mis. nomor atau nama berkas nota.">
            <input id="nota_text" name="nota_text" className={inputClass} defaultValue={initial?.nota_text ?? ""} />
          </FormField>
        </div>
        <FormField label="Link nota (opsional)" htmlFor="nota_url" error={fe.nota_url} hint="Tautan ke foto/berkas nota di Google Drive, dsb. Di spreadsheet tampil sebagai tautan pada kolom Link Nota / Bukti; bukti yang diunggah di bawah juga ditautkan ke transaksi ini.">
          <input id="nota_url" name="nota_url" type="url" className={inputClass} defaultValue={initial?.nota_url ?? ""} placeholder="https://drive.google.com/…" />
        </FormField>
      </div>
      <div className="space-y-5">
        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <FormField label="Bukti / nota" error={fe.files} hint="Foto nota, kuitansi, atau PDF. Boleh lebih dari satu (maks 10, 1,5 MB per berkas).">
            <MultiFileUpload folder={folder} prefix="kas" initial={initial?.kas_files ?? []} max={10} />
          </FormField>
        </div>
        <SubmitRow pending={pending} cancelHref={initial ? `/admin/bendahara/${initial.id}` : "/admin/bendahara"} error={state?.error} label="Simpan transaksi" />
        <p className="text-[12px] text-slate-500">Setelah disimpan, spreadsheet Buku Kas ikut diperbarui otomatis.</p>
      </div>
    </form>
  );
}
