"use client";

import { useActionState } from "react";
import { FileText, Loader2, Save } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import DropFileInput from "@/components/DropFileInput";
import { Button, Notice, Panel, PanelHeader } from "@/components/admin/ui";
import type { CertSettingsState } from "@/app/(admin)/admin/(dashboard)/events/sertifikat/actions";

type Initial = { name: string; title: string; hasSignature: boolean; hasStamp: boolean; version: string };

/** Form tanda tangan Ketua Umum + stempel. Gambar hanya dipratinjau lewat route yang dijaga login (berkas privat). */
export default function CertSettingsForm({ action, initial }: { action: (s: CertSettingsState, fd: FormData) => Promise<CertSettingsState>; initial: Initial }) {
  const [state, run, pending] = useActionState(action, undefined);
  const v = encodeURIComponent(initial.version.slice(-24));
  const preview = (k: "signature" | "stamp", has: boolean, label: string) => (
    <div className="flex h-28 items-center justify-center rounded-md border border-dashed border-slate-200 bg-[repeating-conic-gradient(#f1f5f9_0%_25%,#fff_0%_50%)] bg-[length:16px_16px] p-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- berkas privat lewat route berizin, bukan aset publik */}
      {has ? <img src={`/admin/events/sertifikat/gambar?k=${k}&v=${v}`} alt={label} className="max-h-24 max-w-full object-contain" /> : <span className="text-[12px] text-slate-400">Belum ada {label.toLowerCase()}</span>}
    </div>
  );
  return (
    <form action={run} className="max-w-3xl space-y-4">
      {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
      {state?.saved ? <Notice tone="success">Pengaturan sertifikat tersimpan.</Notice> : null}
      <Panel>
        <PanelHeader title="Tanda tangan Ketua Umum" description="Dipakai sebagai penanda tangan pertama pada event yang mencentang Pakai tanda tangan Ketua Umum." />
        <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
          <div className="space-y-3">
            <FormField label="Nama" htmlFor="signer_name"><input id="signer_name" name="signer_name" className={inputClass} defaultValue={initial.name} maxLength={80} placeholder="Nama Ketua Umum" /></FormField>
            <FormField label="Jabatan" htmlFor="signer_title"><input id="signer_title" name="signer_title" className={inputClass} defaultValue={initial.title} maxLength={100} placeholder="Ketua Umum FONI DKI Jakarta" /></FormField>
          </div>
          <div className="space-y-2">
            {preview("signature", initial.hasSignature, "Tanda tangan")}
            <DropFileInput name="signature" accept="image/png,image/jpeg,image/webp" size="sm" hint="PNG transparan (disarankan) atau JPG latar putih, maks 3 MB" ariaLabel="Gambar tanda tangan" />
            {initial.hasSignature ? <label className="flex items-center gap-2 text-[12px] text-slate-600"><input type="checkbox" name="signature_remove" className="h-3.5 w-3.5 accent-foni-navy" /> Hapus tanda tangan tersimpan</label> : null}
          </div>
        </div>
      </Panel>
      <Panel>
        <PanelHeader title="Stempel" description="Dibubuhkan sedikit miring di atas penanda tangan pertama pada event yang mencentang Bubuhkan stempel." />
        <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
          {preview("stamp", initial.hasStamp, "Stempel")}
          <div className="space-y-2">
            <DropFileInput name="stamp" accept="image/png,image/jpeg,image/webp" size="sm" hint="PNG transparan (disarankan), maks 3 MB" ariaLabel="Gambar stempel" />
            {initial.hasStamp ? <label className="flex items-center gap-2 text-[12px] text-slate-600"><input type="checkbox" name="stamp_remove" className="h-3.5 w-3.5 accent-foni-navy" /> Hapus stempel tersimpan</label> : null}
            <p className="text-[12px] text-slate-500">Tepi kosong dipotong dan gambar diperkecil otomatis. Berkas disimpan privat, hanya dipakai saat membuat PDF sertifikat.</p>
          </div>
        </div>
      </Panel>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <a href="/admin/events/sertifikat/contoh" target="_blank" rel="noopener" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 px-3 text-[13px] font-semibold text-foni-navy hover:bg-slate-50"><FileText className="h-4 w-4" /> Lihat contoh sertifikat</a>
        <Button type="submit" disabled={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan</Button>
      </div>
    </form>
  );
}
