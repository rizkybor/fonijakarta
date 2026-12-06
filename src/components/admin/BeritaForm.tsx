"use client";

import { useActionState, useState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import { textareaClass } from "@/components/admin/ui";
import ImageUpload from "@/components/admin/ImageUpload";
import MetaDescriptionField from "@/components/admin/MetaDescriptionField";
import dynamic from "next/dynamic";

const RichEditor = dynamic(() => import("@/components/admin/RichEditor"), {
  ssr: false,
  loading: () => <div className="min-h-[360px] animate-pulse rounded-md border border-slate-200 bg-slate-50" />,
});
import { slugify } from "@/lib/slug";
import { BERITA_CATEGORIES, type Berita } from "@/lib/validations/berita";
import type { BeritaFormState } from "@/app/(admin)/admin/(dashboard)/berita/actions";

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function BeritaForm({
  action,
  initial,
}: {
  action: (prev: BeritaFormState, formData: FormData) => Promise<BeritaFormState>;
  initial?: Berita;
}) {
  const [state, formAction, pending] = useActionState<BeritaFormState, FormData>(action, undefined);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-5 rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <FormField required label="Judul" htmlFor="title" error={fe.title}>
          <input
            id="title" name="title" className={inputClass} value={title} required
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
          />
        </FormField>

        <FormField required label="Slug (URL)" htmlFor="slug" error={fe.slug} hint={`Tampil di /berita/${slug || "..."}`}>
          <input
            id="slug" name="slug" className={inputClass} value={slug} required
            onChange={(e) => { setSlugTouched(true); setSlug(e.target.value); }}
            onBlur={(e) => setSlug(slugify(e.target.value))}
          />
        </FormField>

        <FormField required label="Ringkasan" htmlFor="excerpt" error={fe.excerpt} hint="Tampil di daftar berita. Juga dipakai untuk pratinjau tautan bila Meta description kosong.">
          <textarea id="excerpt" name="excerpt" rows={3} className={textareaClass} defaultValue={initial?.excerpt} required />
        </FormField>
        <FormField label="Meta description" htmlFor="meta_description" error={fe.meta_description} hint="Opsional. Untuk Google dan pratinjau tautan (WhatsApp, media sosial). Bila kosong, ringkasan dipakai.">
          <MetaDescriptionField defaultValue={initial?.meta_description} title={title} slug={slug} />
        </FormField>

        <FormField required label="Isi berita" error={fe.content}>
          <RichEditor name="content" defaultValue={initial?.content ?? ""} />
        </FormField>
      </div>

      <div className="space-y-6">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
          <FormField required label="Gambar utama" error={fe.image}>
            <ImageUpload name="image" folder="berita" guide="berita" defaultValue={initial?.image} />
          </FormField>
          <FormField label="Sumber gambar" htmlFor="image_credit" error={fe.image_credit} hint="Opsional. Nama fotografer, media, atau pemilik gambar.">
            <input id="image_credit" name="image_credit" className={inputClass} defaultValue={initial?.image_credit ?? ""} maxLength={140} placeholder="Mis. Dok. FONI DKI Jakarta / Antara Foto" />
          </FormField>
          <FormField label="Link sumber gambar" htmlFor="image_credit_url" error={fe.image_credit_url} hint="Opsional. Tautan ke halaman asal gambar.">
            <input id="image_credit_url" name="image_credit_url" type="url" className={inputClass} defaultValue={initial?.image_credit_url ?? ""} placeholder="https://"/>
          </FormField>

          <FormField required label="Kategori" htmlFor="category" error={fe.category}>
            <input id="category" name="category" list="berita-categories" className={inputClass} defaultValue={initial?.category ?? ""} required />
            <datalist id="berita-categories">
              {BERITA_CATEGORIES.map((c) => <option key={c} value={c} />)}
            </datalist>
          </FormField>

          <FormField required label="Tanggal terbit" htmlFor="published_at" error={fe.published_at}>
            <input
              id="published_at" name="published_at" type="datetime-local" className={inputClass}
              defaultValue={toLocalInput(initial?.published_at ?? new Date().toISOString())} required
            />
          </FormField>

          <label className="flex items-center gap-2.5 text-[13.5px] text-slate-700">
            <input type="checkbox" name="is_published" defaultChecked={initial?.is_published ?? true} className="h-4 w-4 accent-foni-navy" />
            Terbitkan (tampil di situs)
          </label>
          <label className="flex items-center gap-2.5 text-[13.5px] text-slate-700">
            <input type="checkbox" name="featured" defaultChecked={initial?.featured ?? false} className="h-4 w-4 accent-foni-navy" />
            Sorotan utama
          </label>
        </div>

        <SubmitRow pending={pending} cancelHref="/admin/berita" error={state?.error} />
      </div>
    </form>
  );
}
