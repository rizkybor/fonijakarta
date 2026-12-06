"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import ImageUpload from "@/components/admin/ImageUpload";
import { selectClass, textareaClass } from "@/components/admin/ui";
import { ROLE_LABELS, ROLES } from "@/lib/auth/roles";
import { ANNOUNCEMENT_KINDS, type AnnouncementRow } from "@/lib/validations/pengumuman";
import type { AnnouncementFormState } from "@/app/(admin)/admin/(dashboard)/pengumuman/actions";

const toLocal = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");

export default function AnnouncementForm({ action, initial }: { action: (prev: AnnouncementFormState, formData: FormData) => Promise<AnnouncementFormState>; initial?: AnnouncementRow }) {
  const [state, formAction, pending] = useActionState<AnnouncementFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
        <FormField label="Judul" htmlFor="title" error={fe.title} required><input id="title" name="title" className={inputClass} defaultValue={initial?.title} maxLength={120} required /></FormField>
        <FormField label="Isi singkat" htmlFor="body" error={fe.body} hint="Satu sampai tiga kalimat."><textarea id="body" name="body" rows={3} className={textareaClass} defaultValue={initial?.body ?? ""} /></FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Jenis" htmlFor="kind" error={fe.kind}><select id="kind" name="kind" className={selectClass} defaultValue={initial?.kind ?? "info"}>{Object.entries(ANNOUNCEMENT_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></FormField>
          <FormField label="Urutan" htmlFor="sort_order" error={fe.sort_order} hint="Angka kecil tampil lebih dulu."><input id="sort_order" name="sort_order" type="number" min={0} className={inputClass} defaultValue={initial?.sort_order ?? 0} /></FormField>
          <FormField label="Tautan" htmlFor="link_href" error={fe.link_href} hint="Opsional, mis. tautan pendaftaran."><input id="link_href" name="link_href" type="url" className={inputClass} defaultValue={initial?.link_href ?? ""} placeholder="https://" /></FormField>
          <FormField label="Label tautan" htmlFor="link_label" error={fe.link_label}><input id="link_label" name="link_label" className={inputClass} defaultValue={initial?.link_label ?? ""} placeholder="Daftar sekarang" /></FormField>
          <FormField label="Tampil mulai" htmlFor="starts_at" error={fe.starts_at} hint="Kosongkan untuk langsung."><input id="starts_at" name="starts_at" type="datetime-local" className={inputClass} defaultValue={toLocal(initial?.starts_at ?? null)} /></FormField>
          <FormField label="Tampil sampai" htmlFor="ends_at" error={fe.ends_at} hint="Kosongkan bila tanpa batas."><input id="ends_at" name="ends_at" type="datetime-local" className={inputClass} defaultValue={toLocal(initial?.ends_at ?? null)} /></FormField>
        </div>
        <FormField label="Penerima" error={fe.audience} hint="Dashboard siapa saja yang menampilkan banner ini." required>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {ROLES.map((r) => (
              <label key={r} className="flex items-center gap-2 text-[13.5px] text-slate-700"><input type="checkbox" name="audience" value={r} defaultChecked={initial ? initial.audience.includes(r) : true} className="h-4 w-4 accent-foni-navy" />{ROLE_LABELS[r]}</label>
            ))}
          </div>
        </FormField>
        <label className="flex items-center gap-2.5 text-[13.5px] text-slate-700"><input type="checkbox" name="is_active" defaultChecked={initial?.is_active ?? true} className="h-4 w-4 accent-foni-navy" />Aktif (tampil di dashboard)</label>
      </div>
      <div className="space-y-5">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <FormField label="Gambar banner" error={fe.image} hint="Opsional, lanskap. Tampil di atas judul."><ImageUpload name="image" folder="logos" guide="pengumuman" defaultValue={initial?.image ?? ""} /></FormField>
        </div>
        <SubmitRow pending={pending} cancelHref="/admin/pengumuman" error={state?.error} />
      </div>
    </form>
  );
}
