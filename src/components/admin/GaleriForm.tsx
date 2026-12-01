"use client";

import { useActionState, useState } from "react";
import { Trophy } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import GaleriPhotos from "@/components/admin/GaleriPhotos";
import { selectClass, textareaClass } from "@/components/admin/ui";
import { GALERI_KINDS, slugify, type GaleriAlbum } from "@/lib/galeri";
import type { GaleriFormState } from "@/app/(admin)/admin/(dashboard)/galeri/actions";

export default function GaleriForm({ action, initial }: { action: (prev: GaleriFormState, fd: FormData) => Promise<GaleriFormState>; initial?: GaleriAlbum }) {
  const [state, formAction, pending] = useActionState<GaleriFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [prestasi, setPrestasi] = useState(initial?.is_prestasi ?? false);

  return (
    <form action={formAction} className="grid grid-cols-1 gap-5 xl:grid-cols-3">
      <div className="space-y-5 xl:col-span-2">
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <FormField label="Judul kegiatan" htmlFor="title" error={fe.title} required>
            <input id="title" name="title" className={inputClass} value={title} required
              onChange={(e) => { setTitle(e.target.value); if (!slugTouched) setSlug(slugify(e.target.value)); }} placeholder="Kejuaraan Orienteering Pelajar 2026" />
          </FormField>
          <FormField label="Alamat halaman (slug)" htmlFor="slug" error={fe.slug} hint={`fonijakarta.web.id/galeri/${slug || "…"}`} required>
            <input id="slug" name="slug" className={inputClass} value={slug} required onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Jenis kegiatan" htmlFor="kind" error={fe.kind} required>
              <select id="kind" name="kind" className={selectClass} defaultValue={initial?.kind ?? "kejuaraan"}>
                {GALERI_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
            </FormField>
            <FormField label="Tanggal" htmlFor="event_date" error={fe.event_date}>
              <input id="event_date" name="event_date" type="date" className={inputClass} defaultValue={initial?.event_date ?? ""} />
            </FormField>
            <FormField label="Lokasi" htmlFor="location" error={fe.location}>
              <input id="location" name="location" className={inputClass} defaultValue={initial?.location ?? ""} placeholder="GBK, Jakarta Pusat" />
            </FormField>
          </div>
          <FormField label="Cerita singkat" htmlFor="description" error={fe.description} hint="Opsional. Tampil di atas foto pada halaman kegiatan.">
            <textarea id="description" name="description" rows={4} className={textareaClass} defaultValue={initial?.description ?? ""} />
          </FormField>
        </div>

        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-[13.5px] font-bold text-foni-navy">Foto</h2>
          <GaleriPhotos initial={initial?.photos} initialCover={initial?.cover} error={fe.photos ?? fe.cover} />
        </div>
      </div>

      <div className="space-y-5">
        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <label className="flex items-start gap-3">
            <input type="checkbox" name="is_prestasi" checked={prestasi} onChange={(e) => setPrestasi(e.target.checked)} className="mt-0.5 h-4 w-4 accent-foni-navy" />
            <span>
              <span className="flex items-center gap-1.5 text-[13.5px] font-bold text-slate-900"><Trophy className="h-4 w-4 text-foni-orange" /> Album prestasi</span>
              <span className="block text-[12.5px] text-slate-500">Tampil di filter Prestasi dan diberi label capaian.</span>
            </span>
          </label>
          {prestasi ? (
            <FormField label="Capaian" htmlFor="achievement" error={fe.achievement} required hint="Mis. Juara Umum, 6 emas · 6 perak · 6 perunggu.">
              <input id="achievement" name="achievement" className={inputClass} defaultValue={initial?.achievement ?? ""} maxLength={140} />
            </FormField>
          ) : <input type="hidden" name="achievement" value="" />}
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <label className="flex items-start gap-3">
            <input type="checkbox" name="is_published" defaultChecked={initial?.is_published ?? true} className="mt-0.5 h-4 w-4 accent-foni-navy" />
            <span>
              <span className="block text-[13.5px] font-bold text-slate-900">Tampilkan di situs</span>
              <span className="block text-[12.5px] text-slate-500">Hilangkan centang untuk menyimpan sebagai draf.</span>
            </span>
          </label>
        </div>

        <SubmitRow pending={pending} cancelHref="/admin/galeri" error={state?.error} />
      </div>
    </form>
  );
}
