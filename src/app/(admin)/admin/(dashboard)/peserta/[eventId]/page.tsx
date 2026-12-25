import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, Download, FileSpreadsheet, Hash, UserCheck, UserRound, Users, UserX, AlertTriangle, Ticket, Wallet, FileText, Trophy, RefreshCw, ArrowUpDown, Repeat, ListOrdered, PackageCheck, Utensils } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import EventThumb from "@/components/admin/EventThumb";
import FilterBar from "@/components/admin/FilterBar";
import DeleteButton from "@/components/admin/DeleteButton";
import ActionButton from "@/components/admin/ActionButton";
import ExportMenu from "@/components/admin/ExportMenu";
import { EmptyState, IndexTd, Notice, Panel, PanelHeader, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import { ATHLETE_CLASSES } from "@/lib/validations/klub";
import { classAllowedForAge, isGenderMode } from "@/lib/eventClasses";
import { REGISTRATION_MODES } from "@/lib/validations/events";
import { amountDue, classForAge, isFidiParticipant, memberNote, normName, originLabel, ORIGIN_TYPES, rupiah, type ParticipantRow } from "@/lib/participants";
import { PAYMENT_METHODS } from "@/lib/validations/events";
import { eventYear, expectedClasses, fetchParticipants, fetchPesertaEvent, fetchScopedKlubs, migrationHint, requirePeserta } from "../data";
import { adjustEventClasses, autoAssignBibs, deleteParticipant, klubAthletes, participantForEdit, saveParticipantInline, setParticipantStatus, setPaymentStatus } from "../actions";
import { AddParticipantButton, EditParticipantButton, ParticipantPanelProvider } from "@/components/admin/ParticipantPanel";
import PaymentSelect from "../PaymentSelect";
import StatusSelect from "../StatusSelect";
import ResultBadge, { resultStateOf } from "../ResultBadge";
import PendingRegistrations, { type PendingRow } from "@/components/admin/PendingRegistrations";
import { reviewRegistrations } from "../registrationActions";
import type { ParticipantStatus } from "@/lib/participants";

/** Tombol aksi kepala: grid 2 kolom di ponsel (tinggi nyaman disentuh), satu baris ringkas di desktop. */
const BTN = "h-9 justify-center whitespace-nowrap sm:h-8 sm:justify-start";

export const metadata: Metadata = { title: "Peserta event" };

type Filters = { q?: string; klub?: string; class?: string; status?: string; note?: string; pay?: string; saved?: string };

const noteOf = (p: ParticipantRow) => memberNote({ klub_id: p.klub_id, has_athlete: Boolean(p.athlete_id), has_fidi: Boolean(p.athlete?.member_no) });
const asalKey = (p: ParticipantRow) => p.klub_id ?? `asal:${p.origin_type}:${normName(p.origin_name ?? "")}`;
const asalName = (p: ParticipantRow) => originLabel({ klub_name: p.klub?.name, origin_type: p.origin_type, origin_name: p.origin_name });

export default async function PesertaEventPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<Filters> }) {
  const { eventId } = await params;
  const session = await requirePeserta("manage", eventId);
  const f = await searchParams;
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) notFound();
  const [{ rows: all, error }, { rows: regs }, klubs] = await Promise.all([fetchParticipants(eventId), fetchParticipants(eventId, "registrations"), fetchScopedKlubs(session, evt)]);
  const pendingRows: PendingRow[] = regs.map((p) => ({
    id: p.id, name: p.name, gender: p.gender, birth_year: p.birth_year, class: p.class,
    origin: asalName(p), sub: p.klub ? p.klub.region : ORIGIN_TYPES[p.origin_type], contact: [p.phone, p.email].filter(Boolean).join(" · "),
    source: p.source === "public" ? "publik" : p.source === "fidi" ? "fidi" : p.source === "sisdat" ? "klub" : "lain", hasProof: Boolean(p.payment_proof),
    created_at: p.created_at, status: p.status === "rejected" ? "rejected" : "pending", review_note: p.review_note ?? null,
  }));
  const active = all.filter((p) => p.status !== "cancelled");

  // ---- usia & kelas sesuai usia (aturan migrasi 6900) ----
  const expect = await expectedClasses(evt, all);
  const classInfo = (p: ParticipantRow) => {
    const e = expect.get(p.id);
    // Mode Men & Women: kelas tidak berdasarkan usia, jadi tanpa keterangan naik kelas.
    const age = e?.age ?? null, ageClass = isGenderMode(evt.classes) ? null : classForAge(p.gender, age);
    // wrong: kelas tercatat akan diganti sistem (di bawah usia / tidak dibuka) → perlu Sesuaikan kelas.
    const wrong = Boolean(e?.expected && p.class !== e.expected);
    const below = wrong && !classAllowedForAge(p.class, age);
    // raised: kelas di atas kelas usia — karena kelas usianya tidak dibuka (closed) atau sengaja dinaikkan.
    const raised = Boolean(!wrong && ageClass && p.class && ageClass !== p.class);
    const closed = raised && Boolean(evt.classes && ageClass && !evt.classes.includes(ageClass));
    return { age, approx: e?.approx ?? true, expected: e?.expected ?? null, ageClass, wrong, below, raised, closed };
  };

  // ---- statistik ----
  const hadir = active.filter((p) => p.status === "checked_in").length;
  const unregistered = active.filter((p) => noteOf(p)?.key === "unregistered").length;
  const nofidi = active.filter((p) => noteOf(p)?.key === "nofidi").length;
  const tiles = [
    { label: "Terdaftar", value: active.length, icon: Users, hint: `${all.length - active.length} batal` },
    { label: "Hadir", value: hadir, icon: UserCheck, hint: active.length ? `${Math.round((hadir / active.length) * 100)}% dari terdaftar` : "–" },
    { label: "Belum hadir", value: active.length - hadir, icon: UserX, hint: `${active.filter((p) => p.status === "no_show").length} ditandai tidak hadir` },
    { label: "Belum terdaftar atlet", value: unregistered, icon: AlertTriangle, hint: `${nofidi} atlet belum punya FIDI` },
  ];
  // ---- pembayaran (event berbayar) ----
  const payOf = (p: ParticipantRow) => p.payment_status ?? "unpaid";
  const paidRows = active.filter((p) => payOf(p) === "paid"), unpaidRows = active.filter((p) => payOf(p) === "unpaid");
  const received = paidRows.reduce((n, p) => n + (p.paid_amount ?? 0), 0);
  const outstanding = unpaidRows.reduce((n, p) => n + amountDue(p, evt), 0);
  const payTiles = evt.is_paid ? [
    { label: "Lunas", value: `${paidRows.length}/${active.length}`, hint: `${active.filter((p) => payOf(p) === "waived").length} dibebaskan` },
    { label: "Diterima", value: rupiah(received), hint: `${paidRows.filter((p) => p.payment_method === "tunai").length} tunai · ${paidRows.filter((p) => p.payment_method !== "tunai").length} non-tunai` },
    { label: "Belum bayar", value: String(unpaidRows.length), hint: `Sisa tagihan ${rupiah(outstanding)}` },
    { label: "Hadir belum bayar", value: String(unpaidRows.filter((p) => p.status === "checked_in").length), hint: "Perlu ditagih" },
  ] : evt.yaap ? [
    { label: "Lunas lewat YAAP", value: `${active.filter((p) => p.source === "yaap").length}/${active.length}`, hint: "Dibayar di YAAP (VA/QRIS)" },
    { label: "Diterima di YAAP", value: rupiah(active.filter((p) => p.source === "yaap").reduce((n, p) => n + (p.paid_amount ?? 0), 0)), hint: "Harga kategori; biaya layanan YAAP tidak termasuk" },
  ] : [];
  const byClass = new Map<string, { total: number; hadir: number }>();
  for (const p of active) { const k = p.class ?? "–"; const c = byClass.get(k) ?? { total: 0, hadir: 0 }; c.total++; if (p.status === "checked_in") c.hadir++; byClass.set(k, c); }
  const byAsal = new Map<string, { name: string; region: string | null; total: number; hadir: number; unreg: number }>();
  for (const p of active) {
    const k = asalKey(p); const c = byAsal.get(k) ?? { name: asalName(p), region: p.klub?.region ?? null, total: 0, hadir: 0, unreg: 0 };
    c.total++; if (p.status === "checked_in") c.hadir++; if (noteOf(p)?.key === "unregistered") c.unreg++; byAsal.set(k, c);
  }
  const asalList = [...byAsal.entries()].sort((a, b) => b[1].total - a[1].total || a[1].name.localeCompare(b[1].name, "id"));

  // ---- filter ----
  const needle = normName(f.q ?? "");
  const rows = all.filter((p) =>
    (!needle || normName(`${p.name} ${p.bib ?? ""} ${asalName(p)} ${p.ticket_code}`).includes(needle))
    && (!f.klub || asalKey(p) === f.klub)
    && (!f.class || (p.class ?? "–") === f.class)
    && (!f.status || p.status === f.status)
    && (!f.note || (f.note === "fidi" ? isFidiParticipant(p) : f.note === "nonfidi" ? !isFidiParticipant(p) : f.note === "umum" ? !p.klub_id : f.note === "moved" ? classInfo(p).wrong : f.note === "shifted" ? classInfo(p).raised : noteOf(p)?.key === f.note))
    && (!f.pay || !evt.is_paid || payOf(p) === f.pay));
  const filtered = Boolean(f.q || f.klub || f.class || f.status || f.note || f.pay);
  const closedClass = (c: string) => Boolean(evt.classes && c !== "–" && !evt.classes.includes(c));
  const offClass = active.filter((p) => classInfo(p).wrong).length;
  const mode = REGISTRATION_MODES.find((m) => m.value === evt.registration_mode) ?? REGISTRATION_MODES[0];
  const classOrder = (c: string) => { const i = (ATHLETE_CLASSES as readonly string[]).indexOf(c); return i < 0 ? 999 : i; };
  const resultCount = all.filter((p) => { const x = p as typeof p & { rank?: number | null; result_status?: string | null }; return p.status !== "cancelled" && (x.rank != null || x.result_status != null); }).length;
  const done = resultStateOf(evt.resultsPublished, resultCount);
  const exportQs = new URLSearchParams(Object.entries({ q: f.q, klub: f.klub, class: f.class, status: f.status, note: f.note, pay: f.pay }).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <ParticipantPanelProvider
      subtitle={evt.title}
      editHref={`/admin/peserta/${eventId}`}
      action={saveParticipantInline.bind(null, eventId)}
      loadParticipant={participantForEdit.bind(null, eventId)}
      loadAthletes={klubAthletes.bind(null, eventId)}
      klubs={klubs}
      mode={evt.registration_mode}
      eventYear={eventYear(evt)}
        classes={evt.classes}
      payment={evt.is_paid ? { fee: evt.fee_amount ?? 0 } : null}
      isCabang={session.role === "cabang" && !session.organizer}
    >
      <Link href="/admin/peserta" className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Semua event</Link>
      {done ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12.5px] text-slate-600">
          <ResultBadge state={done} />
          <span>Event sudah terselenggara: {done.count} peserta punya hasil{done.published ? "; hasil tampil di halaman event." : ", belum diterbitkan."}</span>
          {session.canResults ? <Link href={`/admin/peserta/${eventId}/hasil`} className="font-semibold text-foni-navy hover:underline">Lihat hasil →</Link> : null}
        </div>
      ) : null}
      <PageHeader
        thumb={<EventThumb src={evt.image} alt={`Poster ${evt.title}`} width={56} />}
        title={evt.title}
        description={`${evt.date ?? evt.starts_at ?? ""}${evt.location ? ` · ${evt.location}` : ""} · Pendaftaran: ${mode.label}${evt.is_paid ? ` · Berbayar ${rupiah(evt.fee_amount)}/peserta` : ""}${session.role === "cabang" && !session.organizer ? ` · menampilkan peserta dari klub di ${session.region}` : ""}`}
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap xl:flex-nowrap">
            {session.canCheckin ? <Link href={`/admin/peserta/${eventId}/registrasi-ulang`} className={buttonClass("primary", "sm", BTN)} title="Registrasi ulang peserta di lokasi"><ClipboardCheck className="h-4 w-4" /> Registrasi ulang</Link> : null}
            <AddParticipantButton className={buttonClass("secondary", "sm", BTN)} />
            <Link href={`/admin/peserta/${eventId}/pilih`} className={buttonClass("secondary", "sm", BTN)} title="Pilih dari klub & atlet"><Users className="h-4 w-4" /> Pilih atlet</Link>
            <Link href={`/admin/peserta/${eventId}/sinkron`} className={buttonClass("secondary", "sm", BTN)} title="Sinkronkan data peserta dengan data atlet"><RefreshCw className="h-4 w-4" /> Sinkronkan</Link>
            {evt.relay.enabled ? <Link href={`/admin/peserta/${eventId}/relay`} className={buttonClass("secondary", "sm", BTN)} title="Susun tim relay dari peserta"><Repeat className="h-4 w-4" /> Tim relay</Link> : null}
            <Link href={`/admin/peserta/${eventId}/tiket`} className={buttonClass("secondary", "sm", BTN)} title="Tiket peserta"><Ticket className="h-4 w-4" /> Tiket</Link>
            {session.canResults ? <Link href={`/admin/peserta/${eventId}/hasil`} className={buttonClass("secondary", "sm", BTN)} title="Hasil & sertifikat"><Trophy className="h-4 w-4" /> Hasil</Link> : null}
            <Link href={`/admin/peserta/${eventId}/impor`} className={buttonClass("secondary", "sm", BTN)} title="Impor peserta dari Excel"><FileSpreadsheet className="h-4 w-4" /> Impor</Link>
            <ExportMenu label="Ekspor" icon={<Download className="h-4 w-4" />} className={buttonClass("secondary", "sm", BTN)} items={[
              { href: `/admin/peserta/${eventId}/ekspor${exportQs ? `?${exportQs}` : ""}`, label: "Excel lengkap (.xlsx)", hint: "Daftar peserta, start list, rekap kelas & klub", icon: <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> },
              { href: `/admin/peserta/${eventId}/ekspor?${new URLSearchParams([...new URLSearchParams(exportQs), ["format", "startlist-xlsx"]])}`, label: "Start list (.xlsx)", hint: "Format timing: Category, No, Start Time, IOF ID, BIB, Sportident…", icon: <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> },
              { href: `/admin/peserta/${eventId}/ekspor?${new URLSearchParams([...new URLSearchParams(exportQs), ["format", "startlist-csv"]])}`, label: "Start list (.csv)", hint: "Format yang sama, untuk software timing", icon: <FileText className="h-4 w-4 text-slate-500" /> },
              { href: `/admin/peserta/${eventId}/start-list`, label: "Starting List (PDF / Excel)", hint: hadir ? "Hanya yang Hadir · atur jam mulai, interval, double/triple" : "Tersedia setelah ada peserta Hadir", icon: <ListOrdered className="h-4 w-4 text-red-600" />, disabled: !hadir },
              ...(evt.pickup.racepack ? [{ href: `/admin/peserta/${eventId}/pengambilan?jenis=racepack`, label: "Daftar Pengambilan Racepack (PDF)", hint: hadir ? "Peserta Hadir, dengan kolom paraf" : "Tersedia setelah ada peserta Hadir", icon: <PackageCheck className="h-4 w-4 text-red-600" />, disabled: !hadir }] : []),
              ...(evt.pickup.konsumsi ? [{ href: `/admin/peserta/${eventId}/pengambilan?jenis=konsumsi`, label: "Daftar Pengambilan Konsumsi (PDF)", hint: hadir ? "Peserta Hadir, dengan kolom paraf" : "Tersedia setelah ada peserta Hadir", icon: <Utensils className="h-4 w-4 text-red-600" />, disabled: !hadir }] : []),
            ]} />
          </div>
        }
      />
      {f.saved ? <div className="mb-4"><Notice tone="success">Peserta tersimpan.</Notice></div> : null}
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {migrationHint(error)}</Notice></div> : null}
      <div className="mb-4"><Notice tone="info">{mode.hint}</Notice></div>
      {pendingRows.length ? <PendingRegistrations eventId={eventId} rows={pendingRows} review={reviewRegistrations.bind(null, eventId)} /> : null}

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(({ label, value, icon: Icon, hint }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
              <Icon className="h-4 w-4 text-foni-orange" />
            </div>
            <div className="font-display mt-1 text-[22px] leading-none text-foni-navy tabular-nums">{value}</div>
            <div className="mt-1 truncate text-[11.5px] text-slate-400">{hint}</div>
          </div>
        ))}
      </div>

      {payTiles.length ? (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {payTiles.map(({ label, value, hint }) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(8,8,89,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
                <Wallet className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="font-display mt-1 text-[20px] leading-none text-foni-navy tabular-nums">{value}</div>
              <div className="mt-1 truncate text-[11.5px] text-slate-400">{hint}</div>
            </div>
          ))}
        </div>
      ) : null}

      {active.length ? (
        <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-5">
          <Panel className="xl:col-span-3">
            <PanelHeader title="Rekap per kelas"
              description={evt.classes ? `Hadir / terdaftar. Kelas dibuka: ${evt.classes.join(", ")}.` : "Hadir / terdaftar. Klik kelas untuk memfilter tabel."}
              actions={offClass && session.canManage ? (
                <ActionButton action={adjustEventClasses.bind(null, eventId)} variant="secondary" title="Sesuaikan kelas?"
                  confirm={`${offClass} peserta berada di kelas di bawah usianya atau kelas yang tidak dibuka. Mereka dipindah ke kelas sesuai usianya (mis. usia 20 di M18 → M20); bila kelas usianya tidak dibuka, ke kelas dibuka terdekat. Peserta yang sengaja naik kelas tidak diubah, begitu juga yang sudah punya hasil; kelas di data atlet klub tidak berubah.`}
                  confirmLabel="Sesuaikan">
                  <ArrowUpDown className="h-3.5 w-3.5" /> Sesuaikan kelas ({offClass})
                </ActionButton>
              ) : null} />
            <ul className="grid grid-cols-4 gap-1.5 p-4 sm:grid-cols-7 lg:grid-cols-9">
              {[...byClass.entries()].sort((a, b) => classOrder(a[0]) - classOrder(b[0])).map(([c, n]) => {
                const on = f.class === c, off = closedClass(c);
                const sp = new URLSearchParams(Object.entries({ ...f, saved: undefined, class: on ? undefined : c }).filter(([, v]) => v) as [string, string][]);
                return (
                  <li key={c}>
                    <Link href={`/admin/peserta/${eventId}${sp.size ? `?${sp}` : ""}`} scroll={false}
                      title={off ? `Kelas ${c} tidak dibuka di event ini` : undefined}
                      className={`flex flex-col items-center rounded-lg border px-1.5 py-1.5 text-center transition-colors ${on ? "border-foni-navy bg-foni-navy text-white" : off ? "border-red-300 bg-red-50 hover:border-red-400" : "border-slate-200 bg-white hover:border-foni-navy/40"}`}>
                      <span className={`text-[10.5px] font-bold tracking-wide ${on ? "text-white/80" : off ? "text-red-600" : "text-slate-500"}`}>{c === "–" ? "Tanpa kelas" : c}{off ? " ✕" : ""}</span>
                      <span className={`text-[14px] font-bold leading-tight tabular-nums ${on ? "text-white" : "text-slate-900"}`}>{n.hadir}<span className={on ? "text-white/60" : "text-slate-400"}>/{n.total}</span></span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Panel>
          <Panel className="xl:col-span-2">
            <PanelHeader title="Rekap per klub / asal" description={`${asalList.length} asal peserta`} />
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-[12.5px]">
                <thead className="sticky top-0 bg-slate-50 text-[10.5px] uppercase tracking-wider text-slate-400">
                  <tr><th className="px-4 py-1.5 text-left font-bold">Klub / asal</th><th className="px-2 py-1.5 text-right font-bold">Hadir</th><th className="px-4 py-1.5 text-right font-bold" title="Peserta dari klub yang belum terdaftar sebagai atlet di SISDAT">Belum terdaftar atlet</th></tr>
                </thead>
                <tbody>
                  {asalList.map(([k, a]) => (
                    <tr key={k} className="border-t border-slate-100">
                      <td className="px-4 py-1.5"><Link href={`/admin/peserta/${eventId}?klub=${encodeURIComponent(k)}`} className="font-medium text-slate-800 hover:text-foni-navy hover:underline">{a.name}</Link>{a.region ? <span className="text-slate-400"> · {a.region.replace("Jakarta ", "Jak")}</span> : null}</td>
                      <td className="px-2 py-1.5 text-right tabular-nums">{a.hadir}/{a.total}</td>
                      <td className="px-4 py-1.5 text-right tabular-nums">{a.unreg ? <span className="font-semibold text-amber-700">{a.unreg}</span> : <span className="text-slate-300">0</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      ) : null}

      <Panel>
        <PanelHeader
          title={`Daftar peserta (${rows.length}${rows.length !== all.length ? ` dari ${all.length}` : ""})`}
          actions={(session.role !== "cabang" || session.organizer) && active.some((p) => !p.bib) ? (
            <ActionButton action={autoAssignBibs.bind(null, eventId)} variant="secondary" title="Nomor dada otomatis?" confirm="Peserta tanpa nomor dada diberi nomor urut (diurutkan per kelas lalu nama). Nomor yang sudah ada tidak diubah." confirmLabel="Buat nomor">
              <Hash className="h-3.5 w-3.5" /> Nomor dada otomatis
            </ActionButton>
          ) : null}
        />
        <FilterBar fields={[
          { name: "q", label: "Cari", type: "search", placeholder: "Cari nama, nomor dada, klub…" },
          { name: "status", label: "Status", type: "select", options: [{ value: "registered", label: "Terdaftar" }, { value: "checked_in", label: "Hadir" }, { value: "no_show", label: "Tidak hadir" }, { value: "cancelled", label: "Batal" }] },
          { name: "class", label: "Kelas", type: "select", options: [...byClass.keys()].sort((a, b) => classOrder(a) - classOrder(b)).map((c) => ({ value: c, label: c === "–" ? "Tanpa kelas" : c })) },
          { name: "klub", label: "Klub / asal", type: "select", options: asalList.map(([k, a]) => ({ value: k, label: a.name })) },
          ...(evt.is_paid ? [{ name: "pay", label: "Pembayaran", type: "select" as const, options: [{ value: "unpaid", label: "Belum bayar" }, { value: "paid", label: "Lunas" }, { value: "waived", label: "Dibebaskan" }] }] : []),
          { name: "note", label: "Keterangan", type: "select", options: [{ value: "fidi", label: "FiDi" }, { value: "nonfidi", label: "Non FiDi" }, { value: "unregistered", label: "Belum terdaftar sebagai atlet" }, { value: "nofidi", label: "Belum punya FIDI" }, { value: "umum", label: "Tanpa klub (umum)" }, { value: "moved", label: "Kelas perlu disesuaikan" }, { value: "shifted", label: "Kelas dinaikkan" }] },
        ]} />
        <TableWrap>
          <Table className="min-w-[860px]">
            <thead>
              <tr>
                <Th align="right">No</Th>
                <Th>Nama</Th>
                <Th>Klub / asal</Th>
                <Th align="center">Kelas</Th>
                <Th>No. dada</Th>
                <Th className="hidden lg:table-cell">WA</Th>
                <Th align="center">Status</Th>
                {evt.is_paid || evt.yaap ? <Th>Pembayaran</Th> : null}
                <Th />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={evt.is_paid || evt.yaap ? 9 : 8}>
                  <EmptyState icon={<UserRound />} title={filtered ? "Tidak ada peserta yang cocok" : "Belum ada peserta"}
                    description={filtered ? "Ubah kata kunci atau filter." : "Pilih langsung dari daftar klub & atlet, tambahkan satu per satu, atau impor dari Excel / Google Sheets."} />
                </td></tr>
              ) : rows.map((p, i) => {
                const note = noteOf(p);
                const ci = classInfo(p);
                return (
                  <tr key={p.id} className={trClass}>
                    <IndexTd n={i + 1} />
                    <Td>
                      <EditParticipantButton pid={p.id} variant="name">{p.name}</EditParticipantButton>
                      <div className="text-[11.5px] text-slate-400">{p.gender === "P" ? "Putri" : "Putra"}{ci.age != null ? <> · <span className="font-medium text-slate-600" title={ci.approx ? `Perkiraan dari tahun lahir ${p.birth_year} (tahun event − tahun lahir)` : `Usia pada tanggal event · lahir ${p.birth_year ?? ""}`}>{ci.approx ? "±" : ""}{ci.age} th</span></> : null}{p.source === "onsite" ? " · daftar di tempat" : p.source === "import" ? " · impor" : p.source === "sisdat" ? " · didaftarkan klub" : p.source === "public" ? " · formulir publik" : p.source === "fidi" ? " · jalur FiDi" : p.source === "yaap" ? " · lewat YAAP" : ""}</div>
                      <span className={`mt-0.5 mr-1 inline-block rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${isFidiParticipant(p) ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{isFidiParticipant(p) ? "FiDi" : "Non FiDi"}</span>
                      {note ? <span className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${note.key === "unregistered" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{note.label}</span> : null}
                    </Td>
                    <Td>
                      <div className="text-slate-800">{asalName(p)}{p.klub_id ? null : <span className="ml-1.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 align-middle text-[10.5px] font-semibold text-amber-800">Tanpa klub</span>}</div>
                      <div className="text-[11.5px] text-slate-400">{p.klub ? `${p.klub.region}${p.klub.registered ? "" : " · klub belum terdaftar"}` : ORIGIN_TYPES[p.origin_type]}</div>
                    </Td>
                    <Td align="center">
                      <div className="font-semibold text-slate-800">{p.class ?? <span className="text-slate-300">–</span>}</div>
{ci.wrong ? <span title={p.class ? `Usia ${ci.age} th. Kelas ${p.class} ${ci.below ? "di bawah usia" : "tidak dibuka"}; klik Sesuaikan kelas di Rekap per kelas, atau ubah peserta ini.` : `Kelas belum terisi saat didaftarkan (tanggal lahir atlet mungkin baru dilengkapi). Usia ${ci.age} th → ${ci.expected}; klik Sesuaikan kelas di Rekap per kelas, atau ubah peserta ini.`} className="mt-0.5 mx-auto block max-w-[9.5rem] text-[10px] italic leading-snug text-red-600">{p.class ? <>Kelas {ci.below ? "dinaikkan" : "diganti"} menjadi {ci.expected}</> : <>Kelas belum terisi, seharusnya {ci.expected}</>}</span> : null}
                      {ci.raised ? <span title={ci.closed ? `Kelas usianya ${ci.ageClass} tidak dibuka di event ini` : `Kelas usianya ${ci.ageClass}; didaftarkan naik ke ${p.class}`} className="mt-0.5 mx-auto block max-w-[9.5rem] text-[10px] italic leading-snug text-sky-700">{ci.closed ? `Kelas dinaikkan karena kelas di usianya (${ci.ageClass}) tidak dibuka` : `Kelas dinaikkan menjadi ${p.class}`}</span> : null}
                    </Td>
                    <Td className="tabular-nums">{p.bib ?? <span className="text-slate-300">–</span>}</Td>
                    <Td className="hidden lg:table-cell whitespace-nowrap text-slate-500">{p.phone ?? "–"}</Td>
                    <Td align="center">
                      <StatusSelect value={p.status as ParticipantStatus} action={setParticipantStatus.bind(null, eventId, p.id)} />
                      {p.status === "checked_in" && p.checked_in_at ? <div className="mt-0.5 text-[11px] text-slate-400">{new Date(p.checked_in_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB</div> : null}
                    </Td>
                    {!evt.is_paid && evt.yaap ? (
                      <Td>
                        {p.source === "yaap"
                          ? <><span className="text-[12.5px] font-medium text-emerald-700">Lunas di YAAP</span><div className="mt-0.5 whitespace-nowrap text-[11px] text-slate-400">{rupiah(p.paid_amount)}{p.payment_method ? ` · ${PAYMENT_METHODS[p.payment_method]}` : ""}</div></>
                          : <span className="text-[12px] text-slate-400">Di luar YAAP</span>}
                      </Td>
                    ) : null}
                    {evt.is_paid ? (
                      <Td>
                        <PaymentSelect value={payOf(p)} action={setPaymentStatus.bind(null, eventId, p.id)} />
                        <div className="mt-0.5 whitespace-nowrap text-[11px] text-slate-400">
                          {payOf(p) === "paid" ? `${rupiah(p.paid_amount)}${p.payment_method ? ` · ${PAYMENT_METHODS[p.payment_method]}` : ""}` : payOf(p) === "unpaid" ? `Tagihan ${rupiah(amountDue(p, evt))}` : p.payment_ref ?? ""}
                        </div>
                      </Td>
                    ) : null}
                    <Td align="right">
                      <div className="flex items-center justify-end gap-0.5">
                        {p.payment_proof ? <a href={`/admin/peserta/${eventId}/bukti/${p.id}`} target="_blank" rel="noopener" title="Bukti bayar" className={buttonClass("ghost", "sm", "px-2 text-emerald-600")}><FileText className="h-3.5 w-3.5" /></a> : null}
                        {p.athlete?.member_no ? null : <a href={`/admin/peserta/${eventId}/tiket/pdf?pid=${p.id}`} target="_blank" rel="noopener" title={p.ticket_sent_at ? `Tiket (sudah dikirim ke ${p.ticket_sent_to ?? "klub"})` : "Tiket PDF"} className={buttonClass("ghost", "sm", `px-2 ${p.ticket_sent_at ? "text-emerald-600" : ""}`)}><Ticket className="h-3.5 w-3.5" /></a>}
                        <EditParticipantButton pid={p.id} iconOnly />
                        <DeleteButton label={`${p.name} dari daftar peserta`} action={deleteParticipant.bind(null, eventId, p.id)} iconOnly />
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
      {session.role === "cabang" && !session.organizer ? <p className="mt-3 text-[12px] text-slate-400">Badge &quot;Belum terdaftar sebagai atlet&quot;: daftarkan atletnya di menu Klub &amp; atlet agar hasil lomba dan poinnya tercatat.</p> : null}
    </ParticipantPanelProvider>
  );
}
