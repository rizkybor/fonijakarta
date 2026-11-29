// Uji seluruh menu admin per peran & wilayah terhadap server `next start` lokal + Supabase produksi.
// Membuat akun percobaan (dihapus di akhir). Jalankan:
//   BASE_URL=http://localhost:3005 node --env-file=.env.local supabase/scripts/test-roles.mjs
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BASE = process.env.BASE_URL || "http://localhost:3005";
const ref = new URL(url).hostname.split(".")[0];
const admin = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${svc}` } } });
const mk = () => createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });

const results = [];
const ok = (peran, uji, pass, info = "") => { results.push({ peran, uji, hasil: pass ? "LOLOS" : "GAGAL", info: String(info).slice(0, 60) }); if (!pass) process.exitCode = 1; };
const cookieFor = (session) => { const raw = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url"); const ch = raw.match(/.{1,3180}/g); return ch.length === 1 ? `sb-${ref}-auth-token=${raw}` : ch.map((c, i) => `sb-${ref}-auth-token.${i}=${c}`).join("; "); };
const get = async (cookie, path) => { const r = await fetch(BASE + path, { headers: { cookie }, redirect: "manual" }); return { status: r.status, location: r.headers.get("location") ?? "", html: r.status === 200 ? await r.text() : "" }; };

// superadmin (akun nyata)
const sa = mk();
const { data: saLogin, error: saErr } = await sa.auth.signInWithPassword({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
if (saErr) { console.error("login superadmin gagal:", saErr.message); process.exit(1); }
// Pilih dua wilayah yang BELUM punya akun Pengurus Cabang (satu wilayah satu akun sejak migrasi 2500).
// Bila wilayah terpilih belum punya klub, buat klub sementara (dihapus otomatis saat skrip selesai).
const __REG = ["Jakarta Pusat", "Jakarta Utara", "Jakarta Barat", "Jakarta Selatan", "Jakarta Timur", "Kepulauan Seribu"];
const { data: __k } = await sa.from("klub").select("id, region"); const { data: __a } = await sa.rpc("list_admin_accounts");
const __taken = new Set((__a ?? []).filter((a) => a.role === "cabang").map((a) => a.region));
const __withKlub = new Set((__k ?? []).map((k) => k.region));
const __free = [...__REG.filter((r) => !__taken.has(r) && __withKlub.has(r)), ...__REG.filter((r) => !__taken.has(r) && !__withKlub.has(r))];
if (__free.length < 2) { console.error("Uji butuh 2 wilayah tanpa akun Pengurus Cabang; tersedia:", __free); process.exit(1); }
const [R1, R2] = __free;
const __tempKlub = [];
for (const r of [R1, R2]) if (!__withKlub.has(r)) { const { data: tk } = await admin.from("klub").insert({ name: `Klub Sementara Uji ${r}`, region: r, registered: true }).select("id").single(); if (tk) __tempKlub.push(tk.id); }
let __cleaned = false;
process.on("beforeExit", async () => { if (__cleaned || !__tempKlub.length) return; __cleaned = true; for (const id of __tempKlub) await admin.from("klub").delete().eq("id", id); });
const assign = (email, role, region = null, klub_id = null) => sa.rpc("assign_admin_role", { p_email: email, p_role: role, p_region: region, p_klub_id: klub_id });

const { data: klubs } = await sa.from("klub").select("id, name, region");
const klubPusat = klubs.find((k) => k.region === R1), klubSelatan = klubs.find((k) => k.region === R2);

const stamp = Date.now().toString(36), DOMAIN = process.env.TEST_DOMAIN || "fonijakarta.web.id", PW = `Uji-${stamp}-Aa1`;
const accounts = {
  superadmin: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
  admin: { email: `uji-admin-${stamp}@${DOMAIN}`, role: "admin" },
  [`cabang ${R1}`]: { email: `uji-cabpusat-${stamp}@${DOMAIN}`, role: "cabang", region: R1 },
  [`cabang ${R2}`]: { email: `uji-cabselatan-${stamp}@${DOMAIN}`, role: "cabang", region: R2 },
  klub: { email: `uji-klub-${stamp}@${DOMAIN}`, role: "klub", klub_id: klubPusat.id },
};
const createdIds = [];

try {
  // ---- buat akun percobaan ----
  for (const [peran, a] of Object.entries(accounts)) {
    if (peran === "superadmin") continue;
    const { data, error } = await admin.auth.admin.createUser({ email: a.email, password: PW, email_confirm: true });
    if (error) { ok(peran, "buat akun", false, error.message); continue; }
    createdIds.push(data.user.id);
    const { error: rerr } = await assign(a.email, a.role, a.region ?? null, a.klub_id ?? null);
    ok(peran, "buat akun & peran", !rerr, rerr?.message ?? a.region ?? (a.klub_id ? klubPusat.name : ""));
    a.password = PW;
  }

  // ---- matriks akses halaman ----
  const ROUTES = [
    { path: "/admin", allow: ["superadmin", "admin", `cabang ${R1}`, `cabang ${R2}`], klubRedirect: "/admin/klub-saya" },
    { path: "/admin/berita", allow: ["superadmin", "admin"] },
    { path: "/admin/berita/new", allow: ["superadmin", "admin"] },
    { path: "/admin/events", allow: ["superadmin", "admin"] },
    { path: "/admin/events/new", allow: ["superadmin", "admin"] },
    { path: "/admin/peta", allow: ["superadmin", "admin", `cabang ${R1}`, `cabang ${R2}`] },
    { path: "/admin/peta/new", allow: ["superadmin", "admin", `cabang ${R1}`, `cabang ${R2}`] },
    { path: "/admin/klub", allow: ["superadmin", "admin", `cabang ${R1}`, `cabang ${R2}`] },
    { path: "/admin/klub/new", allow: ["superadmin", "admin", `cabang ${R1}`, `cabang ${R2}`] },
    { path: `/admin/klub/${klubPusat.id}`, allow: ["superadmin", "admin", `cabang ${R1}`] },
    { path: `/admin/klub/${klubPusat.id}/atlet/new`, allow: ["superadmin", "admin", `cabang ${R1}`] },
    { path: `/admin/klub/${klubSelatan.id}`, allow: ["superadmin", "admin", `cabang ${R2}`] },
    { path: "/admin/sdm", allow: ["superadmin", "admin", `cabang ${R1}`, `cabang ${R2}`] },
    { path: "/admin/sdm/new", allow: ["superadmin", "admin", `cabang ${R1}`, `cabang ${R2}`] },
    { path: "/admin/persetujuan", allow: ["superadmin", "admin", `cabang ${R1}`, `cabang ${R2}`] },
    { path: "/admin/sistem-poin", allow: ["superadmin", "admin"] },
    { path: "/admin/sistem-poin/new", allow: ["superadmin", "admin"] },
    { path: "/admin/pengurus", allow: ["superadmin"] },
    { path: "/admin/partner", allow: ["superadmin"] },
    { path: "/admin/akun", allow: ["superadmin"] },
    { path: "/admin/laporan", allow: ["superadmin", "admin", `cabang ${R1}`, `cabang ${R2}`] },
    { path: "/admin/laporan/new", allow: ["superadmin", "admin", `cabang ${R1}`, `cabang ${R2}`] },
    { path: "/admin/klub-saya", allow: ["klub"] },
    { path: "/admin/klub-saya/ubah", allow: ["klub"] },
    { path: "/admin/klub-saya/atlet/new", allow: ["klub"] },
  ];

  const sessions = {};
  for (const [peran, a] of Object.entries(accounts)) {
    const c = mk();
    const { data, error } = await c.auth.signInWithPassword({ email: a.email, password: a.password });
    ok(peran, "login", !error, error?.message ?? "");
    if (data?.session) sessions[peran] = { cookie: cookieFor(data.session), client: c, userId: data.user.id };
  }

  for (const [peran, s] of Object.entries(sessions)) {
    let allowed = 0, denied = 0, wrong = [];
    for (const r of ROUTES) {
      const res = await get(s.cookie, r.path);
      const shouldAllow = r.allow.includes(peran);
      // Redirect dari page yang di-stream (ada loading.tsx) dikirim sebagai 200 + <meta id="__next-page-redirect"> ke tujuan.
      const redirectedTo = (target) =>
        (res.status === 307 && res.location.includes(target)) ||
        (res.status === 200 && new RegExp(`__next-page-redirect[^>]*url=[^"']*${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(res.html));
      const rendered = res.status === 200 && res.html.includes("admin-root") && !res.html.includes("__next-page-redirect");
      if (peran === "klub" && r.klubRedirect) {
        if (!redirectedTo(r.klubRedirect)) wrong.push(`${r.path} (klub harus ke klub-saya, dapat ${res.status})`);
        continue;
      }
      if (shouldAllow) {
        if (rendered) allowed++; else wrong.push(`${r.path} (harus tampil, dapat ${res.status} ${res.location})`);
      } else {
        const deniedOk = redirectedTo("forbidden=1") || redirectedTo("/admin/login") || (res.status === 307 && res.location.endsWith("/admin"));
        if (deniedOk && !rendered) denied++; else wrong.push(`${r.path} (harus ditolak, dapat ${res.status})`);
      }
    }
    ok(peran, `akses ${ROUTES.length} halaman: ${allowed} boleh, ${denied} ditolak`, wrong.length === 0, wrong.join("; "));
  }

  // ---- dashboard sesuai peran ----
  for (const peran of ["superadmin", "admin"]) {
    const h = (await get(sessions[peran].cookie, "/admin")).html;
    ok(peran, "dashboard provinsi (berita, event, aksi cepat)", h.includes("Berita terbit") && h.includes("Event akan datang") && h.includes("Tulis berita") && (peran === "superadmin" ? h.includes("Kelola akun") : !h.includes("Kelola akun")));
  }
  for (const peran of [`cabang ${R1}`, `cabang ${R2}`]) {
    const region = accounts[peran].region;
    const h = (await get(sessions[peran].cookie, "/admin")).html;
    ok(peran, "dashboard wilayah (tanpa berita/event, aksi cepat wilayah)", h.includes(`Ringkasan wilayah ${region}`) && !h.includes("Berita terbit") && !h.includes("Tulis berita") && h.includes("Tambah SDM"));
  }

  // ---- sidebar sesuai peran ----
  const nav = async (peran, path = "/admin") => (await get(sessions[peran].cookie, path)).html;
  ok("admin", "sidebar tanpa Akun/Pengurus/Mitra", !/href="\/admin\/akun"/.test(await nav("admin")) && !/href="\/admin\/pengurus"/.test(await nav("admin")));
  ok(`cabang ${R1}`, "sidebar tanpa Berita/Events/Sistem poin", !/href="\/admin\/berita"/.test(await nav(`cabang ${R1}`)) && !/href="\/admin\/sistem-poin"/.test(await nav(`cabang ${R1}`)));
  ok("klub", "sidebar hanya Klub saya", (await nav("klub", "/admin/klub-saya")).includes('href="/admin/klub-saya"') && !/href="\/admin\/klub"/.test(await nav("klub", "/admin/klub-saya")));

  // ---- cakupan wilayah di daftar ----
  const hPusat = (await get(sessions[`cabang ${R1}`].cookie, "/admin/klub")).html;
  ok(`cabang ${R1}`, "daftar klub hanya wilayahnya", hPusat.includes(klubPusat.name) && !hPusat.includes(klubSelatan.name));
  const hPusatForced = (await get(sessions[`cabang ${R1}`].cookie, `/admin/klub?region=${encodeURIComponent(R2)}`)).html;
  ok(`cabang ${R1}`, "filter region lain diabaikan", !hPusatForced.includes(klubSelatan.name));
  const hSel = (await get(sessions[`cabang ${R2}`].cookie, "/admin/klub")).html;
  ok(`cabang ${R2}`, "daftar klub hanya wilayahnya", hSel.includes(klubSelatan.name) && !hSel.includes(klubPusat.name));
  const hAll = (await get(sessions.admin.cookie, "/admin/klub")).html;
  ok("admin", "daftar klub semua wilayah", hAll.includes(klubPusat.name) && hAll.includes(klubSelatan.name));

  // ---- mutasi data per peran (lewat RLS) ----
  const cab = sessions[`cabang ${R1}`].client;
  const { data: sdmOwn, error: e1 } = await cab.from("sdm_tersertifikasi").insert({ region: R1, role: "mapper", name: `Uji ${stamp}`, phone: "0800", club: "Uji" }).select("id").single();
  ok(`cabang ${R1}`, "tambah SDM wilayah sendiri", !e1, e1?.message ?? "");
  const { error: e2 } = await cab.from("sdm_tersertifikasi").insert({ region: R2, role: "mapper", name: `Uji ${stamp}`, phone: "0800", club: "Uji" });
  ok(`cabang ${R1}`, "tambah SDM wilayah lain ditolak", Boolean(e2));
  if (sdmOwn) await cab.from("sdm_tersertifikasi").delete().eq("id", sdmOwn.id);
  const { error: e3 } = await cab.from("berita").insert({ slug: `uji-${stamp}`, title: "uji", excerpt: "uji", category: "Uji", image: "https://x/y.jpg" });
  ok(`cabang ${R1}`, "tulis berita ditolak", Boolean(e3));
  const { error: e4 } = await sessions.admin.client.rpc("assign_admin_role", { p_email: accounts.admin.email, p_role: "admin" });
  ok("admin", "kelola akun ditolak", Boolean(e4));
  const { error: e5 } = await sessions.admin.client.from("pengurus").insert({ level: "Uji", name: "Uji", position: "Uji" });
  ok("admin", "tulis pengurus ditolak", Boolean(e5));
  const { data: ps } = await sessions.admin.client.from("point_systems").select("id, is_active").eq("code", "wre").maybeSingle();
  if (ps) {
    const { error: e6 } = await sessions.admin.client.from("point_systems").update({ is_active: ps.is_active }).eq("id", ps.id);
    ok("admin", "ubah sistem poin boleh", !e6, e6?.message ?? "");
    const { data: cabTry } = await cab.from("point_systems").update({ is_active: ps.is_active }).eq("id", ps.id).select("id");
    ok(`cabang ${R1}`, "ubah sistem poin ditolak", (cabTry ?? []).length === 0);
  } else {
    ok("admin", "ubah sistem poin (migrasi 1100 belum ada di prod, dilewati)", true);
  }
  const kl = sessions.klub.client;
  const { data: cr, error: e7 } = await kl.from("change_requests").insert({ klub_id: klubPusat.id, requested_by: sessions.klub.userId, type: "athlete_create", payload: { name: `Atlet Uji ${stamp}`, gender: "L", class: "M21", points: { nre: 1 } } }).select("id").single();
  ok("klub", "ajukan atlet baru", !e7, e7?.message ?? "");
  const { error: e8 } = await kl.from("athletes").insert({ klub_id: klubPusat.id, name: "x", gender: "L", class: "M21" });
  ok("klub", "tulis atlet langsung ditolak", Boolean(e8));
  if (cr) {
    const hCab = (await get(sessions[`cabang ${R1}`].cookie, "/admin/persetujuan")).html;
    ok(`cabang ${R1}`, "pengajuan klub wilayahnya tampil di Persetujuan", hCab.includes(`Atlet Uji ${stamp}`));
    const hSel2 = (await get(sessions[`cabang ${R2}`].cookie, "/admin/persetujuan")).html;
    ok(`cabang ${R2}`, "pengajuan klub wilayah lain tidak tampil", !hSel2.includes(`Atlet Uji ${stamp}`));
    const { error: e9 } = await sessions[`cabang ${R2}`].client.rpc("review_change_request", { p_id: cr.id, p_approve: false, p_note: "uji" });
    ok(`cabang ${R2}`, "tinjau pengajuan wilayah lain ditolak", Boolean(e9));
    const { data: rev, error: e10 } = await cab.rpc("review_change_request", { p_id: cr.id, p_approve: false, p_note: "uji otomatis" });
    ok(`cabang ${R1}`, "tolak pengajuan wilayah sendiri", !e10 && rev?.status === "rejected", e10?.message ?? "");
    await sa.from("change_requests").delete().eq("id", cr.id);
  }
  for (const s of Object.values(sessions)) await s.client.auth.signOut().catch(() => {});
} finally {
  for (const id of createdIds) await admin.auth.admin.deleteUser(id).catch(() => {});
  await sa.auth.signOut().catch(() => {});
}
console.table(results);
