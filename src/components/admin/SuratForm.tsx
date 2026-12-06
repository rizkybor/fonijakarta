"use client";

import { useActionState, useState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import MultiFileUpload from "@/components/admin/MultiFileUpload";
import SubmitRow from "@/components/admin/SubmitRow";
import { cn } from "@/lib/utils";
import { textareaClass } from "@/components/admin/ui";
import { JENIS_SURAT, KATEGORI_KEYS, ROMAWI, SURAT_KATEGORI, nomorSurat, padNomor, type SuratKategori, type SuratRow } from "@/lib/validations/surat";
import type { SuratFormState } from "@/app/(admin)/admin/(dashboard)/surat/actions";

/**
 * Form surat. Nomor urut berikutnya terisi otomatis per kategori & tahun (bisa diubah);
 * bulan (Romawi) dan tahun mengikuti tanggal keluar; pratinjau nomor surat lengkap.
 */
export default function SuratForm({ action, initial, folder, today, nextNomor, defaultKategori }: {
  action: (prev: SuratFormState, formData: FormData) => Promise<SuratFormState>;
  initial?: SuratRow; folder: string; today: string;
  /** nextNomor[kategori][tahun] = nomor urut berikutnya */
  nextNomor: Record<string, Record<string, number>>;
  /** Kategori awal untuk surat baru (dari tab yang sedang dibuka). */
  defaultKategori?: SuratKategori;
}) {
  const [state, formAction, pending] = useActionState<SuratFormState, FormData>(action, undefined);
  const fe = (state?.fieldErrors ?? {}) as Record<string, string | undefined>;
  const [kategori, setKategori] = useState<SuratKategori>(initial?.kategori ?? defaultKategori ?? "eksternal");
  const [tanggal, setTanggal] = useState(initial?.tanggal ?? (initial ? "" : today));
  const yearOf = (iso: string) => (iso ? iso.slice(0, 4) : String(new Date().getFullYear()));
  const suggest = (k: SuratKategori, iso: string) => padNomor(nextNomor[k]?.[yearOf(iso)] ?? 1);
  const [nomor, setNomor] = useState(initial?.nomor ?? suggest(initial?.kategori ?? defaultKategori ?? "eksternal", initial?.tanggal ?? today));
  const [nomorTouched, setNomorTouched] = useState(Boolean(initial));
  const [sifat, setSifat] = useState(initial?.sifat ?? SURAT_KATEGORI[initial?.kategori ?? defaultKategori ?? "eksternal"].sifat);
  const [jenis, setJenis] = useState(initial?.jenis ?? "SB");
  const [org, setOrg] = useState(initial?.org ?? "FONI-DKI");
  const bulanOf = (iso: string) => (iso ? ROMAWI[Number(iso.slice(5, 7)) - 1] : "");
  const [bulan, setBulan] = useState(initial?.bulan ?? bulanOf(initial?.tanggal ?? today));
  const [tahun, setTahun] = useState(initial?.tahun ? String(initial.tahun) : yearOf(initial?.tanggal ?? today));

  const changeKategori = (k: SuratKategori) => {
    setKategori(k);
    if (!initial) setSifat(SURAT_KATEGORI[k].sifat);
    if (!nomorTouched) setNomor(suggest(k, tanggal));
  };
  const changeTanggal = (iso: string) => {
    setTanggal(iso);
    if (iso) { setBulan(bulanOf(iso)); setTahun(yearOf(iso)); }
    if (!nomorTouched) setNomor(suggest(kategori, iso));
  };

  return (
    <form action={formAction} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <input type="hidden" name="folder" value={folder} />
      <input type="hidden" name="kategori" value={kategori} />
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
        <FormField label="Kategori (tab spreadsheet)" error={fe.kategori} required>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {KATEGORI_KEYS.map((k) => (
              <button key={k} type="button" onClick={() => changeKategori(k)} className={cn("rounded-lg border px-3 py-2 text-left transition-colors", kategori === k ? "border-foni-navy bg-foni-navy/[0.05]" : "border-slate-200 hover:bg-slate-50")}>
                <div className={cn("text-[13.5px] font-semibold", kategori === k ? "text-foni-navy" : "text-slate-700")}>{SURAT_KATEGORI[k].label}</div>
                <div className="text-[11.5px] text-slate-500">{SURAT_KATEGORI[k].hint}</div>
              </button>
            ))}
          </div>
        </FormField>

        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
          <div className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-slate-400">Nomor surat</div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            <label className="block text-[11.5px] text-slate-500">Nomor<input name="nomor" value={nomor} onChange={(e) => { setNomor(e.target.value); setNomorTouched(true); }} className={cn(inputClass, "mt-1 font-mono")} required /></label>
            <label className="block text-[11.5px] text-slate-500">Sifat<input name="sifat" value={sifat} onChange={(e) => setSifat(e.target.value)} className={cn(inputClass, "mt-1 font-mono")} /></label>
            <label className="block text-[11.5px] text-slate-500">Jenis<input name="jenis" list="jenis-surat" value={jenis} onChange={(e) => setJenis(e.target.value.toUpperCase())} className={cn(inputClass, "mt-1 font-mono")} /></label>
            <label className="block text-[11.5px] text-slate-500">Org<input name="org" value={org} onChange={(e) => setOrg(e.target.value)} className={cn(inputClass, "mt-1 font-mono")} /></label>
            <label className="block text-[11.5px] text-slate-500">Bulan<input name="bulan" value={bulan} onChange={(e) => setBulan(e.target.value.toUpperCase())} className={cn(inputClass, "mt-1 font-mono")} /></label>
            <label className="block text-[11.5px] text-slate-500">Tahun<input name="tahun" inputMode="numeric" value={tahun} onChange={(e) => setTahun(e.target.value.replace(/\D/g, "").slice(0, 4))} className={cn(inputClass, "mt-1 font-mono")} /></label>
          </div>
          <datalist id="jenis-surat">{Object.entries(JENIS_SURAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</datalist>
          <div className="mt-2 text-[13px]"><span className="text-slate-500">Hasil: </span><b className="font-mono text-foni-navy">{nomorSurat({ nomor, sifat, jenis, org, bulan, tahun }) || "–"}</b>{JENIS_SURAT[jenis] ? <span className="text-slate-400"> · {JENIS_SURAT[jenis]}</span> : null}</div>
          {fe.nomor ? <p className="mt-1 text-[12px] text-red-600">{fe.nomor}</p> : null}
          {!initial ? <p className="mt-1 text-[11.5px] text-slate-400">Nomor urut berikutnya diisi otomatis menurut kategori & tahun; bulan dan tahun mengikuti tanggal keluar. Semua bagian bisa diubah.</p> : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Tanggal keluar" htmlFor="tanggal" error={fe.tanggal}>
            <input id="tanggal" name="tanggal" type="date" className={inputClass} value={tanggal} onChange={(e) => changeTanggal(e.target.value)} />
          </FormField>
          <FormField label="Lampiran" htmlFor="lampiran" error={fe.lampiran} hint="Mis. 1 Berkas, 1 Hal, atau -.">
            <input id="lampiran" name="lampiran" className={inputClass} defaultValue={initial?.lampiran ?? ""} />
          </FormField>
        </div>
        <FormField label="Perihal" htmlFor="perihal" error={fe.perihal} required>
          <textarea id="perihal" name="perihal" rows={2} className={textareaClass} defaultValue={initial?.perihal ?? ""} required placeholder="Permohonan Audiensi" />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Ditujukan kepada" htmlFor="ditujukan" error={fe.ditujukan}><input id="ditujukan" name="ditujukan" className={inputClass} defaultValue={initial?.ditujukan ?? ""} placeholder="Nama tertuju" /></FormField>
          <FormField label="Instansi tertuju" htmlFor="instansi" error={fe.instansi}><input id="instansi" name="instansi" className={inputClass} defaultValue={initial?.instansi ?? ""} placeholder="KORMI DKI Jakarta" /></FormField>
          <FormField label="PIC FU (kontak)" htmlFor="pic_kontak" error={fe.pic_kontak}><input id="pic_kontak" name="pic_kontak" className={inputClass} defaultValue={initial?.pic_kontak ?? ""} /></FormField>
          <FormField label="A.N FU" htmlFor="an_fu" error={fe.an_fu}><input id="an_fu" name="an_fu" className={inputClass} defaultValue={initial?.an_fu ?? ""} /></FormField>
        </div>
        <FormField label="Keterangan" htmlFor="keterangan" error={fe.keterangan} hint="Mis. Diserahkan langsung, via Email, via WhatsApp.">
          <input id="keterangan" name="keterangan" className={inputClass} defaultValue={initial?.keterangan ?? ""} />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Link: teks" htmlFor="link_text" error={fe.link_text} hint="Mis. nama berkas surat."><input id="link_text" name="link_text" className={inputClass} defaultValue={initial?.link_text ?? ""} /></FormField>
          <FormField label="Link: alamat" htmlFor="link_url" error={fe.link_url} hint="Tautan Google Drive, dsb. Tampil sebagai tautan di kolom LINK."><input id="link_url" name="link_url" type="url" className={inputClass} defaultValue={initial?.link_url ?? ""} placeholder="https://drive.google.com/…" /></FormField>
        </div>
      </div>
      <div className="space-y-5">
        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <FormField label="Berkas surat" error={fe.files} hint="PDF/gambar surat yang sudah ditandatangani, dsb. Boleh lebih dari satu (maks 10, 1,5 MB per berkas).">
            <MultiFileUpload folder={folder} prefix="surat" initial={initial?.surat_files ?? []} max={10} />
          </FormField>
        </div>
        <SubmitRow pending={pending} cancelHref={initial ? `/admin/surat/${initial.id}` : "/admin/surat"} error={state?.error} label="Simpan surat" />
        <p className="text-[12px] text-slate-500">Setelah disimpan, spreadsheet Surat ikut diperbarui otomatis.</p>
      </div>
    </form>
  );
}
