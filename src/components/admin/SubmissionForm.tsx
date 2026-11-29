"use client";

import { useActionState, useState } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import MultiFileUpload from "@/components/admin/MultiFileUpload";
import { selectClass, textareaClass } from "@/components/admin/ui";
import { EXTRA_FIELDS, PRIORITIES, SUBMISSION_TYPES, type SubmissionRow, type SubmissionType } from "@/lib/validations/submission";
import type { SubmissionFormState } from "@/app/(admin)/admin/(dashboard)/pengajuan/actions";

export default function SubmissionForm({
  action,
  initial,
  folder,
  targetLabel,
  allowedTypes,
  klubs = [],
  defaultType,
  defaultExtra = {},
}: {
  action: (prev: SubmissionFormState, formData: FormData) => Promise<SubmissionFormState>;
  initial?: SubmissionRow;
  folder: string;
  targetLabel: string;
  /** Jenis yang boleh dipilih peran ini (default: semua). */
  allowedTypes?: SubmissionType[];
  /** Pilihan klub untuk field bertipe "klub" (permohonan akun klub). */
  klubs?: { id: string; name: string }[];
  defaultType?: SubmissionType;
  defaultExtra?: Record<string, string>;
}) {
  const [state, formAction, pending] = useActionState<SubmissionFormState, FormData>(action, undefined);
  const types = (Object.keys(SUBMISSION_TYPES) as SubmissionType[]).filter((t) => !allowedTypes || allowedTypes.includes(t));
  const [type, setType] = useState<SubmissionType>(initial?.type ?? (defaultType && types.includes(defaultType) ? defaultType : types[0]));
  const fe = (state?.fieldErrors ?? {}) as Record<string, string | undefined>;
  const extra = initial?.data ?? defaultExtra;

  return (
    <form action={formAction} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <input type="hidden" name="folder" value={folder} />
      <div className="space-y-5 lg:col-span-2">
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <FormField label="Jenis pengajuan" htmlFor="type" error={fe.type} hint={SUBMISSION_TYPES[type].hint} required>
            <select id="type" name="type" className={selectClass} value={type} onChange={(e) => setType(e.target.value as SubmissionType)} disabled={Boolean(initial)}>
              {types.map((k) => <option key={k} value={k}>{SUBMISSION_TYPES[k].label}</option>)}
            </select>
            {initial ? <input type="hidden" name="type" value={initial.type} /> : null}
          </FormField>
          <FormField label="Judul" htmlFor="title" error={fe.title} required>
            <input id="title" name="title" className={inputClass} defaultValue={initial?.title} maxLength={150} required />
          </FormField>
          <FormField label="Uraian" htmlFor="description" error={fe.description} hint="Latar belakang, tujuan, dan hal yang dimohonkan." required>
            <textarea id="description" name="description" rows={6} className={textareaClass} defaultValue={initial?.description} required />
          </FormField>
        </div>

        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-[13.5px] font-bold text-foni-navy">Detail {SUBMISSION_TYPES[type].label.toLowerCase()}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {EXTRA_FIELDS[type].map((f) => {
              const id = `extra-${f.name}`, name = `extra.${f.name}`, val = extra[f.name];
              const wide = f.type === "textarea";
              return (
                <div key={f.name} className={wide ? "sm:col-span-2" : undefined}>
                  <FormField label={f.label} htmlFor={id} error={fe[name]} hint={f.hint} required={f.required}>
                    {f.type === "klub" ? (
                      <select id={id} name={name} className={selectClass} defaultValue={val !== undefined ? String(val) : ""} required={f.required}>
                        <option value="">Pilih klub…</option>
                        {klubs.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                      </select>
                    ) : f.type === "select" ? (
                      <select id={id} name={name} className={selectClass} defaultValue={val !== undefined ? String(val) : ""} required={f.required}>
                        <option value="">Pilih…</option>
                        {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : f.type === "textarea" ? (
                      <textarea id={id} name={name} rows={3} className={textareaClass} defaultValue={val !== undefined ? String(val) : ""} required={f.required} />
                    ) : (
                      <input id={id} name={name} type={f.type} className={inputClass} defaultValue={val !== undefined ? String(val) : ""} required={f.required} min={f.type === "number" ? 0 : undefined} />
                    )}
                  </FormField>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="space-y-5">
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <div className="rounded-md bg-foni-navy/[0.05] px-3 py-2 text-[12.5px] text-foni-navy">Ditujukan ke <span className="font-semibold">{targetLabel}</span></div>
          <FormField label="Prioritas" htmlFor="priority" error={fe.priority}>
            <select id="priority" name="priority" className={selectClass} defaultValue={initial?.priority ?? "normal"}>
              {Object.entries(PRIORITIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </FormField>
          <FormField label="Dibutuhkan sebelum" htmlFor="due_date" error={fe.due_date} hint="Opsional. Tenggat keputusan yang diharapkan.">
            <input id="due_date" name="due_date" type="date" className={inputClass} defaultValue={initial?.due_date ?? ""} />
          </FormField>
        </div>
        <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
          <FormField label="Lampiran" error={fe.files} hint="Proposal, surat, foto, atau draf peta.">
            <MultiFileUpload folder={folder} initial={initial?.submission_files ?? []} />
          </FormField>
        </div>
        <SubmitRow pending={pending} cancelHref="/admin/pengajuan" error={state?.error} label={initial ? "Simpan & ajukan ulang" : "Kirim pengajuan"} />
      </div>
    </form>
  );
}
