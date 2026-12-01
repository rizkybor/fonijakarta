/** Galeri kegiatan FONI DKI Jakarta: label jenis kegiatan dan bentuk data foto (dipakai SISDAT dan situs). */
export const GALERI_KINDS = [
  { value: "kejuaraan", label: "Kejuaraan" },
  { value: "latihan", label: "Latihan" },
  { value: "workshop", label: "Workshop" },
  { value: "mini_event", label: "Mini event" },
  { value: "lainnya", label: "Lainnya" },
] as const;
export type GaleriKind = (typeof GALERI_KINDS)[number]["value"];
export const GALERI_KIND_VALUES = GALERI_KINDS.map((k) => k.value) as [GaleriKind, ...GaleriKind[]];
export const kindLabel = (k: string) => GALERI_KINDS.find((x) => x.value === k)?.label ?? "Lainnya";

export type GaleriPhoto = { url: string; caption?: string | null };

export function photosOf(raw: unknown): GaleriPhoto[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((p): p is GaleriPhoto => Boolean(p) && typeof p === "object" && typeof (p as GaleriPhoto).url === "string" && /^https?:\/\//.test((p as GaleriPhoto).url))
    .map((p) => ({ url: p.url, caption: p.caption ?? null }));
}

export type GaleriAlbum = {
  id: string; slug: string; title: string; kind: GaleriKind; is_prestasi: boolean; achievement: string | null;
  event_date: string | null; location: string | null; description: string | null; cover: string | null;
  photos: unknown; is_published: boolean; created_at: string; updated_at: string; created_by?: string | null; updated_by?: string | null;
};

export const coverOf = (a: Pick<GaleriAlbum, "cover" | "photos">) => a.cover || photosOf(a.photos)[0]?.url || null;

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "kegiatan";
