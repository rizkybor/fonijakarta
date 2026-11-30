// Uji ujung-ke-ujung fitur Akun di Supabase produksi memakai akun percobaan (dihapus di akhir).
// Jalankan: node --env-file=.env.local supabase/scripts/test-akun.mjs  (opsional: BASE_URL server next start)
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ref = new URL(url).hostname.split(".")[0];
const admin = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${svc}` } } });
const sa = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: login, error: loginErr } = await sa.auth.signInWithPassword({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
if (loginErr) { console.error("login superadmin gagal:", loginErr.message); process.exit(1); }

const results = [];
const ok = (name, pass, info = "") => { results.push({ uji: name, hasil: pass ? "LOLOS" : "GAGAL", info }); if (!pass) process.exitCode = 1; };
const list = async () => (await sa.rpc("list_admin_accounts")).data ?? [];
const find = async (email) => (await list()).find((a) => a.email === email);
const assign = (email, role, region = null, klub_id = null) => sa.rpc("assign_admin_role", { p_email: email, p_role: role, p_region: region, p_klub_id: klub_id });

const DOMAIN = process.env.TEST_DOMAIN || "fonijakarta.web.id";
const stamp = Date.now().toString(36);
const E = { admin: `uji-admin-${stamp}@${DOMAIN}`, cabang: `uji-cabang-${stamp}@${DOMAIN}`, klub: `uji-klub-${stamp}@${DOMAIN}`, klub2: `uji-klub2-${stamp}@${DOMAIN}` };
const created = {};
const { data: klubs } = await sa.from("klub").select("id, name, region").order("region").limit(50);
const { data: __accs } = await sa.rpc("list_admin_accounts");
const __taken = new Set((__accs ?? []).filter((a) => a.role === "cabang").map((a) => a.region));
const __REG = ["Jakarta Pusat", "Jakarta Utara", "Jakarta Barat", "Jakarta Selatan", "Jakarta Timur", "Kepulauan Seribu"];
const __free = [...__REG.filter((r) => !__taken.has(r) && klubs.some((k) => k.region === r)), ...__REG.filter((r) => !__taken.has(r) && !klubs.some((k) => k.region === r))];
if (__free.length < 3) { console.error("Uji butuh 3 wilayah tanpa akun Pengurus Cabang; tersedia:", __free); process.exit(1); }
const [R1, R2, R3] = __free;
// Klub sementara tanpa akun (satu akun per klub; klub asli bisa sudah punya akun)
const __tmp = [];
for (const r of [R1, R2]) { const { data: tk } = await admin.from("klub").insert({ name: `Klub Sementara Akun ${r} ${Date.now().toString(36)}`, region: r, registered: true }).select("id, name, region").single(); __tmp.push(tk); }
const [klubA, klubB] = __tmp;
process.on("beforeExit", async () => { for (const k of __tmp.splice(0)) { await admin.from("admin_users").delete().eq("klub_id", k.id); await admin.from("klub").delete().eq("id", k.id); } });

try {
  // ---- BUAT: user Auth terkonfirmasi + peran ----
  for (const [key, email] of Object.entries(E)) {
    const { data, error } = await admin.auth.admin.createUser({ email, password: `Uji-${stamp}-Aa1`, email_confirm: true });
    ok(`buat user Auth (${key})`, !error && data?.user?.email_confirmed_at, error?.message ?? "terkonfirmasi");
    if (data?.user) created[key] = data.user.id;
  }
  ok("peran admin", !(await assign(E.admin, "admin")).error && (await find(E.admin))?.role === "admin");
  ok(`peran cabang ${R2}`, !(await assign(E.cabang, "cabang", R2)).error && (await find(E.cabang))?.region === R2);
  ok("peran klub (klub A)", !(await assign(E.klub, "klub", null, klubA.id)).error && (await find(E.klub))?.klub_id === klubA.id, klubA.name);

  // ---- VALIDASI: satu akun per klub, cakupan wajib ----
  ok("tolak klub kedua di klub yang sama", Boolean((await assign(E.klub2, "klub", null, klubA.id)).error));
  ok("tolak cabang tanpa wilayah", Boolean((await assign(E.klub2, "cabang", null, null)).error));
  ok("peran klub2 (klub B)", !(await assign(E.klub2, "klub", null, klubB.id)).error, klubB.name);

  // ---- EDIT: ubah peran/cakupan ----
  ok(`edit cabang -> ${R3}`, !(await assign(E.cabang, "cabang", R3)).error && (await find(E.cabang))?.region === R3);
  ok(`edit admin -> cabang ${R2}`, !(await assign(E.admin, "cabang", R2)).error && (await find(E.admin))?.region === R2);
  ok("edit klub A -> admin (klub_id dikosongkan)", !(await assign(E.klub, "admin")).error && (await find(E.klub))?.klub_id === null);

  // ---- RESET SANDI + login sebagai akun itu + batasan wilayah ----
  const newPw = `Baru-${stamp}-Zz9`;
  const { error: pwErr } = await admin.auth.admin.updateUserById(created.cabang, { password: newPw });
  const cab = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: cabLogin } = await cab.auth.signInWithPassword({ email: E.cabang, password: newPw });
  ok("reset sandi lalu login sebagai cabang", !pwErr && !cabLogin, pwErr?.message ?? cabLogin?.message ?? "");
  const { data: outside } = await cab.from("klub").update({ registered: true }).eq("id", klubA.id).select("id");
  const { data: mine } = await cab.rpc("my_region");
  ok(`cabang ${R3} tidak bisa ubah klub ${R1}`, (outside ?? []).length === 0 && mine === R3);
  const { error: beritaErr } = await cab.from("berita").insert({ slug: `uji-${stamp}`, title: "uji", excerpt: "uji", category: "Uji", image: "https://x/y.jpg" });
  ok("cabang tidak bisa tulis berita", Boolean(beritaErr));
  await cab.auth.signOut();

  // ---- HAPUS: cabut peran (user tetap) & hapus akun (user hilang) ----
  ok("cabut peran klub2", !(await sa.rpc("remove_admin_role", { p_user_id: created.klub2 })).error && !(await find(E.klub2)));
  const { data: still } = await admin.auth.admin.getUserById(created.klub2);
  ok("setelah cabut, user Auth masih ada", Boolean(still?.user));
  ok("tolak cabut akun sendiri", Boolean((await sa.rpc("remove_admin_role", { p_user_id: login.user.id })).error));
  for (const key of ["admin", "cabang", "klub", "klub2"]) {
    const { error } = await admin.auth.admin.deleteUser(created[key]);
    const { data: gone } = await admin.auth.admin.getUserById(created[key]);
    ok(`hapus akun (${key})`, !error && !gone?.user, error?.message ?? "");
  }
  ok("daftar bersih dari akun uji", !(await list()).some((a) => a.email.startsWith("uji-")));

  // ---- UI: halaman akun dengan sesi superadmin ----
  if (process.env.BASE_URL) {
    const raw = "base64-" + Buffer.from(JSON.stringify(login.session)).toString("base64url");
    const chunks = raw.match(/.{1,3180}/g);
    const cookie = chunks.length === 1 ? `sb-${ref}-auth-token=${raw}` : chunks.map((c, i) => `sb-${ref}-auth-token.${i}=${c}`).join("; ");
    const html = await (await fetch(`${process.env.BASE_URL}/admin/akun`, { headers: { cookie } })).text();
    ok("GET /admin/akun", html.includes("Buat akun") && html.includes(process.env.ADMIN_EMAIL) && html.includes("Reset sandi"));
    // Hanya select form buat akun (id="role"); filter tabel boleh menampilkan Superadmin sebagai saringan.
    const formSelect = html.match(/<select id="role"[\s\S]*?<\/select>/)?.[0] ?? "";
    ok("form tidak menawarkan Superadmin", formSelect.length > 0 && !/value="superadmin"/.test(formSelect));
  }
} finally {
  for (const id of Object.values(created)) await admin.auth.admin.deleteUser(id).catch(() => {});
  await sa.auth.signOut();
}
console.table(results);
