"use client";

import { useActionState, useState, type ReactNode } from "react";
import FormField, { inputClass } from "@/components/admin/FormField";
import { Loader2, Save, Send } from "lucide-react";
import SubmitRow from "@/components/admin/SubmitRow";
import { Button, ButtonLink, Notice, selectClass, textareaClass } from "@/components/admin/ui";
import ImageUpload from "@/components/admin/ImageUpload";
import EventContactsField from "@/components/admin/EventContactsField";
import EventClassesField from "@/components/admin/EventClassesField";
import { EVENT_CATEGORIES, EVENT_DESCRIPTION_MAX, EVENT_STATUSES, EVENT_TYPES, ONLINE_REGISTRATION_LABEL, REGISTRATION_MODES, type ApprovalStatus, type EventRow } from "@/lib/validations/events";
import type { EventFormState } from "@/app/(admin)/admin/(dashboard)/events/actions";
import DropFileInput from "@/components/DropFileInput";
import { CERT_TEXT_MAX, certModeFlags, certModeFrom, certTexts, type CertKindTexts } from "@/lib/certTexts";

/**
 * owner: diisi bila yang mengisi Pengurus Cabang/Klub (event miliknya; perlu persetujuan).
 * allowInternal: pilihan "Internal klub penyelenggara" hanya untuk event milik klub.
 */
