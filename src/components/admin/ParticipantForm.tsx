"use client";

import { useActionState, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { AlertTriangle, BadgeCheck, Loader2, Plus } from "lucide-react";
import FormField, { inputClass } from "@/components/admin/FormField";
import SubmitRow from "@/components/admin/SubmitRow";
import { Notice, buttonClass, selectClass, textareaClass } from "@/components/admin/ui";
import { allowedClasses, resolveEventClass } from "@/lib/eventClasses";
import { ORIGIN_TYPES, PARTICIPANT_STATUSES, rupiah, suggestClass, type OriginType, type ParticipantRow, type ParticipantStatus } from "@/lib/participants";
import { PAYMENT_METHODS, PAYMENT_STATUSES, type PaymentMethod, type PaymentStatus, type RegistrationMode } from "@/lib/validations/events";
import type { KlubAthlete, ParticipantFormState } from "@/app/(admin)/admin/(dashboard)/peserta/actions";

type Klub = { id: string; name: string; region: string; registered: boolean };

export default function ParticipantForm({
  action, loadAthletes, klubs, mode, eventYear, classes = null, initial, onsite = false, isCabang = false, cancelHref, payment = null, inline, defaultKlubId, defaultName,
}: {
  action: (prev: ParticipantFormState, formData: FormData) => Promise<ParticipantFormState>;
  loadAthletes: (klubId: string) => Promise<{ athletes: KlubAthlete[]; error?: string }>;
  klubs: Klub[];
  mode: RegistrationMode;
  eventYear: number;
  /** Kelas yang dibuka di event (null = semua). */
  classes?: string[] | null;
  initial?: ParticipantRow | null;
  onsite?: boolean;
  isCabang?: boolean;
  cancelHref: string;
  /** Event berbayar: biaya default per peserta. null = event gratis. */
  payment?: { fee: number } | null;
  /** Mode panel samping: tidak pindah halaman; onSaved dipanggil setelah tersimpan (again = "Simpan & tambah lagi"). */
  inline?: { onSaved: (name: string, again: boolean, klubId: string) => void; onCancel: () => void };
  /** Klub terpilih awal (mis. sama dengan peserta sebelumnya saat "tambah lagi"). */
  defaultKlubId?: string;
  /** Nama awal (mis. dari kata kunci pencarian registrasi ulang). */
  defaultName?: string;
}) {
  const [state, formAction, pending] = useActionState<ParticipantFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  const klubOnly = mode !== "umum" || isCabang;
  /** Antar klub: klub boleh dikosongkan (peserta ditandai Tanpa klub), kecuali Pengurus Cabang & event internal. */
  const klubOptional = mode === "antar_klub" && !isCabang;
  const [origin, setOrigin] = useState<OriginType>(initial?.origin_type ?? (klubOnly ? "klub" : "klub"));
  const [klubId, setKlubId] = useState(initial?.klub_id ?? defaultKlubId ?? "");
  const again = useRef(false);
  const [athleteId, setAthleteId] = useState(initial?.athlete_id ?? "");
  const [athletes, setAthletes] = useState<KlubAthlete[] | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [loading, startLoad] = useTransition();
  const [name, setName] = useState(initial?.name ?? defaultName ?? "");
  const [gender, setGender] = useState<string>(initial?.gender ?? "");
  const [birth, setBirth] = useState(initial?.birth_year ? String(initial.birth_year) : "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [cls, setCls] = useState(initial?.class ?? "");
  const [payStatus, setPayStatus] = useState<PaymentStatus>(initial?.payment_status ?? "unpaid");
  const [feeText, setFeeText] = useState(initial?.fee_amount != null ? String(initial.fee_amount) : "");
  const due = Number(feeText.replace(/\D/g, "")) || payment?.fee || 0;

  useEffect(() => {
    if (state?.ok && inline) inline.onSaved(state.saved ?? "", again.current, klubId);
    // Hanya saat hasil simpan baru (state.at) masuk.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.at]);

  useEffect(() => {
    if (!klubId) return;
    let alive = true;
    startLoad(async () => {
      const r = await loadAthletes(klubId);
      if (!alive) return;
      setAthletes(r.athletes); setLoadErr(r.error ?? null);
    });
    return () => { alive = false; };
  }, [klubId, loadAthletes]);

  const pickAthlete = (id: string) => {
    setAthleteId(id);
    const a = athletes?.find((x) => x.id === id);
    if (!a) return;
    setName(a.name);
    if (a.gender) setGender(a.gender);
    if (a.birth_year) setBirth(String(a.birth_year));
    if (a.phone && !phone) setPhone(a.phone);
  };
  // Kelas (migrasi 7000): otomatis = kelas sesuai usia; boleh pilih kelas di atas usia, tidak boleh di bawahnya.
  const age = Number(birth) ? eventYear - Number(birth) : null;
  const rawAuto = suggestClass(gender, Number(birth) || null, eventYear);
  const auto = resolveEventClass(null, rawAuto, age, classes, gender).cls;
  const options = allowedClasses(gender, age, classes);
  const useKlub = klubOnly || origin === "klub";
  const klub = klubs.find((k) => k.id === klubId);
  const selectableKlubs = klubs.filter((k) => mode === "umum" || k.registered || k.id === initial?.klub_id);

  return (
    <form action={formAction} className={inline ? "@container flex min-h-full flex-col" : "@container max-w-3xl space-y-5"}>
      <Body inline={Boolean(inline)}>
      <input type="hidden" name="origin_type" value={useKlub ? "klub" : origin} />
      <input type="hidden" name="athlete_id" value={useKlub ? athleteId : ""} />
      {inline && initial ? <input type="hidden" name="_pid" value={initial.id} /> : null}

      <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-[14px] font-semibold text-slate-900">Asal peserta</h2>
        {!klubOnly ? (
          <div className="flex flex-wrap gap-2">
            {(Object.keys(ORIGIN_TYPES) as OriginType[]).map((o) => (
              <label key={o} className={`cursor-pointer rounded-full border px-3 py-1.5 text-[12.5px] font-medium ${origin === o ? "border-foni-navy bg-foni-navy text-white" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>
                <input type="radio" className="sr-only" checked={origin === o} onChange={() => setOrigin(o)} />{ORIGIN_TYPES[o]}
              </label>
            ))}
          </div>
        ) : null}

        {useKlub ? (
          <div className="grid grid-cols-1 gap-4 @md:grid-cols-2">
            <FormField label="Klub" htmlFor="klub_id" error={fe.klub_id} required={!klubOptional}
              hint={klubOptional ? "Klub berstatus terdaftar di FONI DKI Jakarta. Kosongkan bila peserta tidak punya klub." : mode === "antar_klub" ? "Hanya klub berstatus terdaftar di FONI DKI Jakarta." : isCabang ? "Klub di wilayah Anda." : undefined}>
              <select id="klub_id" name="klub_id" className={selectClass} value={klubId} required={!klubOptional}
                onChange={(e) => { setKlubId(e.target.value); setAthleteId(""); setAthletes(null); }}>
                <option value="">{klubOptional ? "— Tanpa klub —" : "Pilih klub…"}</option>
                {selectableKlubs.map((k) => <option key={k.id} value={k.id}>{k.name} ({k.region}){k.registered ? "" : " · belum terdaftar"}</option>)}
              </select>
            </FormField>
            <FormField label="Atlet SISDAT" htmlFor="athlete_pick" error={fe.athlete_id ?? loadErr ?? undefined}
              hint={klubId ? "Pilih bila atlet sudah terdaftar; data diisi otomatis." : "Pilih klub dulu."}>
              <div className="relative">
                <select id="athlete_pick" className={selectClass} value={athleteId} disabled={!klubId || loading} onChange={(e) => pickAthlete(e.target.value)}>
                  <option value="">— Belum terdaftar sebagai atlet (isi manual) —</option>
                  {(athletes ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}{a.class ? ` · ${a.class}` : ""}{a.member_no ? "" : " · belum FIDI"}{a.inactive ? " · nonaktif" : ""}</option>)}
                </select>
                {loading ? <Loader2 className="absolute right-9 top-2.5 h-4 w-4 animate-spin text-slate-400" /> : null}
              </div>
            </FormField>
            {klubOptional && !klubId ? (
              <div className="@md:col-span-2 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span><b>Tanpa klub.</b> Peserta tetap boleh ikut dan ditandai <b>Tanpa klub</b> di daftar peserta, registrasi ulang, dan ekspor. Isi sekolah/instansi bila ada.</span>
              </div>
            ) : klubId && !athleteId ? (
              <div className="@md:col-span-2 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span><b>Belum terdaftar sebagai atlet.</b> Peserta tetap boleh ikut; catatan ini tampil di daftar, registrasi ulang, dan ekspor agar {klub?.name ?? "klub"} bisa mendaftarkannya.</span>
              </div>
            ) : klubId && athleteId ? (
              <div className="@md:col-span-2 flex items-center gap-2 text-[12.5px] text-emerald-700"><BadgeCheck className="h-4 w-4" /> Tertaut ke data atlet SISDAT.</div>
            ) : null}
            <FormField label="Sekolah / instansi (opsional)" htmlFor="origin_name" error={fe.origin_name}>
              <input id="origin_name" name="origin_name" className={inputClass} defaultValue={initial?.origin_name ?? ""} maxLength={150} />
            </FormField>
          </div>
        ) : (
          <>
            <input type="hidden" name="klub_id" value="" />
            <FormField label={origin === "perorangan" ? "Keterangan asal (opsional)" : `Nama ${ORIGIN_TYPES[origin].toLowerCase()}`} htmlFor="origin_name" error={fe.origin_name}>
              <input id="origin_name" name="origin_name" className={inputClass} defaultValue={initial?.origin_name ?? ""} maxLength={150}
                placeholder={origin === "sekolah" ? "mis. SMAN 8 Jakarta / Sispala Garuda" : undefined} />
            </FormField>
          </>
        )}
      </section>

      <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-[14px] font-semibold text-slate-900">Data peserta</h2>
        <FormField label="Nama lengkap" htmlFor="name" error={fe.name} required>
          <input id="name" name="name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoComplete="off" />
        </FormField>
        <div className="grid grid-cols-1 gap-4 @md:grid-cols-3">
          <FormField label="Jenis kelamin" error={fe.gender} required>
            <div className="flex gap-2">
              {[["L", "Laki-laki"], ["P", "Perempuan"]].map(([v, l]) => (
                <label key={v} className={`flex h-9 flex-1 cursor-pointer items-center justify-center rounded-md border text-[13px] font-medium ${gender === v ? "border-foni-navy bg-foni-navy text-white" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>
                  <input type="radio" name="gender" value={v} className="sr-only" checked={gender === v} onChange={() => setGender(v)} required />{l}
                </label>
              ))}
            </div>
          </FormField>
          <FormField label="Tahun lahir" htmlFor="birth_year" error={fe.birth_year} required>
            <input id="birth_year" name="birth_year" type="number" inputMode="numeric" min={1920} max={eventYear} className={inputClass} value={birth} onChange={(e) => setBirth(e.target.value)} required placeholder="mis. 2008" />
          </FormField>
          <FormField label="No. WA" htmlFor="phone" error={fe.phone} required>
            <input id="phone" name="phone" type="tel" inputMode="tel" className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="08…" />
          </FormField>
        </div>
        <div className="grid grid-cols-1 gap-4 @md:grid-cols-3">
          <FormField label="Kelas" htmlFor="class" error={fe.class}
            hint={auto ? `Otomatis sesuai usia di tahun ${eventYear}${rawAuto && rawAuto !== auto ? ` (${rawAuto} tidak dibuka → ${auto})` : ""}. Boleh dinaikkan, tidak bisa di bawah usia.` : "Isi tahun lahir agar kelas dihitung dari usia."}>
            <select id="class" name="class" className={selectClass} value={cls} onChange={(e) => setCls(e.target.value)}>
              <option value="">{auto ? `Otomatis (${auto})` : "Otomatis"}</option>
              {cls && !options.includes(cls) ? <option value={cls}>{cls} (tidak sah)</option> : null}
              {options.map((c) => <option key={c} value={c}>{c}{auto && c !== auto ? " · dinaikkan" : ""}</option>)}
            </select>
          </FormField>
          <FormField label="Nomor dada" htmlFor="bib" error={fe.bib} hint="Opsional; bisa dibuat otomatis.">
            <input id="bib" name="bib" className={inputClass} defaultValue={initial?.bib ?? ""} maxLength={12} />
          </FormField>
          {initial ? (
            <FormField label="Status" htmlFor="status" error={fe.status}>
              <select id="status" name="status" className={selectClass} defaultValue={initial.status}>
                {(Object.keys(PARTICIPANT_STATUSES) as ParticipantStatus[]).map((s) => <option key={s} value={s}>{PARTICIPANT_STATUSES[s].label}</option>)}
              </select>
            </FormField>
          ) : <input type="hidden" name="status" value="registered" />}
        </div>
        <FormField label="Kontak darurat (opsional)" htmlFor="emergency_contact" error={fe.emergency_contact} hint="Nama & nomor, mis. Ibu Sari 0812…">
          <input id="emergency_contact" name="emergency_contact" className={inputClass} defaultValue={initial?.emergency_contact ?? ""} maxLength={150} />
        </FormField>
        <FormField label="Catatan (opsional)" htmlFor="notes" error={fe.notes}>
          <textarea id="notes" name="notes" rows={2} className={textareaClass} defaultValue={initial?.notes ?? ""} maxLength={500} />
        </FormField>
        {onsite ? <Notice tone="info">Daftar di tempat: peserta langsung berstatus <b>Hadir</b> setelah disimpan.</Notice> : null}
      </section>

      {payment ? (
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[14px] font-semibold text-slate-900">Pembayaran</h2>
            <span className="text-[12.5px] text-slate-500">Biaya event {rupiah(payment.fee)} per peserta</span>
          </div>
          <div className="grid grid-cols-1 gap-4 @md:grid-cols-3">
            <FormField label="Tagihan peserta ini (Rp)" htmlFor="fee_amount" error={fe.fee_amount} hint="Kosongkan bila sama dengan biaya event.">
              <input id="fee_amount" name="fee_amount" inputMode="numeric" className={inputClass} value={feeText} onChange={(e) => setFeeText(e.target.value)} placeholder={payment.fee.toLocaleString("id-ID")} />
            </FormField>
            <FormField label="Status bayar" error={fe.payment_status}>
              <div className="flex gap-1.5">
                {(Object.keys(PAYMENT_STATUSES) as PaymentStatus[]).map((k) => (
                  <label key={k} className={`flex h-9 flex-1 cursor-pointer items-center justify-center rounded-md border px-1 text-[12.5px] font-medium ${payStatus === k ? (k === "paid" ? "border-emerald-600 bg-emerald-600 text-white" : k === "unpaid" ? "border-red-600 bg-red-600 text-white" : "border-slate-600 bg-slate-600 text-white") : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>
                    <input type="radio" name="payment_status" value={k} className="sr-only" checked={payStatus === k} onChange={() => setPayStatus(k)} />{PAYMENT_STATUSES[k].label}
                  </label>
                ))}
              </div>
            </FormField>
            {payStatus === "paid" ? (
              <FormField label="Metode" htmlFor="payment_method" error={fe.payment_method} required>
                <select id="payment_method" name="payment_method" className={selectClass} defaultValue={initial?.payment_method ?? (onsite ? "tunai" : "transfer")} required>
                  {(Object.keys(PAYMENT_METHODS) as PaymentMethod[]).map((m) => <option key={m} value={m}>{PAYMENT_METHODS[m]}</option>)}
                </select>
              </FormField>
            ) : <input type="hidden" name="payment_method" value="" />}
          </div>
          {payStatus === "paid" ? (
            <div className="grid grid-cols-1 gap-4 @md:grid-cols-3">
              <FormField label="Jumlah dibayar (Rp)" htmlFor="paid_amount" error={fe.paid_amount} hint={`Kosongkan bila sesuai tagihan (${rupiah(due)}).`}>
                <input id="paid_amount" name="paid_amount" inputMode="numeric" className={inputClass} defaultValue={initial?.paid_amount != null ? String(initial.paid_amount) : ""} placeholder={due.toLocaleString("id-ID")} />
              </FormField>
              <div className="@md:col-span-2">
                <FormField label="Referensi / catatan bayar" htmlFor="payment_ref" error={fe.payment_ref} hint="mis. nomor transfer, nama pengirim.">
                  <input id="payment_ref" name="payment_ref" className={inputClass} defaultValue={initial?.payment_ref ?? ""} maxLength={150} />
                </FormField>
              </div>
            </div>
          ) : (
            <FormField label="Catatan pembayaran (opsional)" htmlFor="payment_ref" error={fe.payment_ref} hint={payStatus === "waived" ? "mis. alasan dibebaskan." : undefined}>
              <input id="payment_ref" name="payment_ref" className={inputClass} defaultValue={initial?.payment_ref ?? ""} maxLength={150} />
            </FormField>
          )}
        </section>
      ) : null}

      </Body>
      {inline ? (
        <div className="sticky bottom-0 z-10 space-y-2 border-t border-slate-200 bg-white/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-5">
          {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={inline.onCancel} className={`${buttonClass("ghost", "md")} mr-auto`}>Batal</button>
            {initial ? null : (
              <button type="submit" disabled={pending} onClick={() => { again.current = true; }} className={buttonClass("secondary", "md")}>
                <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Simpan &amp;</span> tambah lagi
              </button>
            )}
            <button type="submit" disabled={pending} onClick={() => { again.current = false; }} className={buttonClass("primary", "md")}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Simpan
            </button>
          </div>
        </div>
      ) : <SubmitRow pending={pending} cancelHref={cancelHref} error={state?.error} />}
    </form>
  );
}

/** Panel samping: isi form bisa di-scroll, tombol simpan menempel di bawah. */
function Body({ inline, children }: { inline: boolean; children: ReactNode }) {
  return inline ? <div className="flex-1 space-y-4 p-4 sm:p-5 [&>section]:p-4">{children}</div> : <>{children}</>;
}
