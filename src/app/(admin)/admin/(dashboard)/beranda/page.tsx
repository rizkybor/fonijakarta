import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import HeroForm from "@/components/admin/HeroForm";
import AuditTrail from "@/components/admin/AuditTrail";
import { ButtonLink } from "@/components/admin/ui";
import { ExternalLink } from "lucide-react";
import { fetchHero } from "@/lib/siteSettings";

export const metadata: Metadata = { title: "Beranda" };

export default async function BerandaPage() {
  await requirePermission("beranda.manage");
  const supabase = await createServerSupabase();
  const [hero, { data: row }] = await Promise.all([fetchHero(supabase), supabase.from("site_settings").select("created_at, created_by, updated_at, updated_by").eq("key", "hero").maybeSingle()]);
  return (
    <>
      <PageHeader title="Tampilan beranda" description="Bagian utama beranda situs: satu video (YouTube atau unggahan) atau 1–5 gambar yang berganti otomatis." actions={<ButtonLink href="/" target="_blank" variant="secondary"><ExternalLink className="h-4 w-4" /> Lihat beranda</ButtonLink>} />
      <HeroForm initial={hero} />
      {row ? <AuditTrail row={row} className="mt-5" /> : null}
    </>
  );
}
