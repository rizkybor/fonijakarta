import { z } from "zod";

export const HERO_KINDS = { youtube: "Video YouTube", video: "Video unggahan (MP4/WebM)", images: "Gambar (1–5, slide otomatis)" } as const;
export type HeroKind = keyof typeof HERO_KINDS;

export type HeroSettings = { kind: HeroKind; youtube_id: string | null; video_url: string | null; images: string[] };
export const DEFAULT_HERO: HeroSettings = { kind: "youtube", youtube_id: "Q1NdZ25IMpg", video_url: null, images: [] };

/** Ambil ID video dari URL YouTube (watch, youtu.be, shorts, embed) atau ID langsung. */
export function parseYoutubeId(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname === "youtu.be") return u.pathname.slice(1, 12) || null;
    if (/(^|\.)youtube\.com$/.test(u.hostname)) {
      const v = u.searchParams.get("v"); if (v) return v.slice(0, 11);
      const m = u.pathname.match(/\/(embed|shorts|live)\/([A-Za-z0-9_-]{11})/); if (m) return m[2];
    }
  } catch { /* bukan URL */ }
  return null;
}

const url = z.string().trim().url("URL tidak valid.");
export const heroSchema = z.object({
  kind: z.enum(["youtube", "video", "images"], { message: "Pilih jenis tampilan." }),
  youtube: z.string().trim().optional(),
  video_url: z.preprocess((v) => (v === "" ? undefined : v), url.optional()),
  images: z.preprocess((v) => (typeof v === "string" ? v.split("\n").map((x) => x.trim()).filter(Boolean) : v), z.array(url).max(5, "Maksimal 5 gambar.")),
}).superRefine((d, ctx) => {
  if (d.kind === "youtube" && !parseYoutubeId(d.youtube ?? "")) ctx.addIssue({ code: "custom", path: ["youtube"], message: "Tautan YouTube tidak dikenali." });
  if (d.kind === "video" && !d.video_url) ctx.addIssue({ code: "custom", path: ["video_url"], message: "Unggah satu video." });
  if (d.kind === "images" && d.images.length === 0) ctx.addIssue({ code: "custom", path: ["images"], message: "Unggah minimal 1 gambar." });
});
export type HeroInput = z.infer<typeof heroSchema>;

/** Bentuk nilai jsonb yang disimpan dari input form. */
export function toHeroSettings(d: HeroInput): HeroSettings {
  return { kind: d.kind, youtube_id: d.kind === "youtube" ? parseYoutubeId(d.youtube ?? "") : null, video_url: d.kind === "video" ? d.video_url ?? null : null, images: d.kind === "images" ? d.images : [] };
}
