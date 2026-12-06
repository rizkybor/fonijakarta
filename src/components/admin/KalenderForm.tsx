"use client";

import { useActionState, useMemo, useState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import { selectClass, textareaClass } from "@/components/admin/ui";
import { KALENDER_KINDS, kindForEvent, type KalenderRow, type LinkableEvent } from "@/lib/kalender";
import { fmtDate } from "@/lib/datetime";
import { todayJakarta } from "@/lib/events";
import type { KalenderFormState } from "@/app/(admin)/admin/(dashboard)/kalender/actions";

type Props = {
  action: (p: KalenderFormState, fd: FormData) => Promise<KalenderFormState>;
  initial?: KalenderRow;
  /** Event yang belum punya agenda; null = migrasi 5100 belum dijalankan. */
  events?: LinkableEvent[] | null;
};

export default function KalenderForm({ action, initial, events }: Props) {
  const [state, formAction, pending] = useActionState<KalenderFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  const [eventId, setEventId] = useState(initial?.event_id ?? "");
  // Saat event dipilih, field diisi ulang dari event (remount lewat key); tanpa pilihan baru, pakai nilai awal.
  const [prefill, setPrefill] = useState<LinkableEvent | null>(null);
  const today = todayJakarta();
  const [upcoming, past] = useMemo(() => {
    const list = events ?? [];
    const up = list.filter((e) => (e.ends_at ?? e.starts_at ?? today) >= today).sort((a, b) => (a.starts_at ?? "").localeCompare(b.starts_at ?? ""));
    return [up, list.filter((e) => !up.includes(e))];
  }, [events, today]);
  const linked = (events ?? []).find((e) => e.id === eventId);
  const v = prefill
    ? { title: prefill.title, kind: kindForEvent(prefill.category), starts_on: prefill.starts_at ?? "", ends_on: prefill.ends_at && prefill.ends_at !== prefill.starts_at ? prefill.ends_at : "", location: prefill.location ?? "", link: "" }
    : { title: initial?.title, kind: initial?.kind ?? "latihan", starts_on: initial?.starts_on, ends_on: initial?.ends_on ?? "", location: initial?.location ?? "", link: initial?.link ?? "" };
  const opt = (e: LinkableEvent) => <option key={e.id} value={e.id}>{e.starts_at ? `${fmtDate(e.starts_at)} · ` : ""}{e.title}</option>;
  return (
    <form action={formAction} className="max-w-2xl space-y-4">
      {events ? (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-5">
          <FormField label="Kaitkan dengan event" htmlFor="event_id" error={fe.event_id}
            hint={events.length || eventId ? "Opsional. Pilih event yang belum ada di kalender; judul, tanggal, lokasi, dan jenis terisi otomatis dan masih bisa diubah." : "Semua event sudah dikaitkan ke agenda kalender."}>
            <select id="event_id" name="event_id" className={selectClass} value={eventId}
              onChange={(e) => { setEventId(e.target.value); setPrefill((events ?? []).find((x) => x.id === e.target.value) ?? null); }}>
              <option value="">Tidak dikaitkan (agenda mandiri)</option>
              {upcoming.length ? <optgroup label="Event mendatang">{upcoming.map(opt)}</optgroup> : null}
              {past.length ? <optgroup label="Event yang sudah lewat">{past.map(opt)}</optgroup> : null}
            </select>
          </FormField>
          {linked ? <p className="text-[12px] text-slate-500">Agenda ini menggantikan tampilan otomatis event tersebut di kalender, jadi event tidak muncul dua kali. Kosongkan Tautan agar agenda mengarah ke halaman event.</p> : null}
        </div>
      ) : null}
      <div key={prefill?.id ?? "awal"} className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <FormField label="Judul agenda" htmlFor="title" error={fe.title} required>
          <input id="title" name="title" className={inputClass} defaultValue={v.title} required placeholder="Latihan rutin Senayan" />
        </FormField>
        <FormField label="Jenis" htmlFor="kind" error={fe.kind} required>
          <select id="kind" name="kind" className={selectClass} defaultValue={v.kind}>
            {KALENDER_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Tanggal mulai" htmlFor="starts_on" error={fe.starts_on} required>
            <input id="starts_on" name="starts_on" type="date" className={inputClass} defaultValue={v.starts_on} required />
          </FormField>
          <FormField label="Tanggal selesai" htmlFor="ends_on" error={fe.ends_on} hint="Kosongkan bila satu hari.">
            <input id="ends_on" name="ends_on" type="date" className={inputClass} defaultValue={v.ends_on} />
          </FormField>
          <FormField label="Jam mulai" htmlFor="start_time" error={fe.start_time} hint="Kosongkan untuk agenda seharian.">
            <input id="start_time" name="start_time" type="time" className={inputClass} defaultValue={initial?.start_time?.slice(0, 5) ?? ""} />
          </FormField>
          <FormField label="Jam selesai" htmlFor="end_time" error={fe.end_time}>
            <input id="end_time" name="end_time" type="time" className={inputClass} defaultValue={initial?.end_time?.slice(0, 5) ?? ""} />
          </FormField>
        </div>
        <FormField label="Lokasi" htmlFor="location" error={fe.location}>
          <input id="location" name="location" className={inputClass} defaultValue={v.location} />
        </FormField>
        <FormField label="Tautan" htmlFor="link" error={fe.link} hint={eventId ? "Opsional. Kosongkan agar agenda mengarah ke halaman event." : "Opsional, mis. formulir pendaftaran."}>
          <input id="link" name="link" type="url" className={inputClass} defaultValue={v.link} placeholder="https://" />
        </FormField>
        <FormField label="Catatan internal" htmlFor="notes" error={fe.notes} hint="Tidak tampil di situs.">
          <textarea id="notes" name="notes" rows={2} className={textareaClass} defaultValue={initial?.notes ?? ""} />
        </FormField>
        <label className="flex items-center gap-2 text-[13px] font-medium text-slate-700">
          <input type="checkbox" name="is_published" defaultChecked={initial?.is_published ?? true} className="h-4 w-4 accent-foni-navy" /> Tampilkan di kalender situs
        </label>
      </div>
      <SubmitRow pending={pending} cancelHref="/admin/kalender" error={state?.error} />
    </form>
  );
}
