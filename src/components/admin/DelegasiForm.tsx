"use client";

import { useActionState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import { selectClass, textareaClass } from "@/components/admin/ui";
import { DELEGATION_STATUS, type DelegationRow } from "@/lib/validations/delegasi";
import type { DelegationFormState } from "@/app/(admin)/admin/(dashboard)/delegasi/actions";

export default function DelegasiForm({
  action, initial, events,
}: {
  action: (prev: DelegationFormState, formData: FormData) => Promise<DelegationFormState>;
  initial?: DelegationRow;
  events: { id: string; title: string }[];
}) {
  const [state, formAction, pending] = useActionState<DelegationFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="max-w-3xl space-y-4">
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <FormField label="Nama agenda" htmlFor="name" error={fe.name} hint="Contoh: FORNAS IX Sulawesi Tengah 2027." required>
          <input id="name" name="name" className={inputClass} defaultValue={initial?.name} required />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Tautkan ke event" htmlFor="event_id" error={fe.event_id} hint="Opsional, bila agenda sudah ada di menu Events.">
            <select id="event_id" name="event_id" className={selectClass} defaultValue={initial?.event_id ?? ""}>
              <option value="">Tidak ditautkan</option>
              {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
            </select>
          </FormField>
          <FormField label="Status" htmlFor="status" error={fe.status} hint="Draf: semua bisa diubah · Final: daftar atlet terkunci, hasil bisa diisi · Selesai: daftar & hasil terkunci.">
            <select id="status" name="status" className={selectClass} defaultValue={initial?.status ?? "draft"}>
              {Object.entries(DELEGATION_STATUS).map(([v, s]) => <option key={v} value={v}>{s.label}</option>)}
            </select>
          </FormField>
          <FormField label="Penyelenggara" htmlFor="organizer" error={fe.organizer}><input id="organizer" name="organizer" className={inputClass} defaultValue={initial?.organizer ?? ""} placeholder="KORMI, IOF, Pengprov lain…" /></FormField>
          <FormField label="Lokasi" htmlFor="location" error={fe.location}><input id="location" name="location" className={inputClass} defaultValue={initial?.location ?? ""} /></FormField>
          <FormField label="Tanggal mulai" htmlFor="starts_at" error={fe.starts_at}><input id="starts_at" name="starts_at" type="date" className={inputClass} defaultValue={initial?.starts_at ?? ""} /></FormField>
          <FormField label="Tanggal selesai" htmlFor="ends_at" error={fe.ends_at}><input id="ends_at" name="ends_at" type="date" className={inputClass} defaultValue={initial?.ends_at ?? ""} /></FormField>
        </div>
        <FormField label="Catatan" htmlFor="notes" error={fe.notes} hint="Keberangkatan, akomodasi, kontak panitia, dsb.">
          <textarea id="notes" name="notes" rows={4} className={textareaClass} defaultValue={initial?.notes ?? ""} />
        </FormField>
      </div>
      <SubmitRow pending={pending} cancelHref={initial ? `/admin/delegasi/${initial.id}` : "/admin/delegasi"} error={state?.error} label={initial ? "Simpan" : "Simpan & atur kategori"} />
    </form>
  );
}
