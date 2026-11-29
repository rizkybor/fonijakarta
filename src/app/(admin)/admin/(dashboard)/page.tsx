import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Newspaper, CalendarDays, Map, Users, BadgeCheck, ClipboardCheck, ArrowRight } from "lucide-react";
import { requireAdmin, regionScope } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import { Notice } from "@/components/admin/ui";
import type { Role } from "@/lib/auth/roles";

export const metadata: Metadata = { title: "Dashboard" };

const CARDS = [
  { table: "berita", label: "Berita", href: "/admin/berita", icon: Newspaper, roles: ["superadmin", "admin"], regionCol: null },
  { table: "events", label: "Events", href: "/admin/events", icon: CalendarDays, roles: ["superadmin", "admin"], regionCol: null },
  { table: "galeripeta", label: "Peta", href: "/admin/peta", icon: Map, roles: ["superadmin", "admin", "cabang"], regionCol: "region" },
  { table: "klub", label: "Klub", href: "/admin/klub", icon: Users, roles: ["superadmin", "admin", "cabang"], regionCol: "region" },
  { table: "sdm_tersertifikasi", label: "SDM tersertifikasi", href: "/admin/sdm", icon: BadgeCheck, roles: ["superadmin", "admin", "cabang"], regionCol: "region" },
  { table: "change_requests", label: "Pengajuan menunggu", href: "/admin/persetujuan", icon: ClipboardCheck, roles: ["superadmin", "admin", "cabang"], regionCol: null, pending: true },
] as const;

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ forbidden?: string }>;
}) {
  const session = await requireAdmin();
  if (session.role === "klub") redirect("/admin/klub-saya");
  const { forbidden } = await searchParams;
  const scope = regionScope(session);
  const supabase = await createServerSupabase();

  const cards = CARDS.filter((c) => (c.roles as readonly Role[]).includes(session.role));
  const counts = await Promise.all(
    cards.map(async (c) => {
      let q = supabase.from(c.table).select("id", { count: "exact", head: true });
      if ("pending" in c && c.pending) q = q.eq("status", "pending");
      if (scope && c.regionCol) q = q.eq(c.regionCol, scope);
      const { count } = await q;
      return count ?? 0;
    }),
  );

  return (
    <>
      <PageHeader title="Dashboard" description={scope ? `Ringkasan konten wilayah ${scope}.` : "Ringkasan konten situs FONI Pengprov DKI Jakarta."} />
      {forbidden ? <div className="mb-4"><Notice tone="warning">Halaman itu tidak tersedia untuk peran akun Anda.</Notice></div> : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c, i) => (
          <Link key={c.href} href={c.href} className="group flex items-center gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-slate-300">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-foni-navy/[0.06] text-foni-navy"><c.icon className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-slate-500">{c.label}</span>
              <span className="block text-[22px] font-semibold tabular-nums leading-tight text-slate-900">{counts[i]}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-slate-300 transition-colors group-hover:text-slate-500" />
          </Link>
        ))}
      </div>
    </>
  );
}
