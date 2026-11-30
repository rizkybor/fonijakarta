import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import RegionSettingsForm from "@/components/admin/RegionSettingsForm";
import AuditTrail from "@/components/admin/AuditTrail";
import { ButtonLink } from "@/components/admin/ui";
import { fetchRegionSettings } from "@/lib/siteSettings";

export const metadata: Metadata = { title: "Wilayah di Situs" };

export default async function WilayahPage() {
  await requirePermission("beranda.manage");
  const supabase = await createServerSupabase();
  const [settings, { data: maps }, { data: clubs }, { data: sdm }, { data: row }] = await Promise.all([
    fetchRegionSettings(supabase),
    supabase.from("galeripeta").select("region"),
    supabase.from("klub").select("region"),
    supabase.from("sdm_tersertifikasi").select("region"),
    supabase.from("site_settings").select("created_at, created_by, updated_at, updated_by").eq("key", "regions").maybeSingle(),
  ]);
  const counts: Record<string, { maps: number; clubs: number; sdm: number }> = {};
  const bump = (r: string | null, k: "maps" | "clubs" | "sdm") => { if (!r) return; (counts[r] ??= { maps: 0, clubs: 0, sdm: 0 })[k] += 1; };
  for (const m of maps ?? []) bump(m.region, "maps");
  for (const k of clubs ?? []) bump(k.region, "clubs");
  for (const s of sdm ?? []) bump(s.region, "sdm");
  return (
    <>
      <PageHeader title="Wilayah di situs" description="Pilih wilayah yang ditampilkan di halaman publik Galeri peta dan Keanggotaan. Data wilayah yang disembunyikan tetap tersimpan." actions={<>
        <ButtonLink href="/maps" target="_blank" variant="secondary"><ExternalLink className="h-4 w-4" /> Galeri peta</ButtonLink>
        <ButtonLink href="/keanggotaan" target="_blank" variant="secondary"><ExternalLink className="h-4 w-4" /> Keanggotaan</ButtonLink>
      </>} />
      <RegionSettingsForm initial={settings} counts={counts} />
      {row ? <AuditTrail row={row} className="mt-5" /> : null}
    </>
  );
}
