"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  CalendarCheck,
  LayoutDashboard, Newspaper, CalendarDays, Map, Users, BadgeCheck, Network, Handshake,
  ClipboardCheck, Shield, KeyRound, ShieldCheck, UserRound, Search, ChevronDown, CalendarClock, MonitorPlay, MapPinned, Trophy, FileText, Bell, BookOpen, Flag, FileBarChart2, Archive, Megaphone, History, HardDrive, ExternalLink, LogOut, Menu, X, PanelLeftClose, PanelLeftOpen, Images, CalendarRange, PanelTop, Wallet, Mail, ClipboardList,
  Award,
} from "lucide-react";
import { cn } from "@/lib/utils";
import RouteProgress from "@/components/admin/RouteProgress";
import TopoPattern from "@/components/TopoPattern";
import { ConfirmProvider } from "@/components/admin/ConfirmDialog";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { fmtDate } from "@/lib/datetime";
import type { PermissionKey } from "@/lib/auth/permissions";

/** Tampil bila peran termasuk `roles` ATAU akun punya salah satu hak di `perms`; `need` = hak yang wajib dimiliki juga. */
type Item = { href: string; label: string; icon: typeof LayoutDashboard; roles?: Role[]; perms?: PermissionKey[]; need?: PermissionKey; exact?: boolean; group: string };

/** Tick tiap menit untuk chip tanggal di topbar (tanpa setState di effect). */
function subscribeMinute(cb: () => void) { const t = setInterval(cb, 60_000); return () => clearInterval(t); }

/** Sidebar diperkecil (desktop), diingat di perangkat. */
const MINI_KEY = "foni-admin-sidebar-mini";
const miniListeners = new Set<() => void>();
function subscribeMini(cb: () => void) {
  miniListeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key === MINI_KEY) cb(); };
  window.addEventListener("storage", onStorage);
  return () => { miniListeners.delete(cb); window.removeEventListener("storage", onStorage); };
}
const readMini = () => { try { return localStorage.getItem(MINI_KEY) === "1"; } catch { return false; } };
function setMini(v: boolean) {
  try { if (v) localStorage.setItem(MINI_KEY, "1"); else localStorage.removeItem(MINI_KEY); } catch { /* penyimpanan dinonaktifkan */ }
  miniListeners.forEach((l) => l());
}

