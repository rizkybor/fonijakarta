"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import { BadgeCheck, CheckCircle2, Circle, ImageIcon, Shield, UserPlus, KeyRound } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { selectClass } from "@/components/admin/ui";
import SubmitRow from "@/components/admin/SubmitRow";
import { KlubContactFields, KlubOfficerFields } from "@/components/admin/KlubProfileFields";
import ImageUpload from "@/components/admin/ImageUpload";
import { cn } from "@/lib/utils";
import { REGIONS } from "@/lib/regions";
import type { KlubPrivate, KlubRow } from "@/lib/validations/klub";
import type { KlubFormState } from "@/app/(admin)/admin/(dashboard)/klub/actions";

export default function KlubForm({
  action,
  initial,
  lockedRegion,
  preview = false,
  readOnly = false,
  privateInitial,
}: {
  action: (prev: KlubFormState, formData: FormData) => Promise<KlubFormState>;
  lockedRegion?: string | null;
  initial?: KlubRow;
  /** Tata letak lebar dengan pratinjau kartu klub (halaman tambah). */
  preview?: boolean;
  /** Baca-saja: semua isian dinonaktifkan dan tombol simpan disembunyikan. */
  readOnly?: boolean;
  /** Nomor WhatsApp pengurus (tabel klub_private). */
  privateInitial?: Partial<KlubPrivate> | null;
}) {
  const [state, formAction, pending] = useActionState<KlubFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  const [name, setName] = useState(initial?.name ?? "");
  const [region, setRegion] = useState(lockedRegion ?? initial?.region ?? "Jakarta Pusat");
  const [registered, setRegistered] = useState(initial?.registered ?? true);
  const [logo, setLogo] = useState(initial?.logo ?? "");
  const [banner, setBanner] = useState(initial?.banner ?? "");

  const section = (n: number, title: string, desc: string, body: React.ReactNode) => (
    <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
      <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-3">
        <span className="font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foni-navy text-[12px] text-white">{n}</span>
        <div><h2 className="text-[13.5px] font-bold text-foni-navy">{title}</h2><p className="text-[12.5px] text-slate-500">{desc}</p></div>
      </div>
      <div className="space-y-4 px-5 py-4">{body}</div>
    </section>
  );

  const fields = (
    <>
      {section(1, "Identitas klub", "Nama resmi dan wilayah pembinaan klub.", (
        <>
          <div className="@container"><div className="grid grid-cols-1 gap-4 @lg:grid-cols-[1fr_220px]">
            <FormField required label="Nama klub" htmlFor="name" error={fe.name} hint="Gunakan nama resmi, misalnya “Monas Orienteering Club”.">
              <input id="name" name="name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoFocus={preview} />
            </FormField>
            <FormField label="Wilayah" htmlFor="region" error={fe.region} hint={lockedRegion ? "Sesuai wilayah akun Anda." : "Pengcab yang membina klub."} required>
              {lockedRegion ? (
                <>
                  <input type="hidden" name="region" value={lockedRegion} />
                  <input id="region" className={inputClass} value={lockedRegion} disabled />
                </>
              ) : (
                <select id="region" name="region" className={selectClass} value={region} onChange={(e) => setRegion(e.target.value)}>
                  {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              )}
            </FormField>
          </div></div>
          <label className={cn("flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 transition-colors", registered ? "border-foni-navy/30 bg-foni-navy/[0.03]" : "border-slate-200 hover:bg-slate-50")}>
            <input type="checkbox" name="registered" checked={registered} onChange={(e) => setRegistered(e.target.checked)} className="mt-0.5 h-4 w-4 accent-foni-navy" />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 text-[13.5px] font-medium text-slate-800"><BadgeCheck className={cn("h-4 w-4", registered ? "text-foni-orange" : "text-slate-300")} /> Terdaftar resmi di FONI DKI Jakarta</span>
              <span className="block text-[12.5px] text-slate-500">Klub terdaftar mendapat lencana di situs dan bisa dibuatkan akun Pengurus Klub.</span>
            </span>
          </label>
        </>
      ))}
      {section(2, "Identitas visual", "Opsional, bisa dilengkapi nanti. Tampil di direktori dan halaman klub.", (
        <div className="@container"><div className="grid grid-cols-1 gap-4 @md:grid-cols-[160px_1fr] @xl:grid-cols-[180px_1fr]">
          <FormField label="Logo" error={fe.logo}>
            <ImageUpload name="logo" folder="klub" guide="logo" defaultValue={initial?.logo ?? ""} onChange={setLogo} />
          </FormField>
          <FormField label="Banner" error={fe.banner} hint="Tampil di kepala halaman klub. Tanpa banner, klub memakai banner bawaan FONI DKI Jakarta.">
            <ImageUpload name="banner" folder="klub" guide="banner" defaultValue={initial?.banner ?? ""} onChange={setBanner} />
          </FormField>
        </div></div>
      ))}
      {section(3, "Profil & kontak", "Opsional. Tanggal berdiri, sekretariat, kontak resmi, dan media sosial klub.", (
        <KlubContactFields initial={initial ?? {}} fe={fe as Record<string, string | undefined>} />
      ))}
      {section(4, "Susunan pengurus klub", "Opsional. Periode kepengurusan serta ketua, sekretaris, dan bendahara.", (
        <KlubOfficerFields initial={initial ?? {}} priv={privateInitial} fe={fe as Record<string, string | undefined>} />
      ))}
    </>
  );

  if (!preview) {
    return (
      <form action={formAction}><fieldset disabled={readOnly} className="max-w-2xl space-y-4">
        {fields}
        {readOnly ? null : <SubmitRow pending={pending} cancelHref="/admin/klub" error={state?.error} label="Simpan" />}
      </fieldset></form>
    );
  }

  const steps = [
    { icon: Shield, label: "Simpan profil klub", done: name.trim().length >= 3 },
    { icon: ImageIcon, label: "Lengkapi logo & banner", done: Boolean(logo || banner) },
    { icon: UserPlus, label: "Tambahkan atlet", done: false },
    { icon: KeyRound, label: "Minta superadmin membuat akun Pengurus Klub", done: false },
  ];

  return (
    <form action={formAction} className="grid grid-cols-1 gap-5 xl:grid-cols-3">
      <div className="space-y-4 xl:col-span-2">
        {fields}
        <SubmitRow pending={pending} cancelHref="/admin/klub" error={state?.error} label="Simpan & tambah atlet" />
      </div>

      <aside className="space-y-4 xl:sticky xl:top-16 xl:self-start">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
          <div className="border-b border-slate-100 px-4 py-2.5 text-[11px] font-bold uppercase tracking-widest text-slate-400">Pratinjau di situs</div>
          <div className="relative h-24 overflow-hidden bg-foni-navy bg-cover bg-center" style={banner ? { backgroundImage: `url("${banner.replace(/"/g, "%22")}")` } : undefined} role={banner ? "img" : undefined} aria-label={banner ? "Banner klub" : undefined}>
            {banner ? null : (
              <svg className="absolute inset-0 h-full w-full opacity-20" aria-hidden="true"><defs><pattern id="pv" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 12h24M12 0v24" stroke="#fff" strokeWidth="0.6" /></pattern></defs><rect width="100%" height="100%" fill="url(#pv)" /></svg>
            )}
          </div>
          <div className="px-4 pb-4">
            <div className="relative z-10 -mt-7 flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border-2 border-white bg-white shadow-md">
              {logo ? <Image src={logo} alt="" width={56} height={56} unoptimized className="h-12 w-12 object-contain" /> : <Shield className="h-6 w-6 text-slate-300" />}
            </div>
            <div className={cn("mt-2 truncate text-[15px] font-bold", name ? "text-foni-navy" : "text-slate-300")}>{name || "Nama klub"}</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[12px] text-slate-500">
              <span>{region}</span>
              {registered ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-emerald-700"><BadgeCheck className="h-3 w-3" /> Terdaftar</span> : <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-slate-500">Belum terdaftar</span>}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-px rounded-lg bg-slate-100 text-center">
              {["0 atlet", "0 L", "0 P"].map((t) => <div key={t} className="bg-white py-1.5 text-[11.5px] text-slate-400 first:rounded-l-lg last:rounded-r-lg">{t}</div>)}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
          <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Langkah selanjutnya</div>
          <ol className="mt-2.5 space-y-2">
            {steps.map(({ icon: Icon, label, done }) => (
              <li key={label} className="flex items-center gap-2.5 text-[13px]">
                {done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" /> : <Circle className="h-4 w-4 shrink-0 text-slate-300" />}
                <Icon className="h-3.5 w-3.5 shrink-0 text-foni-orange" />
                <span className={done ? "text-slate-500 line-through" : "text-slate-700"}>{label}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[12px] text-slate-400">Setelah disimpan, Anda langsung diarahkan ke halaman klub untuk menambah atlet.</p>
        </div>
      </aside>
    </form>
  );
}
