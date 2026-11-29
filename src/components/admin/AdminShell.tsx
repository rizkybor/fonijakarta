"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Newspaper, CalendarDays, Map, Users, BadgeCheck, Network, Handshake,
  ClipboardCheck, Shield, KeyRound, ExternalLink, LogOut, Menu, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";

type Item = { href: string; label: string; icon: typeof LayoutDashboard; roles: Role[]; exact?: boolean; group: string };

const NAV: Item[] = [
  { group: "Umum", href: "/admin", label: "Dashboard", icon: LayoutDashboard, roles: ["superadmin", "admin", "cabang"], exact: true },
  { group: "Umum", href: "/admin/klub-saya", label: "Klub saya", icon: Shield, roles: ["klub"] },
  { group: "Konten", href: "/admin/berita", label: "Berita", icon: Newspaper, roles: ["superadmin", "admin"] },
  { group: "Konten", href: "/admin/events", label: "Events", icon: CalendarDays, roles: ["superadmin", "admin"] },
  { group: "Konten", href: "/admin/peta", label: "Galeri peta", icon: Map, roles: ["superadmin", "admin", "cabang"] },
  { group: "Keanggotaan", href: "/admin/klub", label: "Klub & atlet", icon: Users, roles: ["superadmin", "admin", "cabang"] },
  { group: "Keanggotaan", href: "/admin/sdm", label: "SDM tersertifikasi", icon: BadgeCheck, roles: ["superadmin", "admin", "cabang"] },
  { group: "Keanggotaan", href: "/admin/persetujuan", label: "Persetujuan", icon: ClipboardCheck, roles: ["superadmin", "admin", "cabang"] },
  { group: "Organisasi", href: "/admin/pengurus", label: "Pengurus", icon: Network, roles: ["superadmin"] },
  { group: "Organisasi", href: "/admin/partner", label: "Mitra & sponsor", icon: Handshake, roles: ["superadmin"] },
  { group: "Organisasi", href: "/admin/akun", label: "Akun", icon: KeyRound, roles: ["superadmin"] },
];

export default function AdminShell({
  email,
  role,
  scope,
  pendingCount,
  signOutAction,
  children,
}: {
  email: string;
  role: Role;
  scope?: string | null;
  pendingCount?: number;
  signOutAction: () => Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const items = NAV.filter((i) => i.roles.includes(role));
  const groups = Array.from(new Set(items.map((i) => i.group)));
  const current = items.find((i) => (i.exact ? pathname === i.href : pathname.startsWith(i.href)));

  const nav = (
    <nav className="flex-1 overflow-y-auto px-3 py-3">
      {groups.map((g) => (
        <div key={g} className="mb-4">
          <div className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-wide text-white/35">{g}</div>
          <ul className="space-y-0.5">
            {items.filter((i) => i.group === g).map(({ href, label, icon: Icon, exact }) => {
              const active = exact ? pathname === href : pathname.startsWith(href);
              const badge = href === "/admin/persetujuan" ? pendingCount ?? 0 : 0;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex h-9 items-center gap-2.5 rounded-md px-2 text-[13.5px] transition-colors",
                      active ? "bg-white/10 font-medium text-white" : "text-white/70 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 opacity-80" />
                    <span className="flex-1 truncate">{label}</span>
                    {badge ? <span className="rounded bg-foni-orange px-1.5 text-[11px] font-semibold text-foni-navy">{badge}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const sidebar = (
    <div className="flex h-full flex-col bg-foni-navy text-white">
      <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-4">
        <Image src="/logo/logofonidki.png" alt="" width={28} height={28} />
        <div className="leading-tight">
          <div className="text-[13.5px] font-semibold">FONI DKI Jakarta</div>
          <div className="text-[11px] text-white/50">Panel admin</div>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="ml-auto rounded-md p-1.5 text-white/70 hover:bg-white/10 lg:hidden" aria-label="Tutup menu">
          <X className="h-4 w-4" />
        </button>
      </div>
      {nav}
      <div className="border-t border-white/10 p-3">
        <div className="px-2 pb-2">
          <div className="truncate text-[13px] text-white/90" title={email}>{email}</div>
          <div className="truncate text-[11.5px] text-white/45">{ROLE_LABELS[role]}{scope ? ` · ${scope}` : ""}</div>
        </div>
        <div className="flex items-center gap-1">
          <Link href="/" target="_blank" className="flex h-8 flex-1 items-center gap-2 rounded-md px-2 text-[13px] text-white/70 hover:bg-white/5 hover:text-white">
            <ExternalLink className="h-3.5 w-3.5" /> Lihat situs
          </Link>
          <form action={signOutAction}>
            <button type="submit" className="flex h-8 items-center gap-2 rounded-md px-2 text-[13px] text-white/70 hover:bg-white/5 hover:text-white" title="Keluar">
              <LogOut className="h-3.5 w-3.5" /> Keluar
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">{sidebar}</aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-xl">{sidebar}</aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button type="button" onClick={() => setOpen(true)} className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Buka menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 text-[13.5px] text-slate-500">
            <span className="hidden sm:inline">Admin</span>
            {current ? <><span className="mx-1.5 hidden text-slate-300 sm:inline">/</span><span className="font-medium text-slate-900">{current.label}</span></> : null}
          </div>
          {pendingCount ? (
            <Link href="/admin/persetujuan" className="ml-auto hidden items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[12.5px] font-medium text-amber-800 hover:bg-amber-100 sm:inline-flex">
              <ClipboardCheck className="h-3.5 w-3.5" /> {pendingCount} pengajuan menunggu
            </Link>
          ) : null}
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>

        <footer className="border-t border-slate-200 px-4 py-3 text-[12px] text-slate-400 sm:px-6 lg:px-8">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2">
            <span>© {new Date().getFullYear()} FONI Pengprov DKI Jakarta</span>
            <span>
              Dikembangkan oleh{" "}
              <a href="https://jcdigital.co.id" target="_blank" rel="noopener noreferrer" className="font-medium text-slate-500 hover:text-foni-navy">JC Digital</a>
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