const NAV: Item[] = [
  { group: "Umum", href: "/admin", label: "Dashboard", icon: LayoutDashboard, roles: ["superadmin", "admin", "humas", "cabang"], exact: true },
  { group: "Umum", href: "/admin/klub-saya", label: "Klub saya", icon: Shield, roles: ["klub"] },
  { group: "Umum", href: "/admin/daftar-event", label: "Daftar event", icon: CalendarCheck, roles: ["klub"], need: "events.register" },
  { group: "Umum", href: "/admin/notifikasi", label: "Notifikasi", icon: Bell, roles: ["superadmin", "admin", "humas", "bendahara", "cabang", "klub"] },
  { group: "Umum", href: "/admin/panduan", label: "Panduan", icon: BookOpen, roles: ["superadmin", "admin", "humas", "bendahara", "cabang", "klub"] },
  { group: "Konten", href: "/admin/beranda", label: "Beranda", icon: MonitorPlay, perms: ["beranda.manage"] },
  { group: "Konten", href: "/admin/berita", label: "Berita", icon: Newspaper, perms: ["berita.manage"] },
  { group: "Konten", href: "/admin/events", label: "Events", icon: CalendarDays, perms: ["events.manage", "events.own", "events.review"] },
  { group: "Konten", href: "/admin/kalender", label: "Kalender", icon: CalendarRange, perms: ["events.manage"] },
  { group: "Konten", href: "/admin/galeri", label: "Galeri kegiatan", icon: Images, perms: ["galeri.manage"] },
  { group: "Konten", href: "/admin/peta", label: "Galeri peta", icon: Map, perms: ["peta.manage"] },
  { group: "Pengaturan situs", href: "/admin/menu", label: "Menu & maintenance", icon: PanelTop, perms: ["menu.manage"] },
  { group: "Pengaturan situs", href: "/admin/wilayah", label: "Wilayah di situs", icon: MapPinned, perms: ["beranda.manage"] },
  { group: "Keanggotaan", href: "/admin/klub", label: "Klub & atlet", icon: Users, perms: ["klub.manage"] },
  { group: "Keanggotaan", href: "/admin/atlet", label: "Rekap atlet", icon: UserRound, perms: ["atlet.view"] },
  { group: "Keanggotaan", href: "/admin/sdm", label: "Tenaga ahli", icon: BadgeCheck, perms: ["sdm.manage"] },
  { group: "Keanggotaan", href: "/admin/peserta", label: "Peserta event", icon: ClipboardList, perms: ["peserta.manage", "registrasi.checkin", "events.own"] },
  { group: "Keanggotaan", href: "/admin/sertifikat", label: "Daftar sertifikat", icon: Award, roles: ["superadmin", "admin"], need: "events.manage" },
  { group: "Keanggotaan", href: "/admin/persetujuan", label: "Persetujuan atlet", icon: ClipboardCheck, perms: ["persetujuan.review"] },
  { group: "Keanggotaan", href: "/admin/pengajuan", label: "Pengajuan", icon: FileText, roles: ["superadmin", "admin", "cabang", "klub"] },
  { group: "Keanggotaan", href: "/admin/laporan", label: "Laporan", icon: FileBarChart2, roles: ["superadmin", "admin", "cabang"] },
  { group: "Keanggotaan", href: "/admin/delegasi", label: "Delegasi", icon: Flag, perms: ["delegasi.view", "delegasi.manage"] },
  { group: "Keanggotaan", href: "/admin/sistem-poin", label: "Sistem poin", icon: Trophy, perms: ["sistem_poin.manage"] },
  { group: "Organisasi", href: "/admin/surat", label: "Surat", icon: Mail, perms: ["surat.manage"] },
  { group: "Organisasi", href: "/admin/arsip", label: "Arsip", icon: Archive, perms: ["arsip.manage"] },
  { group: "Organisasi", href: "/admin/bendahara", label: "Kas Pengprov", icon: Wallet, perms: ["kas.manage"] },
  { group: "Organisasi", href: "/admin/pengurus", label: "Pengurus", icon: Network, perms: ["pengurus.manage"] },
  { group: "Organisasi", href: "/admin/partner", label: "Mitra & sponsor", icon: Handshake, perms: ["partner.manage"] },
  { group: "Organisasi", href: "/admin/pengumuman", label: "Pengumuman", icon: Megaphone, perms: ["pengumuman.manage"] },
  { group: "Organisasi", href: "/admin/akun", label: "Akun", icon: KeyRound, perms: ["akun.manage"] },
  { group: "Organisasi", href: "/admin/peran", label: "Peran & hak", icon: ShieldCheck, perms: ["peran.manage"] },
  { group: "Sistem", href: "/admin/aktivitas", label: "Riwayat aktivitas", icon: History, perms: ["aktivitas.view"] },
  { group: "Sistem", href: "/admin/penyimpanan", label: "Penyimpanan", icon: HardDrive, perms: ["penyimpanan.view"] },
];

