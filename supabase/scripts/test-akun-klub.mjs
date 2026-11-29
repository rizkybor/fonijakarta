// Uji permohonan akun klub: cabang mengajukan, provinsi menyetujui & akun dibuat (perlu migrasi 2300).
//   BASE_URL=http://localhost:3005 node --env-file=.env.local supabase/scripts/test-akun-klub.mjs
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
const { error: saErr } = await sa.auth.signInWithPassword({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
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
if ((await sa.rpc("klub_account_list")).error) { console.error("Migrasi 2300 belum dijalankan."); process.exit(1); }

const stamp = Date.now().toString(36), DOMAIN = process.env.TEST_DOMAIN || "fonijakarta.web.id", PW = `Uji-${stamp}-Aa1`;
const emails = { admin: `uji-ak-admin-${stamp}@${DOMAIN}`, cabang: `uji-ak-cab-${stamp}@${DOMAIN}`, klubUser: `uji-ak-klub-${stamp}@${DOMAIN}` };
const ids = [], sessions = {};
let klub = null, subId = null;
try {
  const { data: k } = await admin.from("klub").insert({ name: `Klub Uji Akun ${stamp}`, region: R1, registered: true }).select("id, name").single(); klub = k;
  for (const [peran, email] of Object.entries({ admin: emails.admin, cabang: emails.cabang })) {
    const { data, error } = await admin.auth.admin.createUser({ email, password: PW, email_confirm: true }); if (error) throw error; ids.push(data.user.id);
    const { error: e } = await sa.rpc("assign_admin_role", { p_email: email, p_role: peran, p_region: peran === "cabang" ? R1 : null, p_klub_id: null }); if (e) throw e;
    const c = mk(); const { data: l, error: le } = await c.auth.signInWithPassword({ email, password: PW }); if (le) throw le; sessions[peran] = { c, cookie: cookieFor(l.session), userId: l.user.id };
  }
  // daftar klub: status akun
  const list = await get(sessions.cabang.cookie, "/admin/klub?q=" + encodeURIComponent(`Uji Akun ${stamp}`));
  ok("cabang", "daftar klub: Belum ada akun + Ajukan akun", list.status === 200 && list.html.includes("Belum ada akun") && list.html.includes(`type=club_account&amp;klub=${klub.id}`) && list.html.includes("sudah punya akun Pengurus Klub"));
  const nf = await get(sessions.cabang.cookie, `/admin/pengajuan/new?type=club_account&klub=${klub.id}`);
  ok("cabang", "form permohonan akun klub terisi klub", nf.status === 200 && nf.html.includes("Permohonan akun Pengurus Klub") && nf.html.includes(klub.name));
  const nfAdmin = await get(sessions.admin.cookie, "/admin/klub?account=0");
  ok("admin", "filter Belum punya akun berfungsi", nfAdmin.status === 200 && nfAdmin.html.includes(klub.name));
  // cabang mengajukan
  const ins = await sessions.cabang.c.from("submissions").insert({ type: "club_account", title: `Akun klub ${klub.name}`, description: `Mohon dibuatkan akun Pengurus Klub untuk klub ini di wilayah ${R1}.`, data: { klub_id: klub.id, email: emails.klubUser, contact_name: "Ketua Uji", contact_phone: "0811" }, folder: crypto.randomUUID(), submitted_by: sessions.cabang.userId, submitter_role: "cabang", klub_id: null, region: R1, target_level: "provinsi" }).select("id").single();
  ok("cabang", "ajukan permohonan akun klub", !ins.error, ins.error?.message); subId = ins.data?.id;
  if (subId) {
    const det = await get(sessions.admin.cookie, `/admin/pengajuan/${subId}`);
    ok("admin", "detail: tombol Setujui & buat akun", det.status === 200 && det.html.includes("Setujui &amp; buat akun") && det.html.includes(klub.name));
    const detC = await get(sessions.cabang.cookie, `/admin/pengajuan/${subId}`);
    ok("cabang", "detail sendiri tanpa tombol persetujuan", detC.status === 200 && !detC.html.includes("Setujui &amp; buat akun"));
    // cabang tidak bisa menetapkan peran
    const den = await sessions.cabang.c.rpc("create_klub_account_role", { p_email: emails.cabang, p_klub_id: klub.id }); ok("cabang", "RPC tetapkan peran ditolak", Boolean(den.error));
    // provinsi menyetujui (sama seperti aksi approveClubAccount): buat user, tetapkan peran, setujui
    const { data: nu, error: ne } = await admin.auth.admin.createUser({ email: emails.klubUser, password: PW, email_confirm: true }); if (ne) throw ne; ids.push(nu.user.id);
    const role = await sessions.admin.c.rpc("create_klub_account_role", { p_email: emails.klubUser, p_klub_id: klub.id }); ok("admin", "tetapkan peran klub (hak akun_klub.review)", !role.error, role.error?.message);
    const dup = await sessions.admin.c.rpc("create_klub_account_role", { p_email: emails.cabang, p_klub_id: klub.id }); ok("admin", "klub yang sudah punya akun ditolak", Boolean(dup.error));
    const rev = await sessions.admin.c.rpc("review_submission", { p_id: subId, p_decision: "approved", p_note: "Akun dibuat" }); ok("admin", "pengajuan disetujui", !rev.error, rev.error?.message);
    const after = await get(sessions.cabang.cookie, "/admin/klub?q=" + encodeURIComponent(`Uji Akun ${stamp}`));
    ok("cabang", "daftar klub: Punya akun + email", after.html.includes("Punya akun") && after.html.includes(emails.klubUser));
    const lk = mk(); const { error: le } = await lk.auth.signInWithPassword({ email: emails.klubUser, password: PW }); ok("klub baru", "bisa login", !le); await lk.auth.signOut();
  }
} catch (e) { ok("eksekusi", "-", false, e.message); }
finally {
  if (subId) await admin.from("submissions").delete().eq("id", subId);
  if (klub) { await admin.from("admin_users").delete().eq("klub_id", klub.id); await admin.from("klub").delete().eq("id", klub.id); }
  for (const s of Object.values(sessions)) await s.c.auth.signOut().catch(() => {});
  for (const id of ids) await admin.auth.admin.deleteUser(id).catch(() => {});
  await sa.auth.signOut();
}
console.table(results); console.log(`${results.filter((r) => r.hasil === "LOLOS").length}/${results.length} lolos`);
