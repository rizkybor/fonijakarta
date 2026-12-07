/** Tipe & pengaturan Instagram yang aman dipakai di klien maupun server (tanpa token). */
export type InstagramProfile = {
  id: string; username: string; name: string | null; biography: string | null; picture: string | null;
  followers: number; following: number; posts: number;
};
export type InstagramPost = {
  id: string; caption: string | null; type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM"; image: string | null;
  permalink: string; timestamp: string; likes: number | null; comments: number | null;
};
export type InstagramFeed = { profile: InstagramProfile; posts: InstagramPost[] };

/** Pengaturan tampilan di site_settings key "instagram". */
export type InstagramSettings = { enabled: boolean; title: string; description: string; count: number; handle: string };
export const IG_COUNTS = [3, 6, 9, 12] as const;
export const DEFAULT_INSTAGRAM: InstagramSettings = {
  enabled: true,
  title: "Ikuti kami di Instagram",
  description: "Kabar terbaru kegiatan, latihan, dan prestasi orienteering Jakarta.",
  count: 6,
  handle: "foni_jakarta",
};
export function normalizeInstagram(v: unknown): InstagramSettings {
  const o = (v && typeof v === "object" ? v : {}) as Partial<InstagramSettings>;
  return {
    enabled: typeof o.enabled === "boolean" ? o.enabled : DEFAULT_INSTAGRAM.enabled,
    title: typeof o.title === "string" && o.title.trim() ? o.title.trim().slice(0, 80) : DEFAULT_INSTAGRAM.title,
    description: typeof o.description === "string" ? o.description.slice(0, 200) : DEFAULT_INSTAGRAM.description,
    count: (IG_COUNTS as readonly number[]).includes(Number(o.count)) ? Number(o.count) : DEFAULT_INSTAGRAM.count,
    handle: typeof o.handle === "string" && o.handle.trim() ? o.handle.trim().replace(/^@/, "").slice(0, 30) : DEFAULT_INSTAGRAM.handle,
  };
}

/** Angka ringkas Indonesia: 1.234 → "1,2 rb", 1.200.000 → "1,2 jt". */
export const compactId = (n: number) => new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(n);

/** Data contoh untuk pratinjau di admin sebelum akun terhubung. */
export const SAMPLE_FEED: InstagramFeed = {
  profile: { id: "contoh", username: "foni_jakarta", name: "FONI DKI Jakarta", biography: "Federasi Orienteering Nasional Indonesia · Pengprov DKI Jakarta. Satu Peta Seribu Sinergi 🧭", picture: null, followers: 1234, following: 210, posts: 186 },
  posts: Array.from({ length: 12 }, (_, i) => ({
    id: `contoh-${i}`, caption: "Contoh postingan", type: (i % 4 === 1 ? "VIDEO" : i % 4 === 2 ? "CAROUSEL_ALBUM" : "IMAGE") as InstagramPost["type"],
    image: null, permalink: "https://www.instagram.com/foni_jakarta/", timestamp: "", likes: 40 + i * 7, comments: 2 + (i % 5),
  })),
};
