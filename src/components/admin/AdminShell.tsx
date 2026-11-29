"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Newspaper, CalendarDays, Map, Users, BadgeCheck, Network, Handshake,
  ClipboardCheck, Shield, KeyRound, ShieldCheck, UserRound, Trophy, FileText, Bell, BookOpen, Flag, FileBarChart2, Archive, Megaphone, History, HardDrive, ExternalLink, LogOut, Menu, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import RouteProgress from "@/components/admin/RouteProgress";
import { ConfirmProvider } from "@/components/admin/ConfirmDialog";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import type { PermissionKey } from "@/lib/auth/permissions";

/** Tampil bila peran termasuk `roles` ATAU akun punya salah satu hak di `perms`. */
type Item = { href: string; label: string; icon: typeof LayoutDashboard; roles?: Role[]; perms?: PermissionKey[]; exact?: boolean; group: string };

const NAV: Item[] = [
  { group: "Umum", href: "/admin", label: "Dashboard", icon: LayoutDashboard, roles: ["superadmin", "admin", "cabang"], exact: true },
  { group: "Umum", href: "/admin/klub-saya", label: "Klub saya", icon: Shield, roles: ["klub"] },
  { group: "Umum", href: "/admin/notifikasi", label: "Notifikasi", icon: Bell, roles: ["superadmin", "admin", "cabang", "klub"] },
  { group: "Umum", href: "/admin/panduan", label: "Panduan", icon: BookOpen, roles: ["superadmin", "admin", "cabang", "klub"] },
  { group: "Konten", href: "/admin/berita", label: "Berita", icon: Newspaper, perms: ["berita.manage"] },
  { group: "Konten", href: "/admin/events", label: "Events", icon: CalendarDays, perms: ["events.manage"] },
  { group: "Konten", href: "/admin/peta", label: "Galeri peta", icon: Map, perms: ["peta.manage"] },
  { group: "Keanggotaan", href: "/admin/klub", label: "Klub & atlet", icon: Users, perms: ["klub.manage"] },
  { group: "Keanggotaan", href: "/admin/atlet", label: "Rekap atlet", icon: UserRound, perms: ["atlet.view"] },
  { group: "Keanggotaan", href: "/admin/sdm", label: "SDM tersertifikasi", icon: BadgeCheck, perms: ["sdm.manage"] },
  { group: "Keanggotaan", href: "/admin/persetujuan", label: "Persetujuan atlet", icon: ClipboardCheck, perms: ["persetujuan.review"] },
  { group: "Keanggotaan", href: "/admin/pengajuan", label: "Pengajuan", icon: FileText, roles: ["superadmin", "admin", "cabang", "klub"] },
  { group: "Keanggotaan", href: "/admin/laporan", label: "Laporan", icon: FileBarChart2, roles: ["superadmin", "admin", "cabang", "klub"] },
  { group: "Keanggotaan", href: "/admin/delegasi", label: "Delegasi", icon: Flag, perms: ["delegasi.view", "delegasi.manage"] },
  { group: "Keanggotaan", href: "/admin/sistem-poin", label: "Sistem poin", icon: Trophy, perms: ["sistem_poin.manage"] },
  { group: "Organisasi", href: "/admin/arsip", label: "Arsip", icon: Archive, perms: ["arsip.manage"] },
  { group: "Organisasi", href: "/admin/pengurus", label: "Pengurus", icon: Network, perms: ["pengurus.manage"] },
  { group: "Organisasi", href: "/admin/partner", label: "Mitra & sponsor", icon: Handshake, perms: ["partner.manage"] },
  { group: "Organisasi", href: "/admin/pengumuman", label: "Pengumuman", icon: Megaphone, perms: ["pengumuman.manage"] },
  { group: "Organisasi", href: "/admin/akun", label: "Akun", icon: KeyRound, roles: ["superadmin"] },
  { group: "Organisasi", href: "/admin/peran", label: "Peran & hak", icon: ShieldCheck, roles: ["superadmin"] },
  { group: "Sistem", href: "/admin/aktivitas", label: "Riwayat aktivitas", icon: History, perms: ["aktivitas.view"] },
  { group: "Sistem", href: "/admin/penyimpanan", label: "Penyimpanan", icon: HardDrive, perms: ["penyimpanan.view"] },
];

