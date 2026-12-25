import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { hasPermission } from "@/lib/auth/admin";
import { Notice, buttonClass } from "@/components/admin/ui";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import EventForm from "@/components/admin/EventForm";
import EventDocuments, { type EventDocument } from "@/components/admin/EventDocuments";
import EventResults from "@/components/admin/EventResults";
import EventReviewBox from "@/components/admin/EventReviewBox";
import type { EventResult } from "@/lib/validations/results";
import { ONLINE_REGISTRATION_LABEL, REGISTRATION_MODES, type EventRow } from "@/lib/validations/events";
import { rupiah } from "@/lib/participants";
import { reviewEvent, reviewOnlineRegistration, updateEvent } from "../actions";
import { canReviewEvent, canSetCertificate, ownsEvent, requireEventsAccess, reviewerOf } from "../access";
import { ApprovalBadge, ownerLabel } from "../data";
import AuditTrail from "@/components/admin/AuditTrail";
import { fetchActivePointSystems } from "@/lib/points";
import { getCertDefaults } from "@/lib/certAssets";

export const metadata: Metadata = { title: "Ubah Event" };

const when = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }) : null;

export default async function EditEventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const session = await requireEventsAccess();
  const { access } = session;
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("events").select("*, owner_klub:owner_klub_id(name)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const evt = data as EventRow & { owner_klub?: { name: string } | null };
  const owner = ownsEvent(session, evt);
  const reviewer = canReviewEvent(session, evt);
  const editable = access.full || owner;
  // Cakupan sama dengan daftar: selain Pengprov, hanya event milik sendiri atau yang boleh ditinjau.
  if (!access.full && !owner && !reviewer) notFound();

  const [{ data: docs }, { data: resultsData }] = access.full
    ? await Promise.all([
      supabase.from("event_documents").select("id, path, name, size, mime, label, created_at").eq("event_id", id).order("created_at"),
      supabase.from("event_results").select("*").eq("event_id", id).order("sort_order").order("created_at"),
    ])
    : [{ data: null }, { data: null }];
  const results = ((resultsData ?? []) as EventResult[]).map((r) => ({ ...r, url: supabase.storage.from("hasil").getPublicUrl(r.path).data.publicUrl }));

  const systems = access.full ? await fetchActivePointSystems(supabase) : null;
  const cd = access.full ? await getCertDefaults() : null;
  const certDefaults = cd ? { signerName: cd.signer.name || null, signerTitle: cd.signer.title || null, hasStamp: Boolean(cd.stamp) } : null;
  const approval = evt.approval_status ?? "approved";
  const ownerText = ownerLabel(evt);
  const showPeserta = hasPermission(session, "peserta.manage") || owner;
  const mode = REGISTRATION_MODES.find((m) => m.value === (evt.registration_mode ?? "antar_klub"));
  // Fasilitas pendaftaran online event klub (migrasi 8200): hanya Pengurus Provinsi yang menyetujui.
  const online = evt.owner_level === "klub" && evt.online_registration ? evt.online_registration : null;
  const onlineReviewer = (session.role === "superadmin" || session.role === "admin") && hasPermission(session, "events.review");

  return (
    <>
      <PageHeader title={editable ? "Ubah event" : "Tinjau event"} description={evt.title}
        actions={showPeserta ? <Link href={`/admin/peserta/${evt.id}`} className={buttonClass("secondary", "md")}><ClipboardList className="h-4 w-4" /> Peserta & registrasi ulang</Link> : undefined} />

      {saved === "submitted" ? <div className="mb-4"><Notice tone="success">Event diajukan. {reviewerOf(session.role)} menerima notifikasi untuk meninjau.</Notice></div>
        : saved ? <div className="mb-4"><Notice tone="success">Perubahan disimpan.</Notice></div> : null}

      {evt.owner_level && evt.owner_level !== "provinsi" ? (
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-slate-200 bg-white px-4 py-3 text-[13px] text-slate-600">
          <span>Penyelenggara: <b className="text-slate-800">{ownerText}</b></span>
          <ApprovalBadge status={approval} />
          {approval === "pending" && evt.submitted_at ? <span className="text-slate-400">Diajukan {when(evt.submitted_at)}</span> : null}
          {(approval === "approved" || approval === "rejected") && evt.reviewed_at ? <span className="text-slate-400">Ditinjau {when(evt.reviewed_at)}</span> : null}
          {evt.review_note ? <span className="basis-full rounded-md bg-slate-50 px-3 py-2 text-slate-700">Catatan penyetuju: <span className="italic">“{evt.review_note}”</span></span> : null}
          {evt.yaap_event_id ? <span className="basis-full">Pembayaran &amp; tiket lewat YAAP · ID event <code className="text-[12px]">{evt.yaap_event_id}</code></span> : null}
          {online && online !== "off" ? (
            <span id="pendaftaran-online" className="basis-full">
              Fasilitas pendaftaran online: <b className={online === "approved" ? "text-emerald-700" : online === "rejected" ? "text-red-700" : "text-amber-700"}>{ONLINE_REGISTRATION_LABEL[online]}</b>
              {online === "rejected" && evt.online_registration_note ? <span className="italic"> · “{evt.online_registration_note}”</span> : null}
            </span>
          ) : null}
        </div>
      ) : null}

      {onlineReviewer && online === "requested" ? (
        <div className="mb-5 max-w-2xl">
          <EventReviewBox owner={ownerText} review={reviewOnlineRegistration.bind(null, evt.id)}
            title="Fasilitas pendaftaran online"
            subject="fasilitas pendaftaran online"
            approveEffect="Formulir daftar di situs (jalur FiDi & Non FiDi) dibuka saat status event Pendaftaran dibuka,"
            description={evt.yaap_event_id
              ? "Klub meminta pendaftaran online lewat YAAP (pembayaran VA/QRIS, jalur FiDi & Non FiDi; peserta lunas otomatis masuk SISDAT). Periksa penyelenggara, ID event YAAP, dan biaya di YAAP sebelum menyetujui."
              : "Klub meminta formulir pendaftaran online di situs (jalur FiDi untuk atlet FiDi aktif & jalur Non FiDi), termasuk biaya pendaftaran bila ada. Periksa penyelenggara, biaya, dan info pembayaran sebelum menyetujui."} />
        </div>
      ) : null}
      {onlineReviewer && online === "approved" ? (
        <div className="mb-5 max-w-2xl">
          <EventReviewBox owner={ownerText} review={reviewOnlineRegistration.bind(null, evt.id)}
            title="Fasilitas pendaftaran online (disetujui)"
            subject="fasilitas pendaftaran online" allowApprove={false}
            description="Fasilitas sudah disetujui. Tolak dengan alasan bila perlu mencabutnya; formulir di situs langsung ditutup." />
        </div>
      ) : null}

      {reviewer && approval === "pending" ? (
        <div className="mb-5 max-w-2xl"><EventReviewBox owner={ownerText} review={reviewEvent.bind(null, evt.id)} /></div>
      ) : null}

      {!evt.starts_at && editable ? (
        <p className="mb-4 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
          Tanggal event ini belum terbaca dari teks lama &quot;{evt.date}&quot;. Isi tanggal mulai lalu simpan.
        </p>
      ) : null}

      {editable ? (
        <EventForm action={updateEvent.bind(null, evt.id)} initial={evt}
          owner={owner && !access.full ? { name: ownerText, reviewer: reviewerOf(session.role) } : null}
          allowInternal={evt.owner_level === "klub"}
          canRequestOnline={owner && !access.full && evt.owner_level === "klub"}
          allowCertificate={canSetCertificate(session)}
          certDefaults={certDefaults}
          pointSystems={systems?.map((p) => ({ id: p.id, name: p.name, description: p.description ?? null })) ?? null} />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <dl className="lg:col-span-2 grid grid-cols-1 gap-x-6 gap-y-3 rounded-lg border border-slate-200 bg-white p-5 text-[13.5px] sm:grid-cols-[160px_1fr]">
            {[
              ["Judul", evt.title],
              ["Tanggal", evt.date],
              ["Lokasi", evt.location],
              ["Tipe · kategori", `${evt.type} · ${evt.category}`],
              ["Penyelenggara", evt.organizer || ownerText],
              ["Jenis pendaftaran", mode?.label ?? evt.registration_mode],
              ...(evt.is_paid ? [["Biaya", `${rupiah(evt.fee_amount)} per peserta${evt.onsite_payment ? " · bisa bayar di tempat" : ""}`]] : []),
              ...(evt.is_paid && evt.payment_info ? [["Info pembayaran", evt.payment_info]] : []),
              ["Tautan pendaftaran", evt.registration_link],
              ["Kontak", (evt.contacts ?? []).map((c) => `${c.label}: ${c.value}`).join(" · ")],
            ].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="font-medium text-slate-500">{k}</dt>
                <dd className="whitespace-pre-line text-slate-800">{v}</dd>
              </div>
            ))}
            {evt.description ? (
              <div className="contents">
                <dt className="font-medium text-slate-500">Deskripsi</dt>
                <dd className="whitespace-pre-line text-slate-800">{evt.description}</dd>
              </div>
            ) : null}
          </dl>
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-2 text-[13px] font-medium text-slate-500">Poster</div>
            {evt.image
              // eslint-disable-next-line @next/next/no-img-element
              ? <a href={evt.image} target="_blank" rel="noreferrer"><img src={evt.image} alt={`Poster ${evt.title}`} className="w-full rounded-md border border-slate-100" /></a>
              : <p className="text-[13px] text-slate-400">Tanpa poster (logo FONI yang tampil).</p>}
          </div>
        </div>
      )}

      {access.full ? (
        <>
          <div className="mt-6">
            <EventResults eventId={evt.id} results={results} publicBase={`/events/${evt.id}#hasil`} />
          </div>
          <div className="mt-6">
            <EventDocuments eventId={evt.id} documents={(docs ?? []) as EventDocument[]} />
          </div>
        </>
      ) : null}
      <AuditTrail row={evt} className="mt-5 max-w-2xl" />
    </>
  );
}
