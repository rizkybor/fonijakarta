/* eslint-disable @typescript-eslint/no-require-imports -- skrip CommonJS untuk playwright-core */
// Uji ganti sandi untuk semua peran (superadmin, admin, cabang, klub) lewat UI: form login + /admin/sandi, di headless Chromium.
// Butuh playwright-core dan browser Chromium; membuat akun & klub sementara lalu menghapusnya.
//   BIN=<path chrome-headless-shell> node --env-file=.env.local supabase/scripts/test-sandi.cjs   (server: next start -p 3005)
const { chromium } = require("playwright-core");
const { createClient } = require("@supabase/supabase-js");
const BASE = "http://localhost:3005", URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL, ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, SVC = process.env.SUPABASE_SERVICE_ROLE_KEY;
const svc = createClient(URL_, SVC, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${SVC}` } } });
const mk = () => createClient(URL_, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
const ref = new URL(URL_).hostname.split(".")[0];
const results = []; const timings = []; const ok = (peran, uji, pass, info = "") => { results.push({ peran, uji, hasil: pass ? "LOLOS" : "GAGAL", info: String(info).slice(0, 60) }); if (!pass) process.exitCode = 1; };

(async () => {
  const stamp = Date.now().toString(36), PW1 = `Lama-${stamp}-1a`, PW2 = `Baru-${stamp}-2b`;
  const { data: accs } = await svc.rpc("list_admin_accounts").then((r) => r).catch(() => ({ data: [] }));
  const { data: adminRows } = await svc.from("admin_users").select("role, region");
  const taken = new Set((adminRows ?? []).filter((a) => a.role === "cabang").map((a) => a.region));
  const region = ["Kepulauan Seribu", "Jakarta Utara", "Jakarta Barat", "Jakarta Timur", "Jakarta Pusat", "Jakarta Selatan"].find((r) => !taken.has(r));
  const { data: klub } = await svc.from("klub").insert({ name: `Klub Sementara Sandi ${stamp}`, region: region, registered: true }).select("id").single();
  const roles = [
    { peran: "superadmin", row: { role: "superadmin", region: null, klub_id: null }, home: "/admin" },
    { peran: "admin", row: { role: "admin", region: null, klub_id: null }, home: "/admin" },
    { peran: "cabang", row: { role: "cabang", region, klub_id: null }, home: "/admin" },
    { peran: "klub", row: { role: "klub", region: null, klub_id: klub.id }, home: "/admin/klub-saya" },
  ];
  const ids = [];
  const browser = await chromium.launch({ executablePath: process.env.BIN, headless: true });
  try {
    for (const r of roles) {
      const email = `uji-sandi-${r.peran}-${stamp}@fonijakarta.web.id`;
      const { data: u, error: ue } = await svc.auth.admin.createUser({ email, password: PW1, email_confirm: true }); if (ue) throw ue; ids.push(u.user.id);
      const { error: ie } = await svc.from("admin_users").insert({ user_id: u.user.id, ...r.row }); if (ie) throw ie;

      // "perangkat lain" yang sudah login sebelum sandi diganti
      const other = mk(); const { data: od } = await other.auth.signInWithPassword({ email, password: PW1 });

      const ctx = await browser.newContext(); const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
      await page.goto(`${BASE}/admin/login`); await page.fill("#email", email); await page.fill("#password", PW1);
      await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/admin/login"), { timeout: 20000 }), page.click('button[type="submit"]')]);
      ok(r.peran, "login dengan sandi lama", true, page.url().replace(BASE, ""));

      await page.goto(`${BASE}/admin/sandi`, { waitUntil: "domcontentloaded" }); await page.waitForSelector("#current", { timeout: 20000 });
      ok(r.peran, "halaman ganti sandi terbuka", (await page.locator("text=Ubah kata sandi").count()) > 0);
      const submit = async (cur, pw, conf) => { await page.goto(`${BASE}/admin/sandi`, { waitUntil: "domcontentloaded" }); await page.waitForSelector("#current", { timeout: 20000 }); await page.fill("#current", cur); await page.fill("#password", pw); await page.fill("#confirm", conf); await page.getByRole("button", { name: "Ubah kata sandi" }).click();
        await page.waitForFunction(() => /Kata sandi saat ini salah|tidak sama|Harus memuat|berhasil diubah|Gagal mengubah|Terlalu banyak/.test(document.body.innerText) && !document.querySelector('button[disabled][type="submit"]'), null, { timeout: 20000 }).catch(() => {});
        const t0 = Date.now(); const txt = await page.evaluate(() => document.body.innerText); timings.push(Date.now() - t0); return txt; };
      let h = await submit("salah-total-123", PW2, PW2); ok(r.peran, "sandi saat ini salah ditolak", h.includes("Kata sandi saat ini salah"));
      h = await submit(PW1, PW2, PW2 + "x"); ok(r.peran, "ulangan sandi tidak sama ditolak", h.includes("tidak sama"));
      h = await submit(PW1, "abcdefgh", "abcdefgh"); ok(r.peran, "sandi lemah (tanpa angka) ditolak", h.includes("Harus memuat angka"));
      h = await submit(PW1, PW2, PW2); ok(r.peran, "ganti sandi berhasil", h.includes("Kata sandi berhasil diubah"));

      // sesi browser ini tetap aktif dan bisa diperbarui (refresh token tidak dicabut)
      await page.goto(`${BASE}${r.home}`, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(800);
      ok(r.peran, "sesi saat ini tetap aktif", !page.url().includes("/admin/login"), page.url().replace(BASE, ""));
      const cookies = (await ctx.cookies()).filter((c) => c.name.startsWith(`sb-${ref}-auth-token`)).sort((a, b) => a.name.localeCompare(b.name));
      const raw = cookies.map((c) => c.value).join(""); const sess = JSON.parse(Buffer.from(raw.replace(/^base64-/, ""), "base64url").toString());
      const rs = await mk().auth.refreshSession({ refresh_token: sess.refresh_token }); ok(r.peran, "refresh token sesi ini masih berlaku", !rs.error, rs.error?.message);
      // perangkat lain dikeluarkan
      const ro = await other.auth.refreshSession({ refresh_token: od.session.refresh_token }); ok(r.peran, "sesi perangkat lain dicabut", Boolean(ro.error), ro.error?.message ?? "masih berlaku");
      // sandi lama tidak berlaku, sandi baru berlaku
      const l1 = await mk().auth.signInWithPassword({ email, password: PW1 }); ok(r.peran, "sandi lama tidak bisa dipakai", Boolean(l1.error));
      const c2 = mk(); const l2 = await c2.auth.signInWithPassword({ email, password: PW2 }); ok(r.peran, "sandi baru bisa dipakai", !l2.error, l2.error?.message); await c2.auth.signOut({ scope: "local" });
      // tercatat di riwayat aktivitas
      const { data: log } = await svc.from("activity_log").select("action").eq("user_id", u.user.id).eq("action", "password_change"); ok(r.peran, "tercatat di riwayat aktivitas", (log ?? []).length === 1, (log ?? []).length);
      ok(r.peran, "tanpa error klien", errs.length === 0, errs[0]);
      await ctx.close();
    }
  } catch (e) { ok("eksekusi", "-", false, e.message); }
  finally {
    await browser.close();
    for (const id of ids) { await svc.from("admin_users").delete().eq("user_id", id); await svc.auth.admin.deleteUser(id).catch(() => {}); }
    if (klub) await svc.from("klub").delete().eq("id", klub.id);
  }
  console.table(results); console.log(`${results.filter((x) => x.hasil === "LOLOS").length}/${results.length} lolos`);
})();
