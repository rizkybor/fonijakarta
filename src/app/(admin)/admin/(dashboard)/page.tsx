import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  Newspaper, CalendarDays, Map, Users, BadgeCheck, ClipboardCheck, Plus, Trophy, KeyRound, Network, UserRound, ShieldCheck,
  Images, Megaphone, LayoutTemplate, Handshake, CalendarRange, Plane,
} from "lucide-react";
import { requireAdmin, regionScope, hasPermission, accountScope, canManageRoles, type AdminSession } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AnnouncementBanner from "@/components/admin/AnnouncementBanner";
import { Badge, ButtonLink, EmptyState, Notice, Panel, PanelHeader } from "@/components/admin/ui";
import { todayJakarta } from "@/lib/events";
import { CR_TYPES, type ChangeRequestRow } from "@/lib/validations/changeRequest";
import { fetchMaintenance } from "@/lib/maintenance";
import { fetchActiveDelegations, fetchAthletesPerRegion, fetchClassIssues, fetchKlubGaps, fetchSeasonStandings, fetchSeasonYears, fetchUpcomingEvents, type ActionItem } from "@/lib/dashboard";
import { ActionPanel, ClassIssuesPanel, DelegationsPanel, RegionBarsPanel, SeasonPanel, UpcomingEventsPanel } from "@/components/admin/DashboardPanels";
import { countPendingReview } from "./events/data";
import { eventAccess } from "./events/access";

export const metadata: Metadata = { title: "Dashboard" };

