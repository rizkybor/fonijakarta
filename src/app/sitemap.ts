import type { MetadataRoute } from "next";
import { supabase } from "@/lib/supabase";
import { SITE_URL } from "@/lib/site";
import { fetchMenuSettings, menuKeyOf } from "@/lib/siteMenu";


export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const menu = await fetchMenuSettings();
  const isOn = (path: string) => { const k = menuKeyOf(path); return !k || menu[k]; };
  const allStatic: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/berita`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/events`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/maps`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/galeri`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/keanggotaan`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/profil`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/contact`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE_URL}/privacy-policy`, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/terms-of-service`, changeFrequency: "yearly", priority: 0.2 },
  ];
  const staticRoutes = allStatic.filter((r) => isOn(r.url.replace(SITE_URL, "") || "/"));

  try {
    const { data, error } = await supabase
      .from("berita")
      .select("slug, published_at, created_at")
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(500);

    if (error) return staticRoutes;

    const beritaRoutes: MetadataRoute.Sitemap = (menu.berita ? data || [] : []).map((row) => ({
      url: `${SITE_URL}/berita/${row.slug}`,
      lastModified: row.published_at || row.created_at || undefined,
      changeFrequency: "weekly",
      priority: 0.7,
    }));

    const { data: albums } = await supabase.from("galeri_kegiatan").select("slug, updated_at").eq("is_published", true).limit(500);
    const galeriRoutes: MetadataRoute.Sitemap = (menu.galeri ? albums || [] : []).map((a) => ({ url: `${SITE_URL}/galeri/${a.slug}`, lastModified: a.updated_at || undefined, changeFrequency: "monthly", priority: 0.6 }));

    return [...staticRoutes, ...beritaRoutes, ...galeriRoutes];
  } catch {
    return staticRoutes;
  }
}