export default function AdminShell({
  email,
  role,
  permissions = [],
  scope,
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
  pendingCount?: number;
  submissionCount?: number;
  unreadCount?: number;
  reportCount?: number;
  signOutAction: () => Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const items = NAV.filter((i) => (i.roles?.includes(role) ?? false) || role === "superadmin" && Boolean(i.perms) || (i.perms?.some((p) => permissions.includes(p)) ?? false));
  const groups = Array.from(new Set(items.map((i) => i.group)));
  const current = items.find((i) => (i.exact ? pathname === i.href : pathname.startsWith(i.href)));

  const sidebar = (
    <div className="flex h-full flex-col bg-foni-navy text-white">
      <div className="flex h-14 items-center gap-2.5 px-4">
        <Image src="/logo/logofonidkiwhite.png" alt="" width={30} height={30} />
        <div className="leading-tight">
          <div className="font-display text-[13px] uppercase tracking-wide text-white">FONI DKI</div>
          <div className="text-[11px] text-white/50">Panel admin</div>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="ml-auto rounded-md p-1.5 text-white/70 hover:bg-white/10 lg:hidden" aria-label="Tutup menu">
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 pb-3 pt-1">
        {groups.map((g) => (
          <div key={g} className="mb-2.5">
            <div className="px-2.5 pb-1 pt-1 text-[10px] font-bold uppercase tracking-widest text-white/35">{g}</div>
            <ul className="space-y-px">
              {items.filter((i) => i.group === g).map(({ href, label, icon: Icon, exact }) => {
                const active = exact ? pathname === href : pathname.startsWith(href);
                const badge = href === "/admin/persetujuan" ? pendingCount ?? 0 : href === "/admin/pengajuan" ? submissionCount : href === "/admin/notifikasi" ? unreadCount : href === "/admin/laporan" ? reportCount : 0;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors",
                        active ? "bg-white/10 font-semibold text-white before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:rounded-full before:bg-foni-orange" : "text-white/70 hover:bg-white/[0.06] hover:text-white active:bg-white/10",
                      )}
                    >
                      <Icon className={cn("h-4 w-4 shrink-0", active ? "text-foni-orange" : "text-white/45")} />
                      <span className="flex-1 truncate">{label}</span>
                      {badge ? <span className="rounded-full bg-foni-orange px-1.5 text-[10.5px] font-bold text-foni-navy">{badge}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-2.5">
        <div className="px-2.5 pb-2">
          <div className="truncate text-[12.5px] font-medium text-white/90" title={email}>{email}</div>
          <div className="truncate text-[11px] text-white/45">{ROLE_LABELS[role]}{scope ? ` · ${scope}` : ""}</div>
        </div>
        <div className="flex items-center gap-1">
          <Link href="/" target="_blank" className="flex h-8 flex-1 items-center gap-2 rounded-md px-2.5 text-[12.5px] text-white/70 hover:bg-white/[0.06] hover:text-white">
            <ExternalLink className="h-3.5 w-3.5 text-white/45" /> Lihat situs
          </Link>
          <form action={signOutAction}>
            <button type="submit" className="flex h-8 items-center gap-2 rounded-md px-2.5 text-[12.5px] text-white/70 hover:bg-white/[0.06] hover:text-white" title="Keluar">
              <LogOut className="h-3.5 w-3.5 text-white/45" /> Keluar
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <ConfirmProvider>
    <div className="flex min-h-screen bg-white">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">{sidebar}</aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-xl">{sidebar}</aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <RouteProgress />
          <button type="button" onClick={() => setOpen(true)} className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Buka menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 items-center gap-2 text-[13px] text-slate-400">
            <span className="hidden h-1.5 w-1.5 rounded-full bg-foni-orange sm:inline-block" aria-hidden="true" />
            <span className="hidden sm:inline">Admin</span>
            {current ? <><span className="hidden text-slate-300 sm:inline">/</span><span className="font-semibold text-foni-navy">{current.label}</span></> : null}
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {(pendingCount ?? 0) + submissionCount > 0 && role !== "klub" ? (
              <Link href={submissionCount && !pendingCount ? "/admin/pengajuan" : "/admin/persetujuan"} className="hidden items-center gap-1.5 rounded-full bg-foni-orange/15 px-3 py-1 text-[12.5px] font-semibold text-foni-navy hover:bg-foni-orange/25 sm:inline-flex">
                <ClipboardCheck className="h-3.5 w-3.5" /> {(pendingCount ?? 0) + submissionCount} perlu ditinjau
              </Link>
            ) : null}
            <Link href="/admin/notifikasi" className="relative rounded-full p-2 text-slate-500 hover:bg-foni-navy/[0.06] hover:text-foni-navy" aria-label={`Notifikasi${unreadCount ? `, ${unreadCount} belum dibaca` : ""}`}>
              <Bell className="h-[18px] w-[18px]" />
              {unreadCount ? <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-foni-orange px-1 text-center text-[10.5px] font-bold leading-[18px] text-foni-navy">{unreadCount > 99 ? "99+" : unreadCount}</span> : null}
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>

        <footer className="px-4 py-4 text-[12px] text-slate-400 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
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
