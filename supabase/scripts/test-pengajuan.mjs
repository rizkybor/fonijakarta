// Uji alur Pengajuan + lampiran + notifikasi di Supabase produksi dengan akun percobaan (dihapus di akhir).
//   BASE_URL=http://localhost:3005 node --env-file=.env.local supabase/scripts/test-pengajuan.mjs
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BASE = process.env.BASE_URL || "http://localhost:3005";
const ref = new URL(url).hostname.split(".")[0];
const admin = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${svc}` } } });
const mk = () => createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
const results = []; const ok = (uji, pass, info = "") => { results.push({ uji, hasil: pass ? "LOLOS" : "GAGAL", info: String(info).slice(0, 70) }); if (!pass) process.exitCode = 1; };
const cookieFor = (s) => { const raw = "base64-" + Buffer.from(JSON.stringify(s)).toString("base64url"); const ch = raw.match(/.{1,3180}/g); return ch.length === 1 ? `sb-${ref}-auth-token=${raw}` : ch.map((c, i) => `sb-${ref}-auth-token.${i}=${c}`).join("; "); };
const get = async (cookie, path) => { const r = await fetch(BASE + path, { headers: { cookie }, redirect: "manual" }); return { status: r.status, html: r.status === 200 ? await r.text() : "" }; };

const sa = mk();
const { error: saErr, data: saLogin } = await sa.auth.signInWithPassword({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
if (saErr) { console.error("login superadmin gagal:", saErr.message); process.exit(1); }
const { error: tableErr } = await sa.from("submissions").select("id", { head: true, count: "exact" });
if (tableErr) { console.log("Migrasi 1200 belum dijalankan di produksi (tabel submissions tidak ada). Jalankan migrasi lalu ulangi."); process.exit(2); }

const { data: klubs } = await sa.from("klub").select("id, name, region");
const { data: __accs } = await sa.rpc("list_admin_accounts");
const __taken = new Set((__accs ?? []).filter((a) => a.role === "cabang").map((a) => a.region));
const R1 = ["Jakarta Pusat", "Jakarta Utara", "Jakarta Barat", "Jakarta Selatan", "Jakarta Timur", "Kepulauan Seribu"].find((r) => !__taken.has(r));
if (!R1) { console.error("Uji butuh wilayah tanpa akun Pengurus Cabang."); process.exit(1); }
// Klub sementara tanpa akun di wilayah uji (dihapus otomatis)
const __svc = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` } } });
const { data: klubPusat } = await __svc.from("klub").insert({ name: `Klub Sementara Pengajuan ${Date.now().toString(36)}`, region: R1, registered: true }).select("id, name, region").single();
process.on("beforeExit", async () => { if (!klubPusat.__done) { klubPusat.__done = true; await __svc.from("admin_users").delete().eq("klub_id", klubPusat.id); await __svc.from("klub").delete().eq("id", klubPusat.id); } });
const stamp = Date.now().toString(36), DOMAIN = process.env.TEST_DOMAIN || "fonijakarta.web.id", PW = `Uji-${stamp}-Aa1`;
const acc = { klub: `uji-klub-${stamp}@${DOMAIN}`, cabang: `uji-cab-${stamp}@${DOMAIN}`, admin: `uji-adm-${stamp}@${DOMAIN}` };
const ids = {}; let subId = null, folder = null;
try {
  for (const [role, email] of Object.entries(acc)) {
    const { data } = await admin.auth.admin.createUser({ email, password: PW, email_confirm: true }); ids[role] = data.user.id;
    await sa.rpc("assign_admin_role", { p_email: email, p_role: role, p_region: role === "cabang" ? R1 : null, p_klub_id: role === "klub" ? klubPusat.id : null });
  }
  const login = async (role) => { const c = mk(); const { data } = await c.auth.signInWithPassword({ email: acc[role], password: PW }); return { c, cookie: cookieFor(data.session), uid: data.user.id }; };
  const K = await login("klub"), C = await login("cabang"), ADM = await login("admin");

  // --- unggah lampiran (1 file OK, 1 file > 1,5 MB ditolak, 1 tipe salah ditolak) ---
  folder = crypto.randomUUID();
  const pdf = Buffer.from("%PDF-1.4\n% uji\n", "utf8");
  const { error: up1 } = await K.c.storage.from("dokumen").upload(`pengajuan/${folder}/${crypto.randomUUID()}.pdf`, pdf, { contentType: "application/pdf" });
  ok("klub unggah PDF kecil", !up1, up1?.message ?? "");
  const big = Buffer.alloc(1.6 * 1024 * 1024, 1);
  const { error: up2 } = await K.c.storage.from("dokumen").upload(`pengajuan/${folder}/${crypto.randomUUID()}.pdf`, big, { contentType: "application/pdf" });
  ok("unggah 1,6 MB ditolak server", Boolean(up2), up2?.message ?? "");
  const { error: up3 } = await K.c.storage.from("dokumen").upload(`pengajuan/${folder}/${crypto.randomUUID()}.exe`, pdf, { contentType: "application/octet-stream" });
  ok("unggah .exe ditolak", Boolean(up3));
  const { data: listed } = await K.c.storage.from("dokumen").list(`pengajuan/${folder}`);
  ok("hanya 1 objek tersimpan di folder", (listed ?? []).length === 1, String((listed ?? []).length));
  if (!listed?.length) throw new Error("Unggahan tidak tersimpan di storage; periksa policy bucket dokumen.");
  const filePath = `pengajuan/${folder}/${listed[0].name}`;

  // --- klub ajukan ---
  const { data: sub, error: subErr } = await K.c.from("submissions").insert({
    type: "event_proposal", title: `Latihan Bersama ${stamp}`, description: "Uraian pengajuan percobaan yang cukup panjang.", data: { event_kind: "Latihan bersama", starts_on: "2026-12-20", location: "Monas", participants: 40, pic_name: "Uji", pic_phone: "0800" },
    folder, submitted_by: K.uid, submitter_role: "klub", klub_id: klubPusat.id, region: R1, target_level: "cabang",
  }).select("id").single();
  ok("klub kirim pengajuan", !subErr, subErr?.message ?? ""); subId = sub?.id;
  const { error: fErr } = await K.c.from("submission_files").insert({ submission_id: subId, path: filePath, name: "proposal.pdf", size: pdf.length, mime: "application/pdf" });
  ok("klub catat lampiran", !fErr, fErr?.message ?? "");

  // --- notifikasi & akses ---
  const { data: nC } = await C.c.from("notifications").select("title, href").order("created_at", { ascending: false }).limit(1);
  ok("cabang dapat notifikasi pengajuan baru", nC?.[0]?.title?.includes(`Latihan Bersama ${stamp}`) && nC[0].href === `/admin/pengajuan/${subId}`, nC?.[0]?.title ?? "");
  const { data: nA } = await ADM.c.from("notifications").select("id").eq("href", `/admin/pengajuan/${subId}`);
  ok("admin provinsi tidak dapat notifikasi (target cabang)", (nA ?? []).length === 0);
  const { data: seenAdm } = await ADM.c.from("submissions").select("id").eq("id", subId);
  ok("admin provinsi tetap bisa melihat pengajuan", (seenAdm ?? []).length === 1);
  const { data: signed, error: sErr } = await C.c.storage.from("dokumen").createSignedUrl(filePath, 60);
  ok("cabang bisa membuat tautan unduh lampiran", !sErr && Boolean(signed?.signedUrl), sErr?.message ?? "");
  const { error: sErr2 } = await ADM.c.storage.from("dokumen").createSignedUrl(filePath, 60);
  ok("admin provinsi bisa unduh (peninjau tingkat atas)", !sErr2, sErr2?.message ?? "");

  // --- halaman ---
  const hK = await get(K.cookie, `/admin/pengajuan/${subId}`); ok("halaman detail (klub)", hK.status === 200 && hK.html.includes(`Latihan Bersama ${stamp}`) && hK.html.includes("proposal.pdf") && !hK.html.includes("Tinjauan"));
  const hC = await get(C.cookie, `/admin/pengajuan/${subId}`); ok("halaman detail (cabang) ada kotak Tinjauan", hC.status === 200 && hC.html.includes("Tinjauan") && hC.html.includes("Minta perbaikan"));
  const hN = await get(C.cookie, "/admin/notifikasi"); ok("halaman notifikasi cabang", hN.status === 200 && hN.html.includes(`Latihan Bersama ${stamp}`));
  const hShell = await get(C.cookie, "/admin"); ok("badge notifikasi di topbar", /aria-label="Notifikasi, \d+ belum dibaca"/.test(hShell.html));
  const hL = await get(ADM.cookie, "/admin/pengajuan"); ok("daftar pengajuan (admin)", hL.status === 200 && hL.html.includes(`Latihan Bersama ${stamp}`));

  // --- revisi -> ajukan ulang -> setujui ---
  const { error: r1 } = await C.c.rpc("review_submission", { p_id: subId, p_decision: "revision", p_note: "" });
  ok("minta perbaikan tanpa catatan ditolak", Boolean(r1));
  const { data: r2 } = await C.c.rpc("review_submission", { p_id: subId, p_decision: "revision", p_note: "Lengkapi anggaran" });
  ok("cabang minta perbaikan", r2?.status === "revision");
  const { data: nK } = await K.c.from("notifications").select("title, kind").order("created_at", { ascending: false }).limit(1);
  ok("klub dapat notifikasi perlu perbaikan", nK?.[0]?.title?.startsWith("Perlu perbaikan"), nK?.[0]?.title ?? "");
  const { error: e3 } = await K.c.from("submissions").update({ status: "pending", submitted_at: new Date().toISOString(), data: { budget: 500000 } }).eq("id", subId);
  ok("klub ajukan ulang", !e3, e3?.message ?? "");
  const { error: e4 } = await K.c.from("submissions").update({ status: "approved" }).eq("id", subId);
  const { data: chk } = await K.c.from("submissions").select("status").eq("id", subId).single();
  ok("klub tidak bisa menyetujui sendiri", Boolean(e4) || chk.status !== "approved");
  const { data: r3 } = await C.c.rpc("review_submission", { p_id: subId, p_decision: "approved", p_note: "Disetujui" });
  ok("cabang setujui", r3?.status === "approved");
  const { data: nK2 } = await K.c.from("notifications").select("title, kind").order("created_at", { ascending: false }).limit(1);
  ok("klub dapat notifikasi disetujui", nK2?.[0]?.kind === "success");
  const { error: e5 } = await K.c.from("submissions").delete().eq("id", subId);
  const { data: still } = await sa.from("submissions").select("id").eq("id", subId);
  ok("pengajuan yang diputus tidak bisa dihapus pengaju", (still ?? []).length === 1, e5?.message ?? "");
  const { error: e6 } = await K.c.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", K.uid);
  ok("tandai notifikasi dibaca", !e6);

  // --- cabang ajukan ke provinsi ---
  const f2 = crypto.randomUUID();
  const { data: sub2, error: s2e } = await C.c.from("submissions").insert({ type: "map_proposal", title: `Peta Baru ${stamp}`, description: "Uraian pengajuan peta percobaan.", data: { area_name: "Uji", map_kind: "Peta baru", mapper_name: "Uji" }, folder: f2, submitted_by: C.uid, submitter_role: "cabang", region: R1, target_level: "provinsi" }).select("id").single();
  ok("cabang kirim pengajuan ke provinsi", !s2e, s2e?.message ?? "");
  const { data: nA2 } = await ADM.c.from("notifications").select("id").eq("href", `/admin/pengajuan/${sub2?.id}`);
  const { data: nS2 } = await sa.from("notifications").select("id").eq("href", `/admin/pengajuan/${sub2?.id}`);
  ok("admin & superadmin dapat notifikasi", (nA2 ?? []).length === 1 && (nS2 ?? []).length === 1);
  const { error: r4 } = await C.c.rpc("review_submission", { p_id: sub2.id, p_decision: "approved" });
  ok("cabang tidak bisa meninjau pengajuannya sendiri", Boolean(r4));
  const { data: r5 } = await ADM.c.rpc("review_submission", { p_id: sub2.id, p_decision: "rejected", p_note: "Belum prioritas" });
  ok("admin provinsi tolak", r5?.status === "rejected");
  for (const s of [K, C, ADM]) await s.c.auth.signOut().catch(() => {});
  await sa.from("submissions").delete().in("id", [subId, sub2?.id].filter(Boolean));
} finally {
  for (const id of Object.values(ids)) await admin.auth.admin.deleteUser(id).catch(() => {});
  if (folder) { const { data: objs } = await admin.storage.from("dokumen").list(`pengajuan/${folder}`); if (objs?.length) await admin.storage.from("dokumen").remove(objs.map((o) => `pengajuan/${folder}/${o.name}`)); }
  try { await sa.from("notifications").delete().eq("user_id", saLogin.user.id).like("title", "%" + stamp + "%"); } catch {}
  await sa.auth.signOut().catch(() => {});
}
console.table(results);