export default function EventForm({
  action,
  initial,
  owner,
  allowInternal = false,
  cancelHref = "/admin/events",
  pointSystems = null,
  allowCertificate = true,
  certDefaults = null,
  canRequestOnline = false,
}: {
  action: (prev: EventFormState, formData: FormData) => Promise<EventFormState>;
  initial?: EventRow;
  owner?: { name: string | null; reviewer: string } | null;
  allowInternal?: boolean;
  cancelHref?: string;
  /** Sistem poin yang bisa dipilih (hanya Pengurus Provinsi); null = tidak boleh memilih. */
  pointSystems?: { id: string; name: string; description: string | null }[] | null;
  /** false = hak "Hasil & sertifikat event sendiri" dinonaktifkan: bagian sertifikat disembunyikan (pengaturan lama dipertahankan server). */
  allowCertificate?: boolean;
  /** Tanda tangan Ketua Umum & stempel dari Pengaturan sertifikat (hanya Pengurus Provinsi); null = pilihan disembunyikan. */
  certDefaults?: { signerName: string | null; signerTitle: string | null; hasStamp: boolean } | null;
  /** Klub pemilik event: boleh mengajukan fasilitas pendaftaran online (migrasi 8200). */
  canRequestOnline?: boolean;
}) {
  const approval: ApprovalStatus | null = initial ? (initial.approval_status ?? "approved") : null;
  const [state, formAction, pending] = useActionState<EventFormState, FormData>(action, undefined);
  const fe = state?.fieldErrors ?? {};
  const [descLen, setDescLen] = useState(initial?.description?.length ?? 0);
  const [paid, setPaid] = useState(Boolean(initial?.is_paid));
  const [regMode, setRegMode] = useState<string>(initial?.registration_mode ?? (allowInternal ? "internal" : "antar_klub"));
  const onlineStatus = initial?.online_registration ?? "off";
  // Tautan YAAP: biaya, pembayaran & tiket diatur di YAAP (harga per kategori), bukan di sini.
  const [yaapId, setYaapId] = useState(initial?.yaap_event_id ?? "");
  const viaYaap = regMode === "umum" && yaapId.trim() !== "";
  const [relay, setRelay] = useState(Boolean(initial?.relay_enabled));
  const [relayMode, setRelayMode] = useState<"same" | "mix">(initial?.relay_class_mode ?? "same");
  const certInit = certModeFlags(initial?.certificate_mode);
  const [certWinner, setCertWinner] = useState(certInit.winner);
  const [certParticipant, setCertParticipant] = useState(certInit.participant);
  const cert = certModeFrom(certWinner, certParticipant);
  const texts = certTexts(initial?.cert_texts);
  const [wText, setWText] = useState<CertKindTexts>(texts.winner);
  const [pText, setPText] = useState<CertKindTexts>(texts.participant);
  const [certTop, setCertTop] = useState<number>(initial?.certificate_top ?? 3);
  const [useDefaultSigner, setUseDefaultSigner] = useState(Boolean(initial?.cert_default_signer));
  const signers = initial?.cert_signers ?? [];
  // Jumlah tanda tangan di sertifikat (1/2), diturunkan dari data tersimpan; event baru: 2.
  const [signerCount, setSignerCount] = useState<1 | 2>(initial ? (((initial.cert_default_signer ? 1 : 0) + signers.length) === 1 ? 1 : 2) : 2);
  const defaultOn = Boolean(certDefaults?.signerName) && useDefaultSigner;
  /** Slot penanda tangan isian yang tampil: jumlah dikurangi tanda tangan Ketua Umum. */
  const slots = signerCount - (defaultOn ? 1 : 0);
  const chosenSystems = new Set(initial?.point_system_ids ?? []);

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
            <input id="organizer" name="organizer" className={inputClass} defaultValue={initial ? (initial.organizer ?? "") : (owner?.name ?? "")} />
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

          <FormField label="Jenis pendaftaran peserta" htmlFor="registration_mode" hint="Dipakai menu Peserta event & registrasi ulang.">
            <select id="registration_mode" name="registration_mode" className={selectClass} value={regMode} onChange={(e) => setRegMode(e.target.value)}>
              {REGISTRATION_MODES.filter((m) => m.value !== "internal" || allowInternal).map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Batas pendaftaran" htmlFor="registration_deadline" error={fe.registration_deadline} hint="Opsional (tanggal terakhir).">
              <input id="registration_deadline" name="registration_deadline" type="date" className={inputClass} defaultValue={initial?.registration_deadline ?? ""} />
            </FormField>
            <FormField label="Kuota peserta" htmlFor="quota" error={fe.quota} hint="Kosong = tanpa batas.">
              <input id="quota" name="quota" inputMode="numeric" className={inputClass} defaultValue={initial?.quota ?? ""} placeholder="mis. 150" />
            </FormField>
          </div>
          {canRequestOnline && regMode === "umum" ? (
            <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/60 p-3">
              <label className="flex items-start gap-2.5 text-[13px] text-slate-700">
                <input type="checkbox" name="online_registration_request" defaultChecked={onlineStatus === "requested" || onlineStatus === "approved"} disabled={onlineStatus === "approved"} className="mt-0.5 h-4 w-4 accent-foni-navy" />
                <span>
                  <span className="font-medium text-slate-800">Ajukan fasilitas pendaftaran online</span>
                  <span className="block text-[12px] text-slate-400">Formulir daftar di situs (jalur FiDi &amp; Non FiDi) untuk event klub hanya dibuka setelah disetujui Pengurus Provinsi.</span>
                </span>
              </label>
              {onlineStatus === "approved" ? <input type="hidden" name="online_registration_request" value="on" /> : null}
              {initial ? (
                <p className="text-[12px] text-slate-500">
                  Status: <b className={onlineStatus === "approved" ? "text-emerald-700" : onlineStatus === "rejected" ? "text-red-700" : "text-slate-700"}>{ONLINE_REGISTRATION_LABEL[onlineStatus]}</b>
                  {onlineStatus === "rejected" && initial.online_registration_note ? ` · ${initial.online_registration_note}` : ""}
                  {onlineStatus === "rejected" ? " · centang lalu simpan untuk mengajukan ulang." : ""}
                </p>
              ) : null}
            </div>
          ) : null}
          {regMode === "umum" ? (
            <FormField label="Pembayaran & tiket lewat YAAP" htmlFor="yaap_event_id" error={fe.yaap_event_id}
              hint="Opsional. Tempel ID atau tautan event Sports di YAAP; pendaftar diarahkan ke YAAP (bayar VA/QRIS, BIB, check-in) dan peserta yang lunas otomatis masuk ke sini. Kosongkan untuk memakai formulir & bukti bayar di situs ini.">
              <input id="yaap_event_id" name="yaap_event_id" className={inputClass} value={yaapId} onChange={(e) => setYaapId(e.target.value)} placeholder="mis. https://…/event/3f2c…" autoComplete="off" spellCheck={false} />
            </FormField>
          ) : null}
          <p className="-mt-2 text-[12px] text-slate-400">
            {viaYaap
              ? "Saat status Pendaftaran dibuka, pendaftar diarahkan ke YAAP (jalur FiDi & Non FiDi) dan peserta yang lunas langsung terdaftar di sini. Untuk event YAAP berbayar, akun klub lain tidak mendaftarkan atlet lewat situs ini; atletnya mendaftar & membayar di YAAP."
              : <>Saat status Pendaftaran dibuka, klub bisa mendaftarkan atletnya lewat akun klub, dan event &quot;Terbuka untuk umum&quot; mendapat formulir daftar di situs. Semua pendaftaran menunggu konfirmasi panitia.</>}
          </p>

          <FormField label="Kelas yang dibuka" hint="Dipakai saat menambah peserta & pendaftaran; kelas atlet di data klub tidak berubah.">
            <EventClassesField initial={initial?.classes} error={fe.classes} />
          </FormField>

          <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50/60 p-3">
            <label className="flex items-start gap-2.5 text-[13px] text-slate-700">
              <input type="checkbox" name="relay_enabled" checked={relay} onChange={(e) => setRelay(e.target.checked)} className="mt-0.5 h-4 w-4 accent-foni-navy" />
              <span><span className="font-medium text-slate-800">Event relay (tim)</span><span className="block text-[12px] text-slate-400">Panitia menyusun tim dari peserta event; satu tim boleh lintas klub.</span></span>
            </label>
            {relay ? (
              <>
                <div>
                  <span className="text-[13px] font-medium text-slate-800">Kelas dalam satu tim</span>
                  <input type="hidden" name="relay_class_mode" value={relayMode} />
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Kelas dalam satu tim">
                    {([["same", "Kelas sama"], ["mix", "Mix kelas"]] as const).map(([v, l]) => (
                      <button key={v} type="button" role="radio" aria-checked={relayMode === v} onClick={() => setRelayMode(v)}
                        className={`h-9 rounded-md border text-[13px] font-semibold ${relayMode === v ? "border-foni-navy bg-foni-navy text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>{l}</button>
                    ))}
                  </div>
                  <p className="mt-1 text-[12px] text-slate-400">{relayMode === "same" ? "Semua anggota tim harus satu kelas; kelas tim = kelas anggotanya (mis. M18)." : "Anggota boleh beda kelas; kategori tim diisi panitia (mis. Mix, Men, Women)."}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="Min. atlet per tim" htmlFor="relay_min" error={fe.relay_min}>
                    <input id="relay_min" name="relay_min" type="number" min={3} max={20} className={inputClass} defaultValue={initial?.relay_min ?? 3} />
                  </FormField>
                  <FormField label="Maks. atlet per tim" htmlFor="relay_max" error={fe.relay_max} hint="Kosong = tanpa batas.">
                    <input id="relay_max" name="relay_max" type="number" min={3} max={20} className={inputClass} defaultValue={initial?.relay_max ?? ""} />
                  </FormField>
                </div>
              </>
            ) : (
              <>
                <input type="hidden" name="relay_class_mode" value={initial?.relay_class_mode ?? "same"} />
                <input type="hidden" name="relay_min" value={initial?.relay_min ?? 3} />
                <input type="hidden" name="relay_max" value={initial?.relay_max ?? ""} />
              </>
            )}
          </div>

          <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50/60 p-3">
            <div>
              <span className="text-[13px] font-medium text-slate-800">Daftar pengambilan</span>
              <span className="block text-[12px] text-slate-400">Menampilkan ekspor PDF berisi peserta Hadir dengan kolom paraf di menu Ekspor halaman peserta.</span>
            </div>
            <label className="flex items-center gap-2.5 text-[13px] text-slate-700">
              <input type="checkbox" name="pickup_racepack" defaultChecked={Boolean(initial?.pickup_racepack)} className="h-4 w-4 accent-foni-navy" />
              Pengambilan racepack
            </label>
            <label className="flex items-center gap-2.5 text-[13px] text-slate-700">
              <input type="checkbox" name="pickup_konsumsi" defaultChecked={Boolean(initial?.pickup_konsumsi)} className="h-4 w-4 accent-foni-navy" />
              Pengambilan konsumsi
            </label>
          </div>

          {viaYaap ? (
            <div className="space-y-1 rounded-md border border-slate-200 bg-slate-50/60 p-3">
              <span className="text-[13px] font-medium text-slate-800">Biaya pendaftaran</span>
              <input type="hidden" name="is_paid" value="0" />
              <input type="hidden" name="onsite_payment" value="true" />
              <p className="text-[12px] text-slate-500">Diatur di YAAP: harga tiap kategori, kupon, dan biaya layanan ditetapkan di event YAAP, dan pembayaran diterima lewat payment gateway YAAP (Virtual Account/QRIS). Peserta yang lunas masuk ke sini beserta nominal pembayarannya.</p>
            </div>
          ) : (
          <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50/60 p-3">
            <div>
              <span className="text-[13px] font-medium text-slate-800">Biaya pendaftaran</span>
              <input type="hidden" name="is_paid" value={paid ? "1" : "0"} />
              <div className="mt-1.5 grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Biaya pendaftaran">
                {[[false, "Gratis"], [true, "Berbayar"]].map(([v, l]) => (
                  <button key={String(v)} type="button" role="radio" aria-checked={paid === v} onClick={() => setPaid(v as boolean)}
                    className={`h-9 rounded-md border text-[13px] font-semibold ${paid === v ? "border-foni-navy bg-foni-navy text-white" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>{l as string}</button>
                ))}
              </div>
            </div>
            {paid ? (
              <>
                <FormField required label="Biaya per peserta (Rp)" htmlFor="fee_amount" error={fe.fee_amount} hint="Bisa diubah per peserta (mis. potongan) di menu Peserta event.">
                  <input id="fee_amount" name="fee_amount" inputMode="numeric" className={inputClass} defaultValue={initial?.fee_amount ? initial.fee_amount.toLocaleString("id-ID") : ""} placeholder="mis. 50.000" required />
                </FormField>
                <FormField label="Info pembayaran" htmlFor="payment_info" error={fe.payment_info} hint="Rekening tujuan, batas waktu, konfirmasi. Dikirim ke klub bersama daftar peserta.">
                  <textarea id="payment_info" name="payment_info" rows={3} maxLength={1000} className={textareaClass} defaultValue={initial?.payment_info ?? ""}
                    placeholder={"Transfer ke BCA 123456789 a.n. FONI DKI Jakarta\nPaling lambat H-3, kirim bukti ke WhatsApp panitia."} />
                </FormField>
                <label className="flex items-start gap-2.5 text-[13px] text-slate-700">
                  <input type="checkbox" name="onsite_payment" defaultChecked={initial?.onsite_payment ?? true} className="mt-0.5 h-4 w-4 accent-foni-navy" />
                  <span>Terima pembayaran di tempat<span className="block text-[12px] text-slate-400">Petugas registrasi ulang bisa mencatat pembayaran tunai/QRIS lalu langsung menandai hadir.</span></span>
                </label>
              </>
            ) : (
              <>
                <input type="hidden" name="onsite_payment" value="true" />
                <p className="text-[12px] text-slate-500">Peserta tidak dipungut biaya; registrasi ulang cukup tandai hadir.</p>
              </>
            )}
          </div>
          )}

          {!allowCertificate ? (
            <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3 text-[12px] text-slate-500">
              <input type="hidden" name="certificate_mode" value={initial?.certificate_mode ?? "none"} />
              <input type="hidden" name="certificate_top" value={initial?.certificate_top ?? 3} />
              <span className="text-[13px] font-medium text-slate-800">Sertifikat & poin</span>
              <p className="mt-1">Fitur hasil & sertifikat untuk event sendiri sedang dinonaktifkan oleh Pengurus Provinsi.</p>
            </div>
          ) : (
          <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50/60 p-3">
            <span className="text-[13px] font-medium text-slate-800">Sertifikat & poin <span className="font-normal text-slate-400">(opsional)</span></span>
            <input type="hidden" name="certificate_mode" value={cert} />
            {fe.certificate_mode ? <p className="text-[12px] text-red-600">{fe.certificate_mode}</p> : null}
            <CertKindCard
              kind="winner" on={certWinner} onToggle={setCertWinner} text={wText} setText={setWText}
              title="Sertifikat juara" desc="Untuk peringkat teratas di setiap kelas (hasil OK, sudah Hadir)."
              example={`${wText.sentence} ${wText.label} 1 Kelas M18`}
              extra={
                <FormField label="Peringkat yang mendapat sertifikat" htmlFor="certificate_top" error={fe.certificate_top} hint={`Peringkat 1 sampai ${certTop || "N"} di setiap kelas.`}>
                  <input id="certificate_top" name="certificate_top" type="number" min={1} max={10} className={inputClass} value={certTop} onChange={(e) => setCertTop(Number(e.target.value))} />
                </FormField>
              }
            />
            {!certWinner ? <input type="hidden" name="certificate_top" value={certTop || 3} /> : null}
            <CertKindCard
              kind="participant" on={certParticipant} onToggle={setCertParticipant} text={pText} setText={setPText}
              title="Sertifikat peserta" desc={certWinner ? "Untuk semua peserta Hadir yang tidak mendapat sertifikat juara." : "Untuk semua peserta yang Hadir."}
              example={`${pText.sentence} ${pText.label} Kelas M18`}
            />
            {cert !== "none" ? (
              <div className="space-y-2.5">
                <div>
                  <span className="text-[13px] font-medium text-slate-800">Jumlah tanda tangan</span>
                  <div className="mt-1 inline-flex overflow-hidden rounded-md border border-slate-200 bg-white text-[13px]">
                    {([1, 2] as const).map((n) => (
                      <label key={n} className={`cursor-pointer px-3.5 py-1.5 font-medium ${signerCount === n ? "bg-foni-navy text-white" : "text-slate-600 hover:bg-slate-50"} ${n === 2 ? "border-l border-slate-200" : ""}`}>
                        <input type="radio" name="cert_signer_count" value={n} checked={signerCount === n} onChange={() => setSignerCount(n)} className="sr-only" />
                        {n} tanda tangan
                      </label>
                    ))}
                  </div>
                </div>
                {certDefaults ? (
                  <div className="space-y-1.5 rounded-md border border-slate-200 bg-white p-2.5 text-[13px] text-slate-700">
                    <label className="flex items-start gap-2.5">
                      <input type="checkbox" name="cert_default_signer" checked={useDefaultSigner} onChange={(e) => setUseDefaultSigner(e.target.checked)} disabled={!certDefaults.signerName} className="mt-0.5 h-4 w-4 accent-foni-navy" />
                      <span>Pakai tanda tangan Ketua Umum
                        <span className="block text-[12px] text-slate-400">{certDefaults.signerName ? `${certDefaults.signerName}${certDefaults.signerTitle ? `, ${certDefaults.signerTitle}` : ""} sebagai penanda tangan pertama.` : "Belum diatur. Isi di Events → Pengaturan sertifikat."}</span></span>
                    </label>
                    <label className="flex items-start gap-2.5">
                      <input type="checkbox" name="cert_stamp" defaultChecked={Boolean(initial?.cert_stamp)} disabled={!certDefaults.hasStamp} className="mt-0.5 h-4 w-4 accent-foni-navy" />
                      <span>Bubuhkan stempel FONI DKI Jakarta
                        <span className="block text-[12px] text-slate-400">{certDefaults.hasStamp ? "Di atas penanda tangan pertama." : "Belum diatur. Unggah di Events → Pengaturan sertifikat."}</span></span>
                    </label>
                  </div>
                ) : null}
                {slots === 0 ? (
                  <p className="text-[12px] text-slate-500">Sertifikat hanya memakai tanda tangan Ketua Umum.</p>
                ) : (
                  <p className="text-[12px] text-slate-500">{defaultOn ? "Penanda tangan kedua." : slots === 1 ? "Penanda tangan." : "Penanda tangan pertama & kedua."} Gambar tanda tangan opsional: PNG/JPG latar putih atau transparan, maks 1 MB; tidak pernah ditampilkan publik selain di sertifikat.</p>
                )}
                {[0, 1].map((i) => (
                  // Slot di luar jumlah tanda tangan disembunyikan; server hanya menyimpan sebanyak yang dipilih.
                  <div key={i} className={`space-y-1.5 rounded-md border border-slate-200 bg-white p-2.5 ${i >= slots ? "hidden" : ""}`}>
                    <input name={`cert_signer_name_${i}`} className={inputClass} placeholder={i === 0 ? "Nama, mis. Ketua Umum" : "Nama, mis. Ketua Panitia"} defaultValue={signers[i]?.name ?? ""} maxLength={80} aria-label={`Nama penanda tangan ${i + 1}`} />
                    <input name={`cert_signer_title_${i}`} className={inputClass} placeholder={i === 0 ? "Jabatan, mis. Ketua Umum FONI DKI Jakarta" : "Jabatan, mis. Ketua Panitia"} defaultValue={signers[i]?.title ?? ""} maxLength={100} aria-label={`Jabatan penanda tangan ${i + 1}`} />
                    {signers[i]?.signature ? (
                      <label className="flex items-center gap-2 text-[12px] text-slate-600">
                        <input type="hidden" name={`cert_signer_sig_keep_${i}`} value={signers[i]!.signature!} />
                        <input type="checkbox" name={`cert_signer_sig_remove_${i}`} className="h-3.5 w-3.5 accent-foni-navy" /> Hapus tanda tangan tersimpan
                      </label>
                    ) : null}
                    <DropFileInput name={`cert_signer_sig_${i}`} accept="image/png,image/jpeg" size="sm" hint="Tanda tangan PNG transparan / JPG" ariaLabel={`Gambar tanda tangan ${i + 1}`} />
                  </div>
                ))}
              </div>
            ) : null}
            {pointSystems ? (
              <div>
                <span className="text-[13px] font-medium text-slate-800">Poin atlet</span>
                <p className="text-[12px] text-slate-500">Centang sistem poin yang dihitung dari event ini. Kosongkan bila event tidak menghasilkan poin.</p>
                <div className="mt-1.5 space-y-1">
                  {pointSystems.length ? pointSystems.map((ps) => (
                    <label key={ps.id} className="flex items-center gap-2 text-[13px] text-slate-700">
                      <input type="checkbox" name="point_system_ids" value={ps.id} defaultChecked={chosenSystems.has(ps.id)} className="h-4 w-4 accent-foni-navy" />
                      <span><b>{ps.name}</b>{ps.description ? <span className="text-slate-400"> · {ps.description}</span> : null}</span>
                    </label>
                  )) : <p className="text-[12px] text-slate-400">Belum ada sistem poin aktif.</p>}
                </div>
              </div>
            ) : chosenSystems.size ? (
              <p className="text-[12px] text-slate-500">Event ini menghitung poin atlet ({chosenSystems.size} sistem), diatur Pengurus Provinsi.</p>
            ) : (
              <p className="text-[12px] text-slate-400">Poin atlet hanya bisa diaktifkan Pengurus Provinsi.</p>
            )}
          </div>
          )}

          <label className="flex items-start gap-2.5 text-[13.5px] text-slate-700">
            <input type="checkbox" name="show_in_calendar" defaultChecked={initial?.show_in_calendar ?? true} className="mt-0.5 h-4 w-4 accent-foni-navy" />
            <span>Tampilkan di Kalender Kegiatan<span className="block text-[12px] text-slate-400">Jika tidak dicentang, event tetap tampil di daftar event tetapi tidak muncul di kalender.</span></span>
          </label>
        </div>

        {owner ? (
          <div className="space-y-3">
            {state?.error ? <Notice tone="danger">{state.error}</Notice> : null}
            {approval === "approved" ? (
              <Notice tone="warning">Event ini sudah tayang. Mengubah judul, tanggal, lokasi, deskripsi, poster, penyelenggara, jenis pendaftaran, atau biaya membuat event <b>kembali menunggu persetujuan</b> {owner.reviewer} dan sementara tidak tampil di situs. Status, kontak, dan kalender bisa diubah tanpa persetujuan ulang.</Notice>
            ) : approval === "pending" ? (
              <Notice tone="info">Sedang menunggu persetujuan {owner.reviewer}. Perubahan tetap bisa disimpan.</Notice>
            ) : (
              <p className="text-[12.5px] text-slate-500">Event tampil di situs setelah disetujui {owner.reviewer}. Simpan sebagai draf bila belum siap diajukan.</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {approval === "approved" || approval === "pending" ? (
                <Button type="submit" disabled={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan</Button>
              ) : (
                <>
                  <Button type="submit" name="intent" value="submit" disabled={pending}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {approval === "rejected" ? "Ajukan ulang" : "Ajukan persetujuan"}</Button>
                  <Button type="submit" name="intent" value="draft" variant="secondary" disabled={pending}><Save className="h-4 w-4" /> Simpan draf</Button>
                </>
              )}
              <ButtonLink href={cancelHref} variant="ghost">Batal</ButtonLink>
            </div>
          </div>
        ) : (
          <SubmitRow pending={pending} cancelHref={cancelHref} error={state?.error} />
        )}
      </div>
    </form>
  );
}

/** Satu jenis sertifikat: sakelar aktif + teks yang bisa diubah (kosong = teks bawaan). */
function CertKindCard({ kind, on, onToggle, text, setText, title, desc, example, extra }: {
  kind: "winner" | "participant"; on: boolean; onToggle: (v: boolean) => void;
  text: CertKindTexts; setText: (t: CertKindTexts) => void; title: string; desc: string; example: string; extra?: ReactNode;
}) {
  const field = (k: keyof CertKindTexts, label: string, hint: string) => (
    <FormField label={label} htmlFor={`cert_${kind}_${k}`} hint={hint}>
      <input id={`cert_${kind}_${k}`} name={`cert_${kind}_${k}`} className={inputClass} maxLength={CERT_TEXT_MAX[k]}
        value={text[k]} onChange={(e) => setText({ ...text, [k]: e.target.value })} />
    </FormField>
  );
  return (
    <div className={`rounded-md border p-3 ${on ? "border-foni-navy/30 bg-white" : "border-slate-200 bg-white/60"}`}>
      <label className="flex items-start gap-2.5 text-[13px] text-slate-700">
        <input type="checkbox" checked={on} onChange={(e) => onToggle(e.target.checked)} className="mt-0.5 h-4 w-4 accent-foni-navy" />
        <span><span className="font-medium text-slate-800">{title}</span><span className="block text-[12px] text-slate-400">{desc}</span></span>
      </label>
      {on ? (
        <div className="mt-3 space-y-3">
          {extra}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {field("heading", "Judul sertifikat", "Tampil di bagian atas.")}
            {field("label", "Sebutan", kind === "winner" ? "Mis. Juara, Terbaik, Pemenang." : "Mis. Peserta, Finisher.")}
          </div>
          {field("sentence", "Kalimat", "Diikuti sebutan, kelas, lalu nama event.")}
          <p className="rounded bg-slate-50 px-2.5 py-1.5 text-[12px] text-slate-500">Contoh: <span className="text-slate-700">{example}</span> dalam …</p>
        </div>
      ) : (
        // Tetap kirim teks agar tidak hilang saat sakelar dimatikan sementara.
        <>
          {(["heading", "label", "sentence"] as const).map((k) => <input key={k} type="hidden" name={`cert_${kind}_${k}`} value={text[k]} />)}
        </>
      )}
    </div>
  );
}
