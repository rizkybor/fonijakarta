import Link from "next/link";
import type { Metadata } from "next";
import { Newspaper, CalendarDays, Map, Users, BadgeCheck, ArrowUpRight } from "lucide-react";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";

export const metadata: Metadata = { title: "Dashboard" };

const CARDS = [
  { table: "berita", label: "Berita", href: "/admin/berita", icon: Newspaper },
  { table: "events", label: "Events", href: "/admin/events", icon: CalendarDays },
  { table: "galeripeta", label: "Peta", href: "/admin/peta", icon: Map },
  { table: "klub", label: "Klub", href: "/admin/klub", icon: Users },
  { table: "sdm_tersertifikasi", label: "SDM", href: "/admin/sdm", icon: BadgeCheck },
] as const;

export default async function AdminDashboardPage() {
  await requireAdmin();
  const supabase = await createServerSupabase();

  const counts = await Promise.all(
    CARDS.map(async ({ table }) => {
      const { count } = await supabase
        .from(table)
        .select("id", { count: "exact", head: true });
      return count ?? 0;
    }),
  );

  return (
    <>
      <PageHeader title="Dashboard" description="Ringkasan konten situs FONI Pengprov DKI Jakarta." />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {CARDS.map(({ label, href, icon: Icon }, i) => (
          <Link
            key={href}
            href={href}
            className="group bg-white rounded-2xl border border-slate-200 p-5 hover:border-foni-navy/40 hover:shadow-md transition-all"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-foni-navy">
                <Icon className="w-5 h-5" />
              </span>
              <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-foni-navy" />
            </div>
            <div className="text-3xl font-black text-slate-900">{counts[i]}</div>
            <div className="text-sm font-semibold text-slate-500">{label}</div>
          </Link>
        ))}
      </div>
    </>
  );
}
