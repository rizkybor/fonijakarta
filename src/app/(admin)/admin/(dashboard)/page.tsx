import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Newspaper, CalendarDays, Map, Users, BadgeCheck, ClipboardCheck, ArrowUpRight } from "lucide-react";
import { requireAdmin, regionScope } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import type { Role } from "@/lib/auth/roles";

export const metadata: Metadata = { title: "Dashboard" };

const CARDS = [
  { table: "berita", label: "Berita", href: "/admin/berita", icon: Newspaper, roles: ["superadmin", "admin"], regionCol: null },
  { table: "events", label: "Events", href: "/admin/events", icon: CalendarDays, roles: ["superadmin", "admin"], regionCol: null },
  { table: "galeripeta", label: "Peta", href: "/admin/peta", icon: Map, roles: ["superadmin", "admin", "cabang"], regionCol: "region" },
  { table: "klub", label: "Klub", href: "/admin/klub", icon: Users, roles: ["superadmin", "admin", "cabang"], regionCol: "region" },
  { table: "sdm_tersertifikasi", label: "SDM", href: "/admin/sdm", icon: BadgeCheck, roles: ["superadmin", "admin", "cabang"], regionCol: "region" },
  { table: "change_requests", label: "Menunggu persetujuan", href: "/admin/persetujuan", icon: ClipboardCheck, roles: ["superadmin", "admin", "cabang"], regionCol: null, pending: true },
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
      {forbidden ? (
        <p className="mb-4 text-sm font-medium text-amber-700 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
          Halaman itu tidak tersedia untuk peran akun Anda.
        </p>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map((c, i) => (
          <Link key={c.href} href={c.href} className="group bg-white rounded-2xl border border-slate-200 p-5 hover:border-foni-navy/40 hover:shadow-md transition-all">
            <div className="flex items-center justify-between mb-4">
              <span className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-foni-navy"><c.icon className="w-5 h-5" /></span>
              <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-foni-navy" />
            </div>
            <div className="text-3xl font-black text-slate-900">{counts[i]}</div>
            <div className="text-sm font-semibold text-slate-500">{c.label}</div>
          </Link>
        ))}
      </div>
    </>
  );
}
