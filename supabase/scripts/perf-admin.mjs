// Uji performa halaman admin (hanya GET). Jalankan saat `next start -p 3005` aktif:
//   node --env-file=.env.local supabase/scripts/perf-admin.mjs
// Butuh ADMIN_EMAIL + ADMIN_PASSWORD yang valid di .env.local. BASE_URL opsional.
import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const ref = new URL(url).hostname.split(".")[0];
const sb = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await sb.auth.signInWithPassword({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
if (error) { console.error("login gagal:", error.message); process.exit(1); }
const raw = "base64-" + Buffer.from(JSON.stringify(data.session)).toString("base64url");
const chunks = raw.match(/.{1,3180}/g);
const cookie = chunks.length === 1 ? `sb-${ref}-auth-token=${raw}` : chunks.map((c, i) => `sb-${ref}-auth-token.${i}=${c}`).join("; ");
const base = process.env.BASE_URL || "http://localhost:3005";
const pages = ["/admin", "/admin/berita", "/admin/berita?q=foni&status=published", "/admin/events", "/admin/events?time=upcoming", "/admin/peta", "/admin/klub", "/admin/sdm", "/admin/persetujuan", "/admin/pengurus", "/admin/partner", "/admin/akun", "/admin/berita/new"];
const rows = [];
for (const p of pages) {
  const times = [];
  let status = 0, bytes = 0, idx = false;
  for (let i = 0; i < 3; i++) {
    const t0 = performance.now();
    const res = await fetch(base + p, { headers: { cookie }, redirect: "manual" });
    const body = await res.text();
    times.push(performance.now() - t0);
    status = res.status; bytes = body.length; idx = /No<\/th>/.test(body) || p.includes("/new") || p === "/admin";
  }
  times.sort((a, b) => a - b);
  rows.push({ page: p, status, median_ms: Math.round(times[1]), min_ms: Math.round(times[0]), kb: Math.round(bytes / 1024), has_index_col: idx });
}
console.table(rows);
// cek peran & kredit
const home = await (await fetch(base + "/admin", { headers: { cookie } })).text();
console.log("peran terbaca:", /Superadmin|Admin \(Pengurus/.test(home), "| kredit JCD:", home.includes("jcdigital.co.id"));
const pub = await (await fetch(base + "/")).text();
console.log("kredit JCD di situs publik:", pub.includes("jcdigital.co.id"));
await sb.auth.signOut();
