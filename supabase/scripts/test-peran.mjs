// Uji menu Peran & hak: superadmin mengubah hak, akun peran lain langsung terdampak (UI + RLS). Dikembalikan di akhir.
//   BASE_URL=http://localhost:3005 node --env-file=.env.local supabase/scripts/test-peran.mjs
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BASE = process.env.BASE_URL || "http://localhost:3005";
const ref = new URL(url).hostname.split(".")[0];
const admin = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${svc}` } } });
const mk = () => createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
const results = [];
const ok = (uji, pass, info = "") => { results.push({ uji, hasil: pass ? "LOLOS" : "GAGAL", info: String(info).slice(0, 70) }); if (!pass) process.exitCode = 1; };
const cookieFor = (s) => { const raw = "base64-" + Buffer.from(JSON.stringify(s)).toString("base64url"); const ch = raw.match(/.{1,3180}/g); return ch.length === 1 ? `sb-${ref}-auth-token=${raw}` : ch.map((c, i) => `sb-${ref}-auth-token.${i}=${c}`).join("; "); };
const get = async (cookie, path) => { const r = await fetch(BASE + path, { headers: { cookie }, redirect: "manual" }); const html = r.status === 200 ? await r.text() : ""; return { status: r.status, html, redirected: /__next-page-redirect|Halaman itu tidak tersedia/.test(html) || r.status === 307 }; };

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
const set = (role, key, allowed) => sa.rpc("set_permission", { p_role: role, p_key: key, p_allowed: allowed });

const stamp = Date.now().toString(36), DOMAIN = process.env.TEST_DOMAIN || "fonijakarta.web.id", PW = `Uji-${stamp}-Aa1`;
const emails = { admin: `uji-peran-admin-${stamp}@${DOMAIN}`, cabang: `uji-peran-cabang-${stamp}@${DOMAIN}` };
const ids = [];
try {
  for (const [role, email] of Object.entries(emails)) {
    const { data, error } = await admin.auth.admin.createUser({ email, password: PW, email_confirm: true });
    if (error) throw error; ids.push(data.user.id);
    const { error: e } = await sa.rpc("assign_admin_role", { p_email: email, p_role: role, p_region: role === "cabang" ? R1 : null, p_klub_id: null });
    if (e) throw e;
  }
  const login = async (email) => { const c = mk(); const { data, error } = await c.auth.signInWithPassword({ email, password: PW }); if (error) throw error; return { c, cookie: cookieFor(data.session) }; };
  const adm = await login(emails.admin), cab = await login(emails.cabang);

  // halaman peran
  const p = await get(cookieFor(saLogin.session), "/admin/peran");
  const { count: keyCount } = await sa.from("role_permissions").select("*", { count: "exact", head: true }).eq("role", "admin");
  ok("superadmin membuka /admin/peran", p.status === 200 && p.html.includes("Matriks hak akses") && (p.html.match(/role="switch"/g) || []).length === keyCount * 3, `sakelar ${keyCount * 3}`);
  ok("admin tidak bisa membuka /admin/peran", (await get(adm.cookie, "/admin/peran")).redirected);
  ok("admin tidak bisa set_permission (RPC)", Boolean((await adm.c.rpc("set_permission", { p_role: "admin", p_key: "pengurus.manage", p_allowed: true })).error));

  // bawaan
  ok("bawaan: admin ditolak /admin/pengurus", (await get(adm.cookie, "/admin/pengurus")).redirected);
  ok("bawaan: cabang ditolak /admin/berita", (await get(cab.cookie, "/admin/berita")).redirected);
  ok("bawaan: sidebar cabang tanpa Berita", !/href="\/admin\/berita"/.test((await get(cab.cookie, "/admin")).html));

  // beri hak
  ok("set admin pengurus.manage", !(await set("admin", "pengurus.manage", true)).error);
  ok("set cabang berita.manage", !(await set("cabang", "berita.manage", true)).error);
  const pg = await get(adm.cookie, "/admin/pengurus"); ok("admin kini membuka /admin/pengurus", pg.status === 200 && !pg.redirected && pg.html.includes("Tambah pengurus"));
  const br = await get(cab.cookie, "/admin/berita"); ok("cabang kini membuka /admin/berita", br.status === 200 && !br.redirected);
  ok("sidebar cabang kini ada Berita", /href="\/admin\/berita"/.test((await get(cab.cookie, "/admin")).html));
  ok("sidebar admin kini ada Pengurus", /href="\/admin\/pengurus"/.test((await get(adm.cookie, "/admin")).html));
  const ins = await cab.c.from("berita").insert({ slug: `uji-peran-${stamp}`, title: "Uji peran", excerpt: "x", category: "Umum", image: "x", is_published: false }).select("id").single();
  ok("RLS: cabang bisa tulis berita", !ins.error, ins.error?.message);
  if (ins.data) await admin.from("berita").delete().eq("id", ins.data.id);
  const badge = await get(cookieFor(saLogin.session), "/admin/peran"); ok("matriks menandai Diubah", (badge.html.match(/>Diubah</g) || []).length === 2 && badge.html.includes("Kembalikan bawaan"));

  // cabut: tetap tidak bisa lintas wilayah meski punya klub.manage
  const other = await admin.from("klub").select("id").neq("region", R1).limit(1).single();
  const upd = await cab.c.from("klub").update({ name: "x" }).eq("id", other.data.id).select("id");
  ok("RLS: cabang tetap tidak bisa ubah klub wilayah lain", !upd.error && upd.data.length === 0, upd.error?.message);

  // cabut hak bawaan cabang -> menu hilang & RLS menolak
  ok("cabut cabang klub.manage", !(await set("cabang", "klub.manage", false)).error);
  ok("cabang ditolak /admin/klub setelah dicabut", (await get(cab.cookie, "/admin/klub")).redirected);
  const own = await admin.from("klub").select("id, name").eq("region", R1).limit(1).single();
  const upd2 = await cab.c.from("klub").update({ name: own.data.name }).eq("id", own.data.id).select("id");
  ok("RLS: cabang tidak bisa ubah klub sendiri setelah dicabut", !upd2.error && upd2.data.length === 0, upd2.error?.message);

  await adm.c.auth.signOut(); await cab.c.auth.signOut();
} catch (e) { ok("eksekusi", false, e.message); }
finally {
  await set("admin", "pengurus.manage", false); await set("cabang", "berita.manage", false); await set("cabang", "klub.manage", true);
  for (const id of ids) await admin.auth.admin.deleteUser(id).catch(() => {});
  await sa.auth.signOut();
}
console.table(results);
console.log(`${results.filter((r) => r.hasil === "LOLOS").length}/${results.length} lolos`);
