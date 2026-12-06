"use client";

import { useActionState, useState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import { selectClass, textareaClass } from "@/components/admin/ui";
import ImageUpload from "@/components/admin/ImageUpload";
import EventContactsField from "@/components/admin/EventContactsField";
import { EVENT_CATEGORIES, EVENT_DESCRIPTION_MAX, EVENT_STATUSES, EVENT_TYPES, type EventRow } from "@/lib/validations/events";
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
  const [descLen, setDescLen] = useState(initial?.description?.length ?? 0);

  return (
    <form action={formAction} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-5 rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <FormField required label="Judul" htmlFor="title" error={fe.title}>
          <input id="title" name="title" className={inputClass} defaultValue={initial?.title} required />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField required label="Tanggal mulai" htmlFor="starts_at" error={fe.starts_at}>
            <input id="starts_at" name="starts_at" type="date" className={inputClass} defaultValue={initial?.starts_at ?? ""} required />
          </FormField>
          <FormField label="Tanggal selesai" htmlFor="ends_at" error={fe.ends_at} hint="Kosongkan jika satu hari.">
            <input id="ends_at" name="ends_at" type="date" className={inputClass} defaultValue={initial?.ends_at ?? ""} />
          </FormField>
        </div>

        <FormField required label="Lokasi" htmlFor="location" error={fe.location}>
          <input id="location" name="location" className={inputClass} defaultValue={initial?.location} required />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <FormField required label="Tipe" htmlFor="type" error={fe.type} hint="Pilih dari daftar atau ketik sendiri.">
            <input id="type" name="type" list="event-types" className={inputClass} defaultValue={initial?.type} required />
            <datalist id="event-types">{EVENT_TYPES.map((t) => <option key={t} value={t} />)}</datalist>
          </FormField>
          <FormField label="Penyelenggara" htmlFor="organizer" error={fe.organizer}>
            <input id="organizer" name="organizer" className={inputClass} defaultValue={initial?.organizer ?? ""} />
          </FormField>
        </div>

        <FormField label="Deskripsi" htmlFor="description" error={fe.description}
          hint={`Opsional. Ceritakan event, kelas yang dilombakan, syarat peserta, dan perlengkapan. Pisahkan paragraf dengan baris kosong; baris berawalan "- " menjadi daftar; tautan otomatis bisa diklik. ${descLen}/${EVENT_DESCRIPTION_MAX} karakter.`}>
          <textarea id="description" name="description" rows={9} maxLength={EVENT_DESCRIPTION_MAX} className={textareaClass} defaultValue={initial?.description ?? ""}
            onChange={(e) => setDescLen(e.target.value.length)}
            placeholder={"Pra Seleksi I menuju FORNAS IX 2027 dengan format Labyrinth-O.\n\nPerlengkapan:\n- Kompas (jika ada)\n- Botol minum\n- Pakaian olahraga & sepatu"} />
        </FormField>

        <FormField label="Tautan pendaftaran" htmlFor="registration_link" error={fe.registration_link} hint="Tombol daftar tampil jika status Pendaftaran dibuka.">
          <input id="registration_link" name="registration_link" type="url" className={inputClass} defaultValue={initial?.registration_link ?? ""} placeholder="https://" />
        </FormField>

        <FormField label="Kontak informasi" error={fe.contacts} hint="Opsional, maks 5. Isi label (mis. WhatsApp Humas (Ferry)) dan nomornya; nomor HP otomatis menjadi tombol WhatsApp di halaman event.">
          <EventContactsField initial={initial?.contacts} />
        </FormField>
      </div>

      <div className="space-y-6">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
          <FormField label="Poster / gambar" error={fe.image} hint="Opsional. Tanpa gambar, logo FONI yang tampil.">
            <ImageUpload name="image" folder="events" guide="event" defaultValue={initial?.image ?? ""} />
          </FormField>

          <FormField label="Kategori" htmlFor="category" error={fe.category}>
            <select id="category" name="category" className={selectClass} defaultValue={initial?.category ?? "Event"}>
              {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </FormField>

          <FormField label="Status" htmlFor="status" error={fe.status}>
            <select id="status" name="status" className={selectClass} defaultValue={initial?.status ?? "upcoming"}>
              {EVENT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </FormField>

          <label className="flex items-start gap-2.5 text-[13.5px] text-slate-700">
            <input type="checkbox" name="show_in_calendar" defaultChecked={initial?.show_in_calendar ?? true} className="mt-0.5 h-4 w-4 accent-foni-navy" />
            <span>Tampilkan di Kalender Kegiatan<span className="block text-[12px] text-slate-400">Jika tidak dicentang, event tetap tampil di daftar event tetapi tidak muncul di kalender.</span></span>
          </label>
        </div>

        <SubmitRow pending={pending} cancelHref="/admin/events" error={state?.error} />
      </div>
    </form>
  );
}