type Stat = { label: string; href: string; icon: typeof Newspaper; value: number; hint?: string };

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ forbidden?: string; musim?: string }>;
}) {
  const session = await requireAdmin();
  if (session.role === "klub") redirect("/admin/klub-saya");
  if (session.role === "bendahara") redirect("/admin/bendahara");
  const { forbidden, musim } = await searchParams;
  if (session.role === "humas") return <HumasDashboard session={session} forbidden={Boolean(forbidden)} />;
  const scope = regionScope(session);
  const isProv = session.role === "superadmin" || session.role === "admin";
  const supabase = await createServerSupabase();
  const today = todayJakarta();

  type CountQuery = ReturnType<ReturnType<typeof supabase.from>["select"]>;
  const count = async (table: string, mod?: (q: CountQuery) => CountQuery) => {
    let q = supabase.from(table).select("id", { count: "exact", head: true }) as CountQuery;
    if (mod) q = mod(q);
    const { count: c } = await q;
    return c ?? 0;
  };

  // ---- statistik sesuai peran ----
  const statPromises: Promise<Stat>[] = [];
  if (isProv) {
    statPromises.push(
      count("berita", (q) => q.eq("is_published", true)).then((v) => ({ label: "Berita terbit", href: "/admin/berita?status=published", icon: Newspaper, value: v })),
      count("berita", (q) => q.eq("is_published", false)).then((v) => ({ label: "Draf berita", href: "/admin/berita?status=draft", icon: Newspaper, value: v })),
      count("events", (q) => q.gte("starts_at", today)).then((v) => ({ label: "Event akan datang", href: "/admin/events?time=upcoming", icon: CalendarDays, value: v })),
    );
  }
  statPromises.push(
    count("klub", (q) => (scope ? q.eq("region", scope) : q)).then((v) => ({ label: "Klub", href: "/admin/klub", icon: Users, value: v })),
    (async () => {
      let q = supabase.from("athletes").select("id, klub!inner(region)", { count: "exact", head: true });
      if (scope) q = q.eq("klub.region", scope);
      const { count: c } = await q;
      return { label: "Atlet", href: "/admin/atlet", icon: UserRound, value: c ?? 0 } as Stat;
    })(),
    count("sdm_tersertifikasi", (q) => (scope ? q.eq("region", scope) : q)).then((v) => ({ label: "Tenaga ahli", href: "/admin/sdm", icon: BadgeCheck, value: v })),
    count("galeripeta", (q) => (scope ? q.eq("region", scope) : q)).then((v) => ({ label: "Peta", href: "/admin/peta", icon: Map, value: v })),
  );

  const can = (k: Parameters<typeof hasPermission>[1]) => hasPermission(session, k);
  // Klasemen musim: Pengurus Provinsi (seluruh DKI) & Pengurus Cabang (wilayahnya; dikunci di database)
  const showSeason = isProv || session.role === "cabang";
  const thisYear = Number(today.slice(0, 4));
  const seasonYear = /^\d{4}$/.test(musim ?? "") && Number(musim) >= 2000 && Number(musim) <= thisYear + 1 ? Number(musim) : thisYear;
  const [stats, { data: pendingData }, upcoming, classIssues, klubGaps, delegations, eventReview, perRegion, season, seasonYears] = await Promise.all([
    Promise.all(statPromises),
    can("persetujuan.review") ? supabase.from("change_requests").select("*, klub(name, region)").eq("status", "pending").order("created_at").limit(5) : Promise.resolve({ data: [] }),
    fetchUpcomingEvents(supabase, session, 5),
    can("atlet.view") ? fetchClassIssues(supabase, scope) : Promise.resolve([]),
    can("klub.manage") ? fetchKlubGaps(supabase, scope) : Promise.resolve(null),
    can("delegasi.view") ? fetchActiveDelegations(supabase) : Promise.resolve([]),
    countPendingReview(session),
    isProv && can("atlet.view") ? fetchAthletesPerRegion(supabase) : Promise.resolve([]),
    showSeason ? fetchSeasonStandings(supabase, seasonYear) : Promise.resolve(null),
    showSeason ? fetchSeasonYears(supabase, thisYear) : Promise.resolve([] as number[]),
  ]);
  const pending = (pendingData ?? []) as ChangeRequestRow[];

  // ---- perlu tindakan ----
  const regPending = upcoming.filter((e) => e.canManage && e.pending);
  const invalid = classIssues.filter((i) => i.status === "invalid").length;
  const actions: ActionItem[] = [
    { label: "Pengajuan data atlet & klub", count: can("persetujuan.review") ? session.pendingCount : 0, href: "/admin/persetujuan", tone: "warning", hint: scope ? `Dari klub di ${scope}` : "Tambah, ubah, hapus atlet & profil klub" },
    { label: "Event menunggu persetujuan", count: eventReview, href: "/admin/events?approval=pending", tone: "warning", hint: scope ? "Event klub di wilayah Anda" : "Event dari Pengurus Cabang & klub" },
    { label: "Pendaftaran peserta menunggu konfirmasi", count: regPending.reduce((n, e) => n + e.pending, 0), href: regPending[0] ? `/admin/peserta/${regPending[0].id}#konfirmasi` : "/admin/peserta", tone: "warning", hint: regPending.map((e) => e.title).join(", ") },
    { label: "Pengajuan umum", count: session.submissionCount, href: "/admin/pengajuan?status=pending", tone: "warning", hint: scope ? "Dari klub di wilayah Anda" : "Dari Pengurus Cabang" },
    { label: "Laporan menunggu tinjauan", count: session.reportCount, href: "/admin/laporan?view=review&status=submitted", tone: "info" },
    { label: "Atlet tidak sesuai kelas usianya", count: invalid, href: "/admin/atlet", tone: "danger", hint: "Perlu ganti kelas" },
    { label: "Atlet segera harus naik kelas", count: classIssues.length - invalid, href: "/admin/atlet", tone: "info", hint: "Dalam 60 hari ke depan" },
    { label: "Klub belum punya dokumen legalitas", count: klubGaps?.noLegal ?? 0, href: "/admin/klub?legal=0", tone: "info", hint: `dari ${klubGaps?.total ?? 0} klub` },
    { label: "Klub belum punya akun", count: klubGaps?.noAccount ?? 0, href: "/admin/klub?account=0", tone: "info", hint: "Klub belum bisa mengajukan data sendiri" },
  ];

  // ---- aksi cepat sesuai peran ----
  const quick = isProv
    ? [
        { href: "/admin/events/new", label: "Tambah event", icon: CalendarDays },
        { href: "/admin/berita/new", label: "Tulis berita", icon: Newspaper },
        ...(can("delegasi.manage") ? [{ href: "/admin/delegasi/new", label: "Buat delegasi", icon: Plane }] : []),
        { href: "/admin/klub/new", label: "Tambah klub", icon: Users },
        { href: "/admin/sistem-poin", label: "Sistem poin", icon: Trophy },
        ...(accountScope(session) === "all" ? [{ href: "/admin/akun", label: "Kelola akun", icon: KeyRound }] : []),
        ...(canManageRoles(session) ? [{ href: "/admin/peran", label: "Peran & hak", icon: ShieldCheck }] : []),
        ...(session.permissions.includes("pengurus.manage") ? [{ href: "/admin/pengurus", label: "Pengurus", icon: Network }] : []),
      ]
    : [
        ...(eventAccess(session).own ? [{ href: "/admin/events/new", label: "Tambah event", icon: CalendarDays }] : []),
        { href: "/admin/klub/new", label: "Tambah klub", icon: Users },
        { href: "/admin/sdm/new", label: "Tambah tenaga ahli", icon: BadgeCheck },
        { href: "/admin/peta/new", label: "Tambah peta", icon: Map },
      ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={scope ? `Ringkasan wilayah ${scope}. Anda mengelola klub, atlet, SDM, dan peta di wilayah ini.` : "Ringkasan konten situs FONI Pengprov DKI Jakarta."}
        actions={<ButtonLink href="/admin/panduan" variant="secondary" size="sm">Panduan</ButtonLink>}
      />
      {forbidden ? <div className="mb-4"><Notice tone="warning">{forbidden === "2" ? "Data itu dibuat akun lain (Pengurus Provinsi). Pengurus Cabang hanya bisa mengubah atau menghapus data yang dibuatnya sendiri." : "Halaman itu tidak tersedia untuk peran akun Anda."}</Notice></div> : null}
      <AnnouncementBanner />
      {(await fetchMaintenance()).enabled ? (
        <div className="mb-3">
          <Notice tone="warning">
            <span className="font-semibold">Mode maintenance aktif.</span> Situs publik sedang ditutup dan pengunjung hanya melihat layar perbaikan.{" "}
            <Link href="/admin/menu" className="font-semibold underline underline-offset-2">Kelola</Link>{" · "}
            <a href="/admin/pratinjau" target="_blank" rel="noopener" className="font-semibold underline underline-offset-2">Pratinjau situs</a>
          </Notice>
        </div>
      ) : null}

      <ActionPanel items={actions} />

      <div className={`grid grid-cols-2 gap-3 md:grid-cols-4 ${stats.length > 4 ? "xl:grid-cols-7" : ""}`}>
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="group flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-3 transition-all hover:-translate-y-px hover:border-foni-navy/30 hover:shadow-md hover:shadow-foni-navy/5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foni-navy text-foni-orange"><s.icon className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] text-slate-500">{s.label}</span>
              <span className="font-display block text-[19px] tabular-nums leading-tight text-foni-navy">{s.value}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
        {showSeason ? <SeasonPanel data={season} years={seasonYears} scope={scope} /> : null}
        <UpcomingEventsPanel events={upcoming} scopeNote={scope ? `Jumlah peserta dari klub di ${scope}.` : undefined} />
        {can("persetujuan.review") ? <Panel>
          <PanelHeader
            title="Pengajuan menunggu"
            description={scope ? `Dari klub di ${scope}.` : "Dari seluruh akun klub."}
            actions={pending.length ? <ButtonLink href="/admin/persetujuan" variant="secondary" size="sm">Lihat semua</ButtonLink> : undefined}
          />
          {pending.length === 0 ? (
            <EmptyState icon={<ClipboardCheck />} title="Tidak ada pengajuan menunggu" description="Pengajuan dari akun klub akan muncul di sini." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {pending.map((cr) => (
                <li key={cr.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-medium text-slate-900">{CR_TYPES[cr.type] ?? cr.type}{cr.payload?.name ? ` · ${String(cr.payload.name)}` : ""}</div>
                    <div className="truncate text-[12px] text-slate-400">{cr.klub?.name}{cr.klub?.region ? ` · ${cr.klub.region}` : ""}</div>
                  </div>
                  <Badge tone="warning">Menunggu</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel> : null}
        </div>

        <div className="space-y-6">
        <Panel>
          <PanelHeader title="Aksi cepat" />
          <ul className="p-2">
            {quick.map((q) => (
              <li key={q.href}>
                <Link href={q.href} className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] text-slate-700 transition-colors hover:bg-foni-navy/[0.05] hover:text-foni-navy">
                  <q.icon className="h-4 w-4 text-slate-400" />
                  <span className="flex-1">{q.label}</span>
                  <Plus className="h-3.5 w-3.5 text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
        <ClassIssuesPanel issues={classIssues} showRegion={!scope} />
        <DelegationsPanel items={delegations} scopeNote={scope ? `Jumlah atlet dari wilayah ${scope}.` : undefined} />
        <RegionBarsPanel rows={perRegion} />
        </div>
      </div>
    </>
  );
}

/** Dashboard Humas: konten publik & komunikasi saja (tanpa data keanggotaan). */
async function HumasDashboard({ session, forbidden }: { session: AdminSession; forbidden: boolean }) {
  const supabase = await createServerSupabase();
  const today = todayJakarta();
  const can = (k: Parameters<typeof hasPermission>[1]) => hasPermission(session, k);
  const head = (table: string) => supabase.from(table).select("id", { count: "exact", head: true });
  const n = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;

  const since = new Date(Date.parse(`${today}T00:00:00Z`) - 30 * 86_400_000).toISOString();
  const [published, drafts, upcoming, albums, agenda, { data: latest }, nextEvents, resultsOut, delegDone] = await Promise.all([
    can("berita.manage") ? n(head("berita").eq("is_published", true)) : Promise.resolve(-1),
    can("berita.manage") ? n(head("berita").eq("is_published", false)) : Promise.resolve(-1),
    can("events.manage") ? n(head("events").gte("starts_at", today)) : Promise.resolve(-1),
    can("galeri.manage") ? n(head("galeri_kegiatan")) : Promise.resolve(-1),
    can("events.manage") ? n(head("kalender_kegiatan").gte("starts_on", today)) : Promise.resolve(-1),
    can("berita.manage")
      ? supabase.from("berita").select("id, title, is_published, published_at").order("published_at", { ascending: false }).limit(6)
      : Promise.resolve({ data: [] as { id: string; title: string; is_published: boolean; published_at: string }[] }),
    fetchUpcomingEvents(supabase, session, 4),
    n(head("events").gte("results_published_at", since)),
    can("delegasi.view") ? n(head("delegations").eq("status", "completed").gte("updated_at", since)) : Promise.resolve(0),
  ]);
  const actions: ActionItem[] = [
    { label: "Draf berita belum terbit", count: Math.max(drafts, 0), href: "/admin/berita?status=draft", tone: "warning" },
    { label: "Hasil event terbit 30 hari terakhir", count: resultsOut, href: "/admin/events?time=past", tone: "info", hint: "Bahan berita hasil lomba" },
    { label: "Delegasi selesai 30 hari terakhir", count: delegDone, href: "/admin/delegasi", tone: "info", hint: "Bahan berita prestasi kontingen" },
  ];

  const stats: Stat[] = ([
    { label: "Berita terbit", href: "/admin/berita?status=published", icon: Newspaper, value: published },
    { label: "Draf berita", href: "/admin/berita?status=draft", icon: Newspaper, value: drafts },
    { label: "Event akan datang", href: "/admin/events?time=upcoming", icon: CalendarDays, value: upcoming },
    { label: "Agenda kalender", href: "/admin/kalender", icon: CalendarRange, value: agenda },
    { label: "Album galeri", href: "/admin/galeri", icon: Images, value: albums },
  ] as Stat[]).filter((x) => x.value >= 0);

  const quick = [
    can("berita.manage") && { href: "/admin/berita/new", label: "Tulis berita", icon: Newspaper },
    can("events.manage") && { href: "/admin/events/new", label: "Tambah event", icon: CalendarDays },
    can("events.manage") && { href: "/admin/kalender/new", label: "Tambah agenda kalender", icon: CalendarRange },
    can("galeri.manage") && { href: "/admin/galeri/new", label: "Tambah album galeri", icon: Images },
    can("pengumuman.manage") && { href: "/admin/pengumuman/new", label: "Buat pengumuman", icon: Megaphone },
    can("beranda.manage") && { href: "/admin/beranda", label: "Tampilan beranda", icon: LayoutTemplate },
    can("partner.manage") && { href: "/admin/partner", label: "Mitra & sponsor", icon: Handshake },
  ].filter(Boolean) as { href: string; label: string; icon: typeof Newspaper }[];

  const items = (latest ?? []) as { id: string; title: string; is_published: boolean; published_at: string }[];
  return (
    <>
      <PageHeader title="Dashboard" description="Ringkasan konten dan komunikasi publik FONI Pengprov DKI Jakarta." actions={<ButtonLink href="/admin/panduan" variant="secondary" size="sm">Panduan</ButtonLink>} />
      {forbidden ? <div className="mb-4"><Notice tone="warning">Halaman itu tidak tersedia untuk peran Humas.</Notice></div> : null}
      <AnnouncementBanner />
      {(await fetchMaintenance()).enabled ? (
        <div className="mb-3">
          <Notice tone="warning">
            <span className="font-semibold">Mode maintenance aktif.</span> Situs publik sedang ditutup dan pengunjung hanya melihat layar perbaikan.{" "}
            <Link href="/admin/menu" className="font-semibold underline underline-offset-2">Kelola</Link>{" · "}
            <a href="/admin/pratinjau" target="_blank" rel="noopener" className="font-semibold underline underline-offset-2">Pratinjau situs</a>
          </Notice>
        </div>
      ) : null}
      <ActionPanel items={actions} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 transition-all hover:-translate-y-px hover:border-foni-navy/30 hover:shadow-md hover:shadow-foni-navy/5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-foni-navy text-foni-orange"><s.icon className="h-4 w-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] text-slate-500">{s.label}</span>
              <span className="font-display block text-[20px] tabular-nums leading-tight text-foni-navy">{s.value}</span>
            </span>
          </Link>
        ))}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
        <UpcomingEventsPanel events={nextEvents} />
        <Panel>
          <PanelHeader title="Berita terbaru" description="Terbit maupun draf." actions={items.length ? <ButtonLink href="/admin/berita" variant="secondary" size="sm">Lihat semua</ButtonLink> : undefined} />
          {items.length === 0 ? (
            <EmptyState icon={<Newspaper />} title="Belum ada berita" description="Tulis berita pertama untuk ditampilkan di situs." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((b) => (
                <li key={b.id}>
                  <Link href={`/admin/berita/${b.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50">
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-medium text-slate-900">{b.title}</div>
                      <div className="text-[12px] text-slate-400">{new Date(b.published_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })}</div>
                    </div>
                    <Badge tone={b.is_published ? "success" : "neutral"}>{b.is_published ? "Terbit" : "Draf"}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        </div>
        <Panel className="self-start">
          <PanelHeader title="Aksi cepat" />
          <ul className="p-2">
            {quick.map((q) => (
              <li key={q.href}>
                <Link href={q.href} className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] text-slate-700 transition-colors hover:bg-foni-navy/[0.05] hover:text-foni-navy">
                  <q.icon className="h-4 w-4 text-slate-400" />
                  <span className="flex-1">{q.label}</span>
                  <Plus className="h-3.5 w-3.5 text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
