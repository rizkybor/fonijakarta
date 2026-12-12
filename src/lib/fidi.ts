import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Syarat kelengkapan data sebelum FiDi (kartu FIDI atlet) boleh dibuka/diunduh.
 * Data atlet: nama, jenis kelamin, kelas, bergabung sejak.
 * Data diri: tanggal lahir, tempat lahir, telepon/WhatsApp, email, alamat.
 */
export const FIDI_REQUIRED = [
  ["name", "Nama atlet"],
  ["gender", "Jenis kelamin"],
  ["class", "Kelas"],
  ["joined_at", "Bergabung sejak"],
  ["birth_date", "Tanggal lahir"],
  ["birth_place", "Tempat lahir"],
  ["phone", "Telepon / WhatsApp"],
  ["email", "Email"],
  ["address", "Alamat"],
] as const;

export type FidiFields = Partial<Record<(typeof FIDI_REQUIRED)[number][0], string | null | undefined>>;

/** Label kolom yang masih kosong; array kosong = FiDi boleh dibuka. */
export function fidiMissing(a: FidiFields): string[] {
  return FIDI_REQUIRED.filter(([k]) => !String(a[k] ?? "").trim()).map(([, label]) => label);
}

/** Teks singkat untuk tooltip tombol FiDi yang dikunci. */
export const fidiLockedHint = (missing: string[]) => `FiDi terkunci. Lengkapi dulu: ${missing.join(", ")}.`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Halaman HTML sederhana (dibuka di tab baru) saat FiDi diblokir karena data belum lengkap. */
export function fidiBlockedResponse(opts: { title: string; rows: { name: string; missing: string[]; href?: string }[]; continueHref?: string; continueLabel?: string }) {
  const rows = opts.rows.map((r) => `<li><b>${r.href ? `<a href="${esc(r.href)}" target="_blank">${esc(r.name)}</a>` : esc(r.name)}</b><span>Belum diisi: ${esc(r.missing.join(", "))}</span></li>`).join("");
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>FiDi belum bisa diunduh</title>
<style>body{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#f5f5f7;color:#1d1d1f;margin:0;padding:32px 16px}
main{max-width:640px;margin:0 auto;background:#fff;border:1px solid #e5e5ea;border-top:4px solid #080859;border-radius:12px;padding:24px}
h1{font-size:19px;color:#080859;margin:0 0 6px}p{margin:0 0 14px;color:#555;font-size:14px;line-height:1.5}
ul{list-style:none;padding:0;margin:0 0 16px;border-top:1px solid #eee}li{padding:10px 0;border-bottom:1px solid #eee;font-size:14px}
li span{display:block;color:#b42318;font-size:13px;margin-top:2px}a{color:#080859}
.btn{display:inline-block;background:#080859;color:#fff;text-decoration:none;padding:9px 14px;border-radius:8px;font-size:14px;font-weight:600}</style></head>
<body><main><h1>${esc(opts.title)}</h1>
<p>FiDi hanya bisa dibuka setelah data atlet lengkap: nama, jenis kelamin, kelas, bergabung sejak, serta data diri (tanggal lahir, tempat lahir, telepon/WhatsApp, email, alamat).</p>
<ul>${rows}</ul>
${opts.continueHref ? `<a class="btn" href="${esc(opts.continueHref)}">${esc(opts.continueLabel ?? "Lanjutkan")}</a>` : ""}
</main></body></html>`;
  return new Response(html, { status: 422, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

/** Kolom yang belum diisi per atlet (data atlet + data diri dari athlete_profiles, tunduk RLS). */
export async function fetchFidiMissing(supabase: SupabaseClient, athletes: { id: string; name?: string | null; gender?: string | null; class?: string | null }[]): Promise<Map<string, string[]>> {
  const ids = athletes.map((a) => a.id);
  const { data } = ids.length
    ? await supabase.from("athlete_profiles").select("athlete_id, birth_date, birth_place, phone, email, address, joined_at").in("athlete_id", ids)
    : { data: [] };
  const prof = new Map(((data ?? []) as (FidiFields & { athlete_id: string })[]).map((p) => [p.athlete_id, p]));
  return new Map(athletes.map((a) => [a.id, fidiMissing({ ...prof.get(a.id), name: a.name, gender: a.gender, class: a.class })]));
}
