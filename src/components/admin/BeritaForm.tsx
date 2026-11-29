"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Loader2, Save } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import ImageUpload from "@/components/admin/ImageUpload";
import RichEditor from "@/components/admin/RichEditor";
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
      <div className="lg:col-span-2 space-y-6 bg-white rounded-2xl border border-slate-200 p-6">
        <FormField label="Judul" htmlFor="title" error={fe.title}>
          <input
            id="title" name="title" className={inputClass} value={title} required
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
          />
        </FormField>

        <FormField label="Slug (URL)" htmlFor="slug" error={fe.slug} hint={`Tampil di /berita/${slug || "..."}`}>
          <input
            id="slug" name="slug" className={inputClass} value={slug} required
            onChange={(e) => { setSlugTouched(true); setSlug(e.target.value); }}
            onBlur={(e) => setSlug(slugify(e.target.value))}
          />
        </FormField>

        <FormField label="Ringkasan" htmlFor="excerpt" error={fe.excerpt} hint="Tampil di daftar berita dan preview media sosial.">
          <textarea id="excerpt" name="excerpt" rows={3} className={inputClass} defaultValue={initial?.excerpt} required />
        </FormField>

        <FormField label="Isi berita" error={fe.content}>
          <RichEditor name="content" defaultValue={initial?.content ?? ""} />
        </FormField>
      </div>

      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <FormField label="Gambar utama" error={fe.image}>
            <ImageUpload name="image" folder="berita" defaultValue={initial?.image} />
          </FormField>

          <FormField label="Kategori" htmlFor="category" error={fe.category}>
            <input id="category" name="category" list="berita-categories" className={inputClass} defaultValue={initial?.category ?? ""} required />
            <datalist id="berita-categories">
              {BERITA_CATEGORIES.map((c) => <option key={c} value={c} />)}
            </datalist>
          </FormField>

          <FormField label="Tanggal terbit" htmlFor="published_at" error={fe.published_at}>
            <input
              id="published_at" name="published_at" type="datetime-local" className={inputClass}
              defaultValue={toLocalInput(initial?.published_at ?? new Date().toISOString())} required
            />
          </FormField>

          <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
            <input type="checkbox" name="is_published" defaultChecked={initial?.is_published ?? true} className="w-4 h-4 accent-foni-navy" />
            Terbitkan (tampil di situs)
          </label>
          <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
            <input type="checkbox" name="featured" defaultChecked={initial?.featured ?? false} className="w-4 h-4 accent-foni-navy" />
            Sorotan utama
          </label>
        </div>

        {state?.error ? (
          <p role="alert" className="text-sm font-medium text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
            {state.error}
          </p>
        ) : null}

        <div className="flex items-center gap-3">
          <button
            type="submit" disabled={pending}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust disabled:opacity-60"
          >
            {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Simpan
          </button>
          <Link href="/admin/berita" className="px-5 py-3 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200">
            Batal
          </Link>
        </div>
      </div>
    </form>
  );
}
