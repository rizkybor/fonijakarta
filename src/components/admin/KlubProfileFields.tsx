import FormField, { inputClass } from "@/components/admin/FormField";
import { textareaClass } from "@/components/admin/ui";
import type { KlubPrivate } from "@/lib/validations/klub";

type Profile = Partial<{ founded_at: string | null; address: string | null; phone: string | null; email: string | null; instagram: string | null; tiktok: string | null; facebook: string | null; youtube: string | null; website: string | null; officer_period_start: number | null; officer_period_end: number | null; chair_name: string | null; secretary_name: string | null; treasurer_name: string | null }>;

/** Isian profil klub (opsional): berdiri, sekretariat, kontak resmi, media sosial. */
export function KlubContactFields({ initial = {}, fe = {} }: { initial?: Profile; fe?: Record<string, string | undefined> }) {
  const v = (k: keyof Profile) => (initial[k] ?? "") as string | number;
  return (
    <div className="@container space-y-4">
      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
        <FormField label="Tanggal berdiri" htmlFor="founded_at" error={fe.founded_at} hint="Tanggal, bulan, dan tahun klub didirikan.">
          <input id="founded_at" name="founded_at" type="date" className={inputClass} defaultValue={v("founded_at")} max="2100-12-31" />
        </FormField>
        <FormField label="Nomor kontak klub" htmlFor="phone" error={fe.phone} hint="Nomor resmi/WhatsApp klub, tampil di situs.">
          <input id="phone" name="phone" type="tel" className={inputClass} defaultValue={v("phone")} placeholder="0812xxxxxxx" />
        </FormField>
      </div>
      <FormField label="Alamat sekretariat / klub" htmlFor="address" error={fe.address}>
        <textarea id="address" name="address" rows={2} className={textareaClass} defaultValue={v("address")} placeholder="Jalan, kelurahan, kecamatan, kota" />
      </FormField>
      <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
        <FormField label="Email resmi klub" htmlFor="email" error={fe.email}>
          <input id="email" name="email" type="email" className={inputClass} defaultValue={v("email")} placeholder="klub@contoh.com" />
        </FormField>
        <FormField label="Situs web" htmlFor="website" error={fe.website}>
          <input id="website" name="website" type="url" className={inputClass} defaultValue={v("website")} placeholder="https://" />
        </FormField>
      </div>
      <div>
        <div className="mb-1.5 text-[13px] font-medium text-slate-700">Media sosial klub</div>
        <div className="grid grid-cols-1 gap-3 @md:grid-cols-2">
          {([["instagram", "Instagram", "@namaklub"], ["tiktok", "TikTok", "@namaklub"], ["facebook", "Facebook", "nama halaman atau tautan"], ["youtube", "YouTube", "@kanal atau tautan"]] as const).map(([k, label, ph]) => (
            <FormField key={k} label={label} htmlFor={k} error={fe[k]}>
              <input id={k} name={k} className={inputClass} defaultValue={v(k)} placeholder={ph} />
            </FormField>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Isian susunan pengurus klub dan periodenya (opsional). Nomor WhatsApp tidak tampil di situs publik. */
export function KlubOfficerFields({ initial = {}, priv, fe = {} }: { initial?: Profile; priv?: Partial<KlubPrivate> | null; fe?: Record<string, string | undefined> }) {
  const v = (k: keyof Profile) => (initial[k] ?? "") as string | number;
  const p = (k: keyof KlubPrivate) => priv?.[k] ?? "";
  return (
    <div className="@container space-y-4">
      <div className="grid grid-cols-2 gap-4 @md:max-w-sm">
        <FormField label="Periode mulai" htmlFor="officer_period_start" error={fe.officer_period_start}>
          <input id="officer_period_start" name="officer_period_start" type="number" inputMode="numeric" min={1950} max={2100} className={inputClass} defaultValue={v("officer_period_start")} placeholder="2025" />
        </FormField>
        <FormField label="Periode selesai" htmlFor="officer_period_end" error={fe.officer_period_end}>
          <input id="officer_period_end" name="officer_period_end" type="number" inputMode="numeric" min={1950} max={2100} className={inputClass} defaultValue={v("officer_period_end")} placeholder="2029" />
        </FormField>
      </div>
      {([["chair", "Ketua"], ["secretary", "Sekretaris"], ["treasurer", "Bendahara"]] as const).map(([k, label]) => (
        <div key={k} className="grid grid-cols-1 gap-3 rounded-lg border border-slate-100 bg-slate-50/60 p-3 @md:grid-cols-2 @3xl:grid-cols-[110px_1fr_1fr] @3xl:items-start">
          <div className="text-[12px] font-bold uppercase tracking-wider text-foni-navy @md:col-span-2 @3xl:col-span-1 @3xl:pt-8">{label}</div>
          <FormField label="Nama" htmlFor={`${k}_name`} error={fe[`${k}_name`]}>
            <input id={`${k}_name`} name={`${k}_name`} className={inputClass} defaultValue={v(`${k}_name` as keyof Profile)} />
          </FormField>
          <FormField label="No. WhatsApp" htmlFor={`${k}_phone`} error={fe[`${k}_phone`]}>
            <input id={`${k}_phone`} name={`${k}_phone`} type="tel" className={inputClass} defaultValue={p(`${k}_phone` as keyof KlubPrivate)} placeholder="0812xxxxxxx" />
          </FormField>
        </div>
      ))}
      <p className="text-[12px] text-slate-500">Nama pengurus dan periode tampil di halaman klub publik. Nomor WhatsApp pengurus hanya terlihat oleh Pengurus Provinsi, Pengurus Cabang wilayahnya, dan akun klub ini.</p>
    </div>
  );
}