export default function AdminShell({
  email,
  role,
  permissions = [],
  scope,
  avatar,
  pendingCount,
  submissionCount = 0,
  unreadCount = 0,
  reportCount = 0,
  signOutAction,
  children,
}: {
  email: string;
  role: Role;
  permissions?: PermissionKey[];
  scope?: string | null;
  /** Gambar profil (mis. logo Pengcab); bila kosong tampil inisial. */
  avatar?: string | null;
  pendingCount?: number;
  submissionCount?: number;
  unreadCount?: number;
  reportCount?: number;
  signOutAction: () => Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const collapsed = useSyncExternalStore(subscribeMini, readMini, () => false);

  const canSearchAtlet = role === "superadmin" || permissions.includes("atlet.view");
  const canSearch = canSearchAtlet || permissions.includes("berita.manage");
  const items = NAV.filter((i) => ((i.roles?.includes(role) ?? false) || role === "superadmin" && Boolean(i.perms) || (i.perms?.some((p) => permissions.includes(p)) ?? false))
    && (!i.need || permissions.includes(i.need)));
  const groups = Array.from(new Set(items.map((i) => i.group)));
  const current = items.find((i) => (i.exact ? pathname === i.href : pathname.startsWith(i.href)));

  const initials = email.replace(/@.*/, "").split(/[._-]/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "A";
  const today = useSyncExternalStore(subscribeMinute, () => fmtDate(new Date(), "long"), () => "");

  const renderSidebar = (mini: boolean) => (
    <div className="relative flex h-full flex-col overflow-hidden bg-[radial-gradient(140%_70%_at_0%_0%,#1c1c8c_0%,#0b0b62_45%,#06063f_100%)] text-white">
      {/* Latar: peta topografi samar + cahaya oranye lembut, senada dengan banner klub */}
      <TopoPattern
        className="pointer-events-none absolute inset-0 h-full w-full"
        width={240} height={900}
        peaks={[{ x: 40, y: 760, r: 190, rings: 12, seed: 2.2 }, { x: 230, y: 330, r: 150, rings: 9, seed: 5.1 }]}
        opacity={0.07}
      />
      <div aria-hidden="true" className="pointer-events-none absolute -left-16 top-0 h-56 w-56 rounded-full bg-foni-orange/[0.10] blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#05052f] to-transparent" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-white/0 via-white/15 to-white/0" />

      <div className={cn("relative flex h-16 items-center gap-3", mini ? "justify-center px-0" : "px-4")}>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/95 shadow-md shadow-black/20">
          <Image src="/logo/logofonidki-96.png" alt="" width={26} height={26} />
        </div>
        <div className={cn("min-w-0 leading-tight", mini && "hidden")}>
          <div className="font-display text-[13.5px] uppercase tracking-wide text-white">SISDAT FONI DKI</div>
          <div className="flex items-center gap-1.5 text-[10.5px] text-white/50"><span className="h-1 w-1 rounded-full bg-foni-orange" /><span className="font-semibold tracking-wider text-white/70">SISDAT</span> Sistem Data</div>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="ml-auto rounded-md p-1.5 text-white/70 hover:bg-white/10 lg:hidden" aria-label="Tutup menu">
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className={cn("relative flex-1 overflow-y-auto pb-3 pt-1 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.15)_transparent]", mini ? "px-2" : "px-3")}>
        {groups.map((g) => (
          <div key={g} className="mb-3">
            {mini
              ? <div className="mx-auto mb-2 mt-1 h-px w-6 bg-white/15" aria-hidden />
              : <div className="px-2.5 pb-1.5 pt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/30">{g}</div>}
            <ul className="space-y-0.5">
              {items.filter((i) => i.group === g).map(({ href, label, icon: Icon, exact }) => {
                const active = exact ? pathname === href : pathname.startsWith(href);
                const badge = href === "/admin/persetujuan" ? pendingCount ?? 0 : href === "/admin/pengajuan" ? submissionCount : href === "/admin/notifikasi" ? unreadCount : href === "/admin/laporan" ? reportCount : 0;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      title={mini ? label : undefined}
                      aria-label={mini ? label : undefined}
                      className={cn(
                        "group relative flex h-9 items-center gap-2.5 rounded-lg text-[13px] transition-[background-color,color,transform] duration-150",
                        mini ? "justify-center px-0" : "px-2.5",
                        active
                          ? "bg-white/[0.12] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] ring-1 ring-white/10"
                          : "text-white/65 hover:translate-x-px hover:bg-white/[0.06] hover:text-white active:bg-white/10",
                      )}
                    >
                      <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors", active ? "bg-foni-orange text-foni-navy" : "bg-white/[0.06] text-white/55 group-hover:bg-white/10 group-hover:text-white")}>
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      {mini ? (
                        badge ? <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-foni-orange ring-2 ring-[#0b0b62]" aria-hidden /> : null
                      ) : (
                        <>
                          <span className="flex-1 truncate">{label}</span>
                          {badge ? <span className="rounded-full bg-foni-orange px-1.5 text-[10.5px] font-bold leading-[18px] text-foni-navy shadow-sm">{badge > 99 ? "99+" : badge}</span> : null}
                        </>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {mini ? (
        <div className="relative flex flex-col items-center gap-1.5 p-2 pb-3">
          <span title={`${email} · ${ROLE_LABELS[role]}${scope ? ` · ${scope}` : ""}`} className="flex h-8 w-8 items-center justify-center rounded-full bg-[linear-gradient(135deg,#faae47,#f28c1c)] text-[12px] font-bold text-foni-navy shadow-sm">{initials}</span>
          <Link href="/" target="_blank" title="Situs" aria-label="Situs" className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.06] text-white/75 hover:bg-white/10 hover:text-white"><ExternalLink className="h-3.5 w-3.5" /></Link>
          <form action={signOutAction}>
            <button type="submit" title="Keluar" aria-label="Keluar" className="grid h-8 w-8 place-items-center rounded-lg bg-white/[0.06] text-white/75 hover:bg-red-500/80 hover:text-white"><LogOut className="h-3.5 w-3.5" /></button>
          </form>
        </div>
      ) : (
      <div className="relative p-3">
        <div className="rounded-xl border border-white/10 bg-white/[0.06] p-2.5 backdrop-blur">
          <div className="flex items-center gap-2.5">
            {avatar ? (
              <span className="flex h-9 w-[72px] shrink-0 items-center justify-center rounded-lg bg-white px-1.5 shadow-sm"><Image src={avatar} alt="" width={216} height={80} unoptimized className="max-h-full w-auto max-w-full object-contain" /></span>
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#faae47,#f28c1c)] text-[12px] font-bold text-foni-navy shadow-sm">{initials}</span>
            )}
            <div className="min-w-0">
              <div className="truncate text-[12.5px] font-semibold text-white" title={email}>{email}</div>
              <div className="truncate text-[10.5px] text-white/50">{ROLE_LABELS[role]}{scope ? ` · ${scope}` : ""}</div>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1">
            <Link href="/" target="_blank" className="flex h-8 items-center justify-center gap-1.5 rounded-lg bg-white/[0.06] text-[12px] text-white/75 hover:bg-white/10 hover:text-white">
              <ExternalLink className="h-3.5 w-3.5" /> Situs
            </Link>
            <form action={signOutAction} className="contents">
              <button type="submit" className="flex h-8 items-center justify-center gap-1.5 rounded-lg bg-white/[0.06] text-[12px] text-white/75 hover:bg-red-500/80 hover:text-white" title="Keluar">
                <LogOut className="h-3.5 w-3.5" /> Keluar
              </button>
            </form>
          </div>
        </div>
      </div>
      )}
    </div>
  );

  const reviewTotal = (pendingCount ?? 0) + submissionCount + reportCount;
  const CurrentIcon = current?.icon ?? LayoutDashboard;

  return (
    <ConfirmProvider>
    <div className="flex min-h-screen bg-[#f6f7fa]">
      <aside className={cn("fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block", collapsed ? "w-[68px]" : "w-60")}>{renderSidebar(collapsed)}</aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">{renderSidebar(false)}</aside>
        </div>
      ) : null}

      <div className={cn("flex min-w-0 flex-1 flex-col transition-[padding] duration-200", collapsed ? "lg:pl-[68px]" : "lg:pl-60")}>
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/85 backdrop-blur-xl">
          <RouteProgress />
          <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
            <button type="button" onClick={() => setOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Buka menu">
              <Menu className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => setMini(!collapsed)} className="hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-foni-navy lg:inline-flex"
              aria-label={collapsed ? "Lebarkan menu" : "Perkecil menu"} title={collapsed ? "Lebarkan menu" : "Perkecil menu"}>
              {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
            </button>

            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foni-navy text-white shadow-sm shadow-foni-navy/20"><CurrentIcon className="h-4 w-4" /></span>
              <div className="min-w-0 leading-tight">
                <div className="truncate text-[13.5px] font-bold text-foni-navy">{current?.label ?? "Admin"}</div>
                <div className="hidden truncate text-[11px] text-slate-400 sm:block">{current?.group ?? "SISDAT"} · SISDAT FONI DKI Jakarta</div>
              </div>
            </div>

            <form action={canSearchAtlet ? "/admin/atlet" : "/admin/berita"} method="GET" className={canSearch ? "ml-2 hidden min-w-0 flex-1 justify-center md:flex" : "hidden"}>
              <label className="group flex h-9 w-full max-w-md items-center gap-2 rounded-full border border-slate-200 bg-slate-50/80 px-3.5 text-[13px] text-slate-500 transition-colors focus-within:border-foni-navy/40 focus-within:bg-white focus-within:shadow-sm hover:bg-white">
                <Search className="h-4 w-4 shrink-0 text-slate-400 group-focus-within:text-foni-navy" />
                <input name="q" type="search" placeholder={!canSearchAtlet ? "Cari berita…" : role === "klub" ? "Cari atlet klub Anda…" : "Cari atlet, klub, atau nomor FIDI…"} className="w-full bg-transparent text-slate-800 placeholder:text-slate-400 focus:outline-none" aria-label={canSearchAtlet ? "Cari atlet" : "Cari berita"} />
                <kbd className="hidden rounded-md border border-slate-200 bg-white px-1.5 text-[10px] font-semibold text-slate-400 lg:inline">Enter</kbd>
              </label>
            </form>

            <div className="ml-auto flex items-center gap-1.5">
              <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[12px] text-slate-500 xl:inline-flex" title="Waktu Indonesia Barat">
                <CalendarClock className="h-3.5 w-3.5 text-foni-orange" /> {today}
              </span>
              {reviewTotal > 0 && role !== "klub" ? (
                <Link href={pendingCount ? "/admin/persetujuan" : submissionCount ? "/admin/pengajuan" : "/admin/laporan"} className="hidden items-center gap-1.5 rounded-full bg-foni-orange px-3 py-1.5 text-[12.5px] font-bold text-foni-navy shadow-sm shadow-foni-orange/30 transition-transform hover:-translate-y-px sm:inline-flex">
                  <ClipboardCheck className="h-3.5 w-3.5" /> {reviewTotal} perlu ditinjau
                </Link>
              ) : null}
              <Link href="/admin/notifikasi" className="relative rounded-full p-2 text-slate-500 transition-colors hover:bg-foni-navy/[0.06] hover:text-foni-navy" aria-label={`Notifikasi${unreadCount ? `, ${unreadCount} belum dibaca` : ""}`}>
                <Bell className="h-[18px] w-[18px]" />
                {unreadCount ? <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-foni-orange px-1 text-center text-[10.5px] font-bold leading-[18px] text-foni-navy ring-2 ring-white">{unreadCount > 99 ? "99+" : unreadCount}</span> : null}
              </Link>
              <details className="relative">
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2.5 text-[12.5px] text-slate-700 transition-colors hover:border-foni-navy/30 hover:bg-foni-navy/[0.03] [&::-webkit-details-marker]:hidden">
                  {avatar ? (
                    <span className="flex h-7 w-14 items-center justify-center rounded-full bg-white px-1.5 ring-1 ring-slate-200"><Image src={avatar} alt="" width={216} height={80} unoptimized className="max-h-full w-auto max-w-full object-contain" /></span>
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[linear-gradient(135deg,#faae47,#f28c1c)] text-[11px] font-bold text-foni-navy">{initials}</span>
                  )}
                  <span className="hidden max-w-[140px] truncate font-medium sm:inline">{email.split("@")[0]}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </summary>
                <div className="absolute right-0 z-30 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-foni-navy/10">
                  <div className="border-b border-slate-100 px-3.5 py-3">
                    {avatar ? <Image src={avatar} alt={scope ? `Logo Pengcab ${scope}` : ""} width={216} height={80} unoptimized className="mb-2 h-10 w-auto object-contain" /> : null}
                    <div className="truncate text-[13px] font-semibold text-foni-navy">{email}</div>
                    <div className="truncate text-[11.5px] text-slate-500">{ROLE_LABELS[role]}{scope ? ` · ${scope}` : ""}</div>
                  </div>
                  <ul className="p-1.5 text-[13px] text-slate-700">
                    <li><Link href="/admin/sandi" className="flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-foni-navy/[0.05]"><KeyRound className="h-4 w-4 text-slate-400" /> Ubah kata sandi</Link></li>
                    <li><Link href="/admin/panduan" className="flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-foni-navy/[0.05]"><BookOpen className="h-4 w-4 text-slate-400" /> Panduan</Link></li>
                    <li><Link href="/" target="_blank" className="flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-foni-navy/[0.05]"><ExternalLink className="h-4 w-4 text-slate-400" /> Lihat situs</Link></li>
                    <li><form action={signOutAction}><button type="submit" className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4" /> Keluar</button></form></li>
                  </ul>
                </div>
              </details>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>

        <footer className="px-4 py-4 text-[12px] text-slate-400 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-4">
            <span>© {new Date().getFullYear()} FONI Pengprov DKI Jakarta</span>
            <span>
              Develope by{" "}
              <a href="https://jcdigital.co.id" target="_blank" rel="noopener noreferrer" className="font-semibold text-slate-500 hover:text-foni-navy">JCD</a>
            </span>
          </div>
        </footer>
      </div>
    </div>
    </ConfirmProvider>
  );
}
