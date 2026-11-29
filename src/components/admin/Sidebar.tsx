"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Newspaper, CalendarDays, Map, Users, BadgeCheck, Network, Handshake,
  ClipboardCheck, Shield, KeyRound, ExternalLink, LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";

type Item = { href: string; label: string; icon: typeof LayoutDashboard; roles: Role[]; exact?: boolean };

const NAV: Item[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, roles: ["superadmin", "admin", "cabang"], exact: true },
  { href: "/admin/klub-saya", label: "Klub Saya", icon: Shield, roles: ["klub"] },
  { href: "/admin/berita", label: "Berita", icon: Newspaper, roles: ["superadmin", "admin"] },
  { href: "/admin/events", label: "Events", icon: CalendarDays, roles: ["superadmin", "admin"] },
  { href: "/admin/peta", label: "Galeri Peta", icon: Map, roles: ["superadmin", "admin", "cabang"] },
  { href: "/admin/klub", label: "Klub & Atlet", icon: Users, roles: ["superadmin", "admin", "cabang"] },
  { href: "/admin/sdm", label: "SDM Tersertifikasi", icon: BadgeCheck, roles: ["superadmin", "admin", "cabang"] },
  { href: "/admin/persetujuan", label: "Persetujuan", icon: ClipboardCheck, roles: ["superadmin", "admin", "cabang"] },
  { href: "/admin/pengurus", label: "Pengurus", icon: Network, roles: ["superadmin"] },
  { href: "/admin/partner", label: "Mitra & Sponsor", icon: Handshake, roles: ["superadmin"] },
  { href: "/admin/akun", label: "Akun", icon: KeyRound, roles: ["superadmin"] },
];

export default function Sidebar({
  email,
  role,
  scope,
  pendingCount,
  signOutAction,
}: {
  email: string;
  role: Role;
  scope?: string | null;
  pendingCount?: number;
  signOutAction: () => Promise<void>;
}) {
  const pathname = usePathname();

  return (
    <aside className="w-full md:w-64 md:min-h-screen bg-foni-navy text-white flex flex-col">
      <div className="flex items-center gap-3 px-6 py-5 border-b border-white/10">
        <Image src="/logo/logofonidki.png" alt="" width={36} height={36} />
        <div>
          <div className="font-black tracking-tight leading-tight">FONI DKI</div>
          <div className="text-[11px] uppercase tracking-widest text-white/60">Admin</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV.filter((i) => i.roles.includes(role)).map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          const badge = href === "/admin/persetujuan" && pendingCount ? pendingCount : 0;
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors",
                active ? "bg-white text-foni-navy" : "text-white/80 hover:bg-white/10 hover:text-white",
              )}
            >
              <Icon className="w-4 h-4" />
              <span className="flex-1">{label}</span>
              {badge ? <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-foni-orange text-foni-navy">{badge}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="px-3 py-4 border-t border-white/10 space-y-1">
        <Link href="/" target="_blank" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white">
          <ExternalLink className="w-4 h-4" /> Lihat situs
        </Link>
        <div className="px-3 pt-2 pb-1">
          <div className="text-xs text-white/50 truncate" title={email}>{email}</div>
          <div className="text-[11px] text-white/40">{ROLE_LABELS[role]}{scope ? ` · ${scope}` : ""}</div>
        </div>
        <form action={signOutAction}>
          <button type="submit" className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white">
            <LogOut className="w-4 h-4" /> Keluar
          </button>
        </form>
      </div>
    </aside>
  );
}
