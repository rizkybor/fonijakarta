import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import HeroForm from "@/components/admin/HeroForm";
import AuditTrail from "@/components/admin/AuditTrail";
import { ButtonLink } from "@/components/admin/ui";
import { ExternalLink } from "lucide-react";
import { fetchHero, fetchInstagramSettings } from "@/lib/siteSettings";
import { daysUntil, fetchInstagramFeed, getInstagramToken } from "@/lib/instagram";
import { SAMPLE_FEED } from "@/lib/instagramTypes";
import InstagramSettingsForm, { type IgStatus } from "@/components/admin/InstagramSettingsForm";
import InstagramSection from "@/components/home/InstagramSection";

export const metadata: Metadata = { title: "Beranda" };

export default async function BerandaPage() {
  await requirePermission("beranda.manage");
  const supabase = await createServerSupabase();
  const [hero, { data: row }, igSettings, token] = await Promise.all([
    fetchHero(supabase), supabase.from("site_settings").select("created_at, created_by, updated_at, updated_by").eq("key", "hero").maybeSingle(),
    fetchInstagramSettings(supabase), getInstagramToken(),
  ]);
  const feed = token ? await fetchInstagramFeed(igSettings.count) : null;
  // Status koneksi untuk klien, TANPA access token.
  const igStatus: IgStatus = token ? { connected: true, username: token.username, expiresAt: token.expires_at, refreshedAt: token.refreshed_at, lastError: token.last_error, feedOk: Boolean(feed), daysLeft: daysUntil(token.expires_at) } : null;
  return (
    <>
      <PageHeader title="Tampilan beranda" description="Bagian utama beranda situs: satu video (YouTube atau unggahan) atau 1–5 gambar yang berganti otomatis." actions={<ButtonLink href="/" target="_blank" variant="secondary"><ExternalLink className="h-4 w-4" /> Lihat beranda</ButtonLink>} />
      <HeroForm initial={hero} />
      {row ? <AuditTrail row={row} className="mt-5" /> : null}

      <h2 id="instagram" className="mt-10 mb-1 text-[15px] font-semibold text-slate-900">Instagram di beranda</h2>
      <p className="mb-4 text-[13px] text-slate-500">Menampilkan jumlah pengikut, bio, dan postingan terbaru akun Instagram FONI DKI Jakarta. Data diperbarui otomatis tiap jam.</p>
      <InstagramSettingsForm initial={igSettings} status={igStatus} />
      <div className="mt-5 rounded-lg border border-dashed border-slate-300 bg-slate-50/60 p-4 md:p-6">
        <p className="mb-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">Pratinjau{feed ? "" : " · data contoh"}{igSettings.enabled ? "" : " · bagian ini sedang disembunyikan"}</p>
        <InstagramSection feed={feed ?? SAMPLE_FEED} settings={igSettings} preview />
      </div>
    </>
  );
}
