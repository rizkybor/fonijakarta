// Uji aturan kepemilikan: Pengurus Cabang hanya bisa ubah/hapus data buatannya sendiri (perlu migrasi 2400).
//   BASE_URL=http://localhost:3005 node --env-file=.env.local supabase/scripts/test-owner.mjs
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BASE = process.env.BASE_URL || "http://localhost:3005";
const ref = new URL(url).hostname.split(".")[0];
const admin = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${svc}` } } });
const mk = () => createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
const results = [];
const ok = (peran, uji, pass, info = "") => { results.push({ peran, uji, hasil: pass ? "LOLOS" : "GAGAL", info: String(info).slice(0, 70) }); if (!pass) process.exitCode = 1; };
const cookieFor = (s) => { const raw = "base64-" + Buffer.from(JSON.stringify(s)).toString("base64url"); const ch = raw.match(/.{1,3180}/g); return ch.length === 1 ? `sb-${ref}-auth-token=${raw}` : ch.map((c, i) => `sb-${ref}-auth-token.${i}=${c}`).join("; "); };
const get = async (cookie, path) => { const r = await fetch(BASE + path, { headers: { cookie } }); return { status: r.status, html: await r.text() }; };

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
if ((await sa.rpc("owns_row", { p_created_by: saLogin.user.id })).error) { console.error("Migrasi 2400 belum dijalankan."); process.exit(1); }

const stamp = Date.now().toString(36), DOMAIN = process.env.TEST_DOMAIN || "fonijakarta.web.id", PW = `Uji-${stamp}-Aa1`;
const email = `uji-own-cab-${stamp}@${DOMAIN}`;
const ids = [], klubIds = [], sdmIds = [];
let cab;
try {
  const { data: u, error } = await admin.auth.admin.createUser({ email, password: PW, email_confirm: true }); if (error) throw error; ids.push(u.user.id);
  const { error: e } = await sa.rpc("assign_admin_role", { p_email: email, p_role: "cabang", p_region: R1, p_klub_id: null }); if (e) throw e;
  const c = mk(); const { data: l, error: le } = await c.auth.signInWithPassword({ email, password: PW }); if (le) throw le; cab = { c, cookie: cookieFor(l.session), userId: l.user.id };

  // superadmin buat klub + atlet + sdm di Pusat
  const { data: kp } = await sa.from("klub").insert({ name: `Klub Prov ${stamp}`, region: R1, registered: true }).select("id").single(); klubIds.push(kp.id);
  const { data: ap } = await sa.from("athletes").insert({ klub_id: kp.id, name: `Atlet Prov ${stamp}`, gender: "L", class: "M21" }).select("id").single();
  const { data: sp } = await sa.from("sdm_tersertifikasi").insert({ name: `SDM Prov ${stamp}`, region: R1, role: "mapper", phone: "1", club: "x" }).select("id").single(); sdmIds.push(sp.id);
  // cabang buat klub + atlet + sdm sendiri
  const kc = await cab.c.from("klub").insert({ name: `Klub Cab ${stamp}`, region: R1, registered: true }).select("id, created_by").single(); ok("cabang", "buat klub di wilayah sendiri", !kc.error && kc.data.created_by === cab.userId, kc.error?.message); if (kc.data) klubIds.push(kc.data.id);
  const ac = await cab.c.from("athletes").insert({ klub_id: kp.id, name: `Atlet Cab ${stamp}`, gender: "P", class: "W21" }).select("id").single(); ok("cabang", "tambah atlet ke klub buatan provinsi (boleh)", !ac.error, ac.error?.message);
  const sc = await cab.c.from("sdm_tersertifikasi").insert({ name: `SDM Cab ${stamp}`, region: R1, role: "mapper", phone: "1", club: "x" }).select("id").single(); if (sc.data) sdmIds.push(sc.data.id);

  // RLS: ubah/hapus buatan provinsi ditolak (0 baris), buatan sendiri boleh
  const u1 = await cab.c.from("klub").update({ name: "x" }).eq("id", kp.id).select("id"); ok("cabang", "RLS: ubah klub buatan provinsi ditolak", !u1.error && u1.data.length === 0);
  const d1 = await cab.c.from("klub").delete().eq("id", kp.id).select("id"); ok("cabang", "RLS: hapus klub buatan provinsi ditolak", !d1.error && d1.data.length === 0);
  const u2 = await cab.c.from("klub").update({ name: `Klub Cab ${stamp} v2` }).eq("id", kc.data?.id).select("id"); ok("cabang", "RLS: ubah klub sendiri boleh", !u2.error && u2.data.length === 1);
  const u3 = await cab.c.from("athletes").update({ name: "y" }).eq("id", ap.id).select("id"); ok("cabang", "RLS: ubah atlet buatan provinsi ditolak", !u3.error && u3.data.length === 0);
  const u4 = await cab.c.from("athletes").update({ class: "W20" }).eq("id", ac.data?.id).select("id"); ok("cabang", "RLS: ubah atlet sendiri boleh", !u4.error && u4.data.length === 1);
  const pp = await cab.c.from("athlete_profiles").upsert({ athlete_id: ap.id, phone: "0811" }); ok("cabang", "RLS: data diri atlet buatan provinsi ditolak", Boolean(pp.error));
  const u5 = await cab.c.from("sdm_tersertifikasi").update({ phone: "2" }).eq("id", sp.id).select("id"); ok("cabang", "RLS: ubah SDM buatan provinsi ditolak", !u5.error && u5.data.length === 0);
  const u6 = await cab.c.from("sdm_tersertifikasi").update({ phone: "2" }).eq("id", sc.data?.id).select("id"); ok("cabang", "RLS: ubah SDM sendiri boleh", !u6.error && u6.data.length === 1);
  const ua = await sa.from("klub").update({ registered: false }).eq("id", kc.data?.id).select("id"); ok("superadmin", "provinsi tetap bisa ubah klub buatan cabang", !ua.error && ua.data.length === 1);

  // UI
  const list = await get(cab.cookie, `/admin/klub?q=${encodeURIComponent(stamp)}`);
  // Nama bisa muncul dulu di payload RSC (string panjang); ambil jendela lebar dari kemunculan pertama
  const seg = (name) => { const i = list.html.indexOf(name); return i < 0 ? "" : list.html.slice(i, i + 12000); };
  const diag = `${list.status} len=${list.html.length} prov=${list.html.includes(`Klub Prov ${stamp}`)} cab=${list.html.includes(`Klub Cab ${stamp}`)} forbid=${list.html.includes("__next-page-redirect")}`;
  ok("cabang", "daftar klub: buatan provinsi hanya Lihat", list.status === 200 && seg(`Klub Prov ${stamp}`).includes("hanya bisa dilihat") && !seg(`Klub Prov ${stamp}`).includes("> Ubah<"), diag);
  ok("cabang", "daftar klub: buatan sendiri ada Ubah", seg(`Klub Cab ${stamp}`).includes("Ubah"), diag);
  const det = await get(cab.cookie, `/admin/klub/${kp.id}`); ok("cabang", "halaman klub provinsi: baca-saja", det.status === 200 && det.html.includes("Hanya bisa dilihat") && det.html.includes("<fieldset disabled"));
  const det2 = await get(cab.cookie, `/admin/klub/${kc.data?.id}`); ok("cabang", "halaman klub sendiri: bisa diubah", det2.status === 200 && !det2.html.includes("Hanya bisa dilihat"));
  const sl = await get(cab.cookie, `/admin/sdm?q=${encodeURIComponent(stamp)}`); ok("cabang", "daftar SDM: provinsi Lihat, sendiri Ubah", sl.html.includes("hanya bisa dilihat") && sl.html.includes("Ubah"));
  await cab.c.auth.signOut();
} catch (e) { ok("eksekusi", "-", false, e.message); }
finally {
  for (const id of klubIds) await admin.from("klub").delete().eq("id", id);
  for (const id of sdmIds) await admin.from("sdm_tersertifikasi").delete().eq("id", id);
  for (const id of ids) await admin.auth.admin.deleteUser(id).catch(() => {});
  await sa.auth.signOut();
}
console.table(results); console.log(`${results.filter((r) => r.hasil === "LOLOS").length}/${results.length} lolos`);
