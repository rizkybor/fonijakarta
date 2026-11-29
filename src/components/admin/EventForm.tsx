"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Loader2, Save } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import ImageUpload from "@/components/admin/ImageUpload";
import { EVENT_CATEGORIES, EVENT_STATUSES, EVENT_TYPES, type EventRow } from "@/lib/validations/events";
import type { EventFormState } from "@/app/(admin)/admin/(dashboard)/events/actions";

export default function EventForm({
  action,
  initial,
}: {
  action: (prev: EventFormState, formData: FormData) => Promise<EventFormState>;
  initial?: EventRow;
}) {
  const [state, formAction, pending] = useActionState<EventFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6 bg-white rounded-2xl border border-slate-200 p-6">
        <FormField label="Judul" htmlFor="title" error={fe.title}>
          <input id="title" name="title" className={inputClass} defaultValue={initial?.title} required />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Tanggal mulai" htmlFor="starts_at" error={fe.starts_at}>
            <input id="starts_at" name="starts_at" type="date" className={inputClass} defaultValue={initial?.starts_at ?? ""} required />
          </FormField>
          <FormField label="Tanggal selesai" htmlFor="ends_at" error={fe.ends_at} hint="Kosongkan jika satu hari.">
            <input id="ends_at" name="ends_at" type="date" className={inputClass} defaultValue={initial?.ends_at ?? ""} />
          </FormField>
        </div>

        <FormField label="Lokasi" htmlFor="location" error={fe.location}>
          <input id="location" name="location" className={inputClass} defaultValue={initial?.location} required />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField label="Tipe" htmlFor="type" error={fe.type} hint="Pilih dari daftar atau ketik sendiri.">
            <input id="type" name="type" list="event-types" className={inputClass} defaultValue={initial?.type} required />
            <datalist id="event-types">{EVENT_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
          </FormField>
          <FormField label="Penyelenggara" htmlFor="organizer" error={fe.organizer}>
            <input id="organizer" name="organizer" className={inputClass} defaultValue={initial?.organizer ?? ""} />
          </FormField>
        </div>

        <FormField label="Tautan pendaftaran" htmlFor="registration_link" error={fe.registration_link} hint="Tombol daftar tampil jika status Pendaftaran dibuka.">
          <input id="registration_link" name="registration_link" type="url" className={inputClass} defaultValue={initial?.registration_link ?? ""} placeholder="https://" />
        </FormField>
      </div>

      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <FormField label="Poster / gambar" error={fe.image} hint="Opsional. Tanpa gambar, logo FONI yang tampil.">
            <ImageUpload name="image" folder="events" defaultValue={initial?.image ?? ""} />
          </FormField>

          <FormField label="Kategori" htmlFor="category" error={fe.category}>
            <select id="category" name="category" className={inputClass} defaultValue={initial?.category ?? "Event"}>
              {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </FormField>

          <FormField label="Status" htmlFor="status" error={fe.status}>
            <select id="status" name="status" className={inputClass} defaultValue={initial?.status ?? "upcoming"}>
              {EVENT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </FormField>
        </div>

        {state?.error ? (
          <p role="alert" className="text-sm font-medium text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{state.error}</p>
        ) : null}

        <div className="flex items-center gap-3">
          <button type="submit" disabled={pending} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust disabled:opacity-60">
            {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Simpan
          </button>
          <Link href="/admin/events" className="px-5 py-3 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200">Batal</Link>
        </div>
      </div>
    </form>
  );
}
