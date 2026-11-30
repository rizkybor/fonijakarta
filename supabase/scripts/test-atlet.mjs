// Uji Rekap atlet berjenjang (perlu migrasi 1900 di Supabase produksi + server `next start` lokal).
//   BASE_URL=http://localhost:3005 node --env-file=.env.local supabase/scripts/test-atlet.mjs
import { createClient } from "@supabase/supabase-js";
import { PDFDocument } from "pdf-lib";
import { unzipSync } from "fflate";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BASE = process.env.BASE_URL || "http://localhost:3005";
const ref = new URL(url).hostname.split(".")[0];
const admin = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${svc}` } } });
const mk = () => createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
const results = [];
const ok = (peran, uji, pass, info = "") => { results.push({ peran, uji, hasil: pass ? "LOLOS" : "GAGAL", info: String(info).slice(0, 70) }); if (!pass) process.exitCode = 1; };
const cookieFor = (s) => { const raw = "base64-" + Buffer.from(JSON.stringify(s)).toString("base64url"); const ch = raw.match(/.{1,3180}/g); return ch.length === 1 ? `sb-${ref}-auth-token=${raw}` : ch.map((c, i) => `sb-${ref}-auth-token.${i}=${c}`).join("; "); };
const get = async (cookie, path) => { const r = await fetch(BASE + path, { headers: { cookie }, redirect: "manual" }); const html = r.status === 200 ? await r.text() : ""; return { status: r.status, html, redirected: /__next-page-redirect|Halaman itu tidak tersedia/.test(html) || r.status === 307, notFound: r.status === 404 || /Halaman tidak ditemukan/.test(html) }; };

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
const probe = await sa.from("athlete_recap").select("id").limit(1);
if (probe.error) { console.error("Migrasi 1900 belum dijalankan:", probe.error.message); process.exit(1); }

const { data: klubs } = await sa.from("klub").select("id, name, region");
const klubPusat = klubs.find((k) => k.region === R1), klubSelatan = klubs.find((k) => k.region === R2);
const stamp = Date.now().toString(36), DOMAIN = process.env.TEST_DOMAIN || "fonijakarta.web.id", PW = `Uji-${stamp}-Aa1`;
const __tempAthletes = [];
async function ensureAthlete(klub, label) {
  const { data } = await sa.from("athletes").select("id, name").eq("klub_id", klub.id).limit(1).maybeSingle();
  if (data) return data;
  const { data: created } = await admin.from("athletes").insert({ klub_id: klub.id, name: `Atlet Sementara ${label} ${stamp}`, gender: "L", class: "M21" }).select("id, name").single();
  __tempAthletes.push(created.id); return created;
}
const atlPusat = await ensureAthlete(klubPusat, "A"), atlSelatan = await ensureAthlete(klubSelatan, "B");
// Uji unduh massal butuh minimal 2 atlet di klub R1 dan 1 SDM di wilayah R1 (data sementara bila kosong)
{ const { count } = await sa.from("athletes").select("id", { count: "exact", head: true }).eq("klub_id", klubPusat.id);
  if ((count ?? 0) < 2) { const { data: x } = await admin.from("athletes").insert({ klub_id: klubPusat.id, name: `Atlet Sementara A2 ${stamp}`, gender: "P", class: "W21" }).select("id").single(); __tempAthletes.push(x.id); } }
const __tempSdm = [];
{ const { count } = await sa.from("sdm_tersertifikasi").select("id", { count: "exact", head: true }).eq("region", R1);
  if (!count) { const { data: x } = await admin.from("sdm_tersertifikasi").insert({ name: `SDM Sementara ${stamp}`, region: R1, role: "mapper", phone: "0800", club: "Uji" }).select("id").single(); __tempSdm.push(x.id); } }
process.on("beforeExit", async () => { for (const id of __tempSdm.splice(0)) await admin.from("sdm_tersertifikasi").delete().eq("id", id); });
process.on("beforeExit", async () => { for (const id of __tempAthletes.splice(0)) await admin.from("athletes").delete().eq("id", id); });
const accounts = {
  superadmin: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
  admin: { email: `uji-atl-admin-${stamp}@${DOMAIN}`, role: "admin" },
  cabang: { email: `uji-atl-cab-${stamp}@${DOMAIN}`, role: "cabang", region: R1 },
  klub: { email: `uji-atl-klub-${stamp}@${DOMAIN}`, role: "klub", klub_id: klubPusat.id },
};
const ids = [], sessions = {};
try {
  for (const [peran, a] of Object.entries(accounts)) {
    if (peran !== "superadmin") {
      const { data, error } = await admin.auth.admin.createUser({ email: a.email, password: PW, email_confirm: true }); if (error) throw error; ids.push(data.user.id);
      const { error: e } = await sa.rpc("assign_admin_role", { p_email: a.email, p_role: a.role, p_region: a.region ?? null, p_klub_id: a.klub_id ?? null }); if (e) throw e; a.password = PW;
    }
    const c = mk(); const { data, error } = await c.auth.signInWithPassword({ email: a.email, password: a.password }); if (error) throw error;
    sessions[peran] = { c, cookie: cookieFor(data.session) };
  }
  // superadmin isi data diri atlet Pusat & Selatan
  const phoneP = `0811${stamp}`, phoneS = `0812${stamp}`;
  const up = await sa.from("athlete_profiles").upsert([{ athlete_id: atlPusat.id, phone: phoneP, birth_date: "2008-05-05", si_card: `SI${stamp}` }, { athlete_id: atlSelatan.id, phone: phoneS }]);
  ok("superadmin", "isi data diri atlet", !up.error, up.error?.message);

  for (const peran of ["superadmin", "admin", "cabang", "klub"]) {
    const list = await get(sessions[peran].cookie, "/admin/atlet");
    ok(peran, "buka /admin/atlet", list.status === 200 && !list.redirected && list.html.includes("Rekap atlet") && list.html.includes("Total atlet"));
    const seesPusat = list.html.includes(atlPusat.name), seesSelatan = list.html.includes(atlSelatan.name);
    if (peran === "cabang") ok(peran, `daftar hanya wilayah ${R1}`, seesPusat && !seesSelatan);
    if (peran === "klub") ok(peran, "daftar hanya klub sendiri", seesPusat && !seesSelatan && !list.html.includes('name="klub"'));
    if (peran === "admin" || peran === "superadmin") ok(peran, "daftar semua wilayah", seesPusat && seesSelatan);
    const det = await get(sessions[peran].cookie, `/admin/atlet/${atlPusat.id}`);
    ok(peran, "detail atlet Pusat + data diri", det.status === 200 && det.html.includes(atlPusat.name) && det.html.includes(phoneP) && det.html.includes("Riwayat delegasi"));
    const other = await get(sessions[peran].cookie, `/admin/atlet/${atlSelatan.id}`);
    if (peran === "cabang" || peran === "klub") ok(peran, "detail atlet wilayah lain ditolak", other.notFound || other.redirected);
    else ok(peran, "detail atlet Selatan + data diri", other.status === 200 && other.html.includes(phoneS));
  }
  // RLS langsung: klub & cabang tidak bisa baca profil wilayah lain lewat view
  const viaCab = await sessions.cabang.c.from("athlete_recap").select("phone").eq("id", atlSelatan.id).maybeSingle();
  ok("cabang", "view: phone wilayah lain NULL", !viaCab.error && (viaCab.data === null || viaCab.data.phone === null));
  const viaKlub = await sessions.klub.c.from("athlete_profiles").select("phone").eq("athlete_id", atlSelatan.id);
  ok("klub", "RLS: profil atlet lain tidak terbaca", !viaKlub.error && viaKlub.data.length === 0);
  // filter & sort
  const f = await get(sessions.superadmin.cookie, `/admin/atlet?q=SI${stamp}`); ok("superadmin", "filter q SI card", f.html.includes(atlPusat.name) && !f.html.includes(atlSelatan.name));
  const s1 = await get(sessions.superadmin.cookie, `/admin/atlet?sort=age&dir=asc`); ok("superadmin", "sort usia", s1.status === 200 && !s1.html.includes("Gagal memuat"));
  const { data: sys } = await sa.from("point_systems").select("id").eq("is_active", true).limit(1).maybeSingle();
  if (sys) { const s2 = await get(sessions.superadmin.cookie, `/admin/atlet?sort=points:${sys.id}&dir=desc`); ok("superadmin", "sort poin per sistem", s2.status === 200 && !s2.html.includes("Gagal memuat")); }
  const s3 = await get(sessions.superadmin.cookie, `/admin/atlet?region=${encodeURIComponent(R2)}&gender=L&status=active`); ok("superadmin", "filter wilayah+gender+status", s3.status === 200 && !s3.html.includes(atlPusat.name));
  // ID Card PDF (butuh migrasi 2000: member_no)
  const hasMember = !(await sa.from("athletes").select("member_no").limit(1)).error;
  if (hasMember) {
    const pdf = async (cookie, path) => { const r = await fetch(BASE + path, { headers: { cookie } }); const buf = Buffer.from(await r.arrayBuffer()); return { status: r.status, type: r.headers.get("content-type") ?? "", size: buf.length, isPdf: buf.subarray(0, 5).toString() === "%PDF-" }; };
    for (const peran of ["klub", "cabang", "admin"]) {
      const c = await pdf(sessions[peran].cookie, `/admin/atlet/${atlPusat.id}/kartu`);
      ok(peran, "unduh FIDI atlet (PDF kecil)", c.status === 200 && c.isPdf && c.size < 250_000, `${c.status} ${c.type} ${c.size}B`);
    }
    const other = await pdf(sessions.cabang.cookie, `/admin/atlet/${atlSelatan.id}/kartu`); ok("cabang", "FIDI atlet wilayah lain ditolak", other.status === 404);
    const { data: sdmRow } = await sa.from("sdm_tersertifikasi").select("id, region").eq("region", R1).limit(1).maybeSingle();
    if (sdmRow) { const sc = await pdf(sessions.cabang.cookie, `/admin/sdm/${sdmRow.id}/kartu`); ok("cabang", "unduh FIDI SDM", sc.status === 200 && sc.isPdf && sc.size < 250_000, `${sc.status} ${sc.size}B`); }
    // batch: ZIP & PDF gabungan
    const isZip = (b) => b.subarray(0, 2).toString() === "PK";
    const fetchBin = async (cookie, path) => { const r = await fetch(BASE + path, { headers: { cookie } }); const buf = Buffer.from(await r.arrayBuffer()); return { status: r.status, buf, type: r.headers.get("content-type") ?? "", disp: r.headers.get("content-disposition") ?? "" }; };
    const { data: two } = await sa.from("athletes").select("id").eq("klub_id", klubPusat.id).limit(2);
    const z = await fetchBin(sessions.cabang.cookie, `/admin/atlet/kartu?ids=${two.map((x) => x.id).join(",")}&mode=zip`);
    const entries = z.status === 200 && isZip(z.buf) ? Object.keys(unzipSync(new Uint8Array(z.buf))) : [];
    ok("cabang", "unduh ZIP beberapa atlet (nama file otomatis)", entries.length === 2 && entries.every((n) => new RegExp(`^${R1}/[^/]+/FIDI-A-[PUBSTK]-\\d{5} - .+\\.pdf$`).test(n)) && /FIDI-Atlet-.*\.zip/.test(z.disp), `${z.status} ${entries[0] ?? z.disp}`);
    const m = await fetchBin(sessions.klub.cookie, `/admin/atlet/kartu?klub=${klubPusat.id}&mode=pdf`);
    const pages = m.status === 200 ? (await PDFDocument.load(new Uint8Array(m.buf))).getPageCount() : 0;
    ok("klub", "unduh 1 PDF gabungan semua atlet klub (2 halaman per atlet)", m.status === 200 && pages >= 4 && pages % 2 === 0, `${m.status} ${pages} halaman, ${m.buf.length}B`);
    const zo = await fetchBin(sessions.klub.cookie, `/admin/atlet/kartu?klub=${klubSelatan.id}&mode=zip`); ok("klub", "batch klub lain ditolak", zo.status === 404);
    const zs = await fetchBin(sessions.cabang.cookie, `/admin/sdm/kartu?region=${encodeURIComponent(R1)}&mode=zip`); ok("cabang", "unduh ZIP semua SDM wilayah", zs.status === 200 && isZip(zs.buf), `${zs.status}`);
    const zs2 = await fetchBin(sessions.cabang.cookie, `/admin/sdm/kartu?region=${encodeURIComponent(R2)}&mode=zip`); ok("cabang", "batch SDM wilayah lain ditolak", zs2.status === 404);
    const { data: mn } = await sa.from("athletes").select("member_no").eq("id", atlPusat.id).single();
    ok("sistem", "nomor FIDI per wilayah (FIDI-A-<wilayah>-xxxxx)", /^FIDI-A-[PUBSTK]-\d{5}$/.test(mn.member_no ?? ""), mn.member_no);
    const v = await fetch(`${BASE}/verifikasi/${mn.member_no}`); const vh = await v.text(); ok("publik", "halaman verifikasi kartu", v.status === 200 && vh.includes(atlPusat.name) && vh.includes("FIDI terdaftar"));
    const v2 = await fetch(`${BASE}/verifikasi/FIDI-A-P-99999`); ok("publik", "verifikasi nomor tidak ada", (await v2.text()).includes("tidak ditemukan"));
  } else ok("sistem", "ID Card dilewati (migrasi 2000 belum ada)", true);

  // anon tidak bisa baca view
  const an = await mk().from("athlete_recap").select("id").limit(1); ok("anon", "view ditolak", Boolean(an.error));
  // klub ajukan ubah dengan data diri -> disetujui cabang -> profil tersimpan
  const cr = await sessions.klub.c.from("change_requests").insert({ klub_id: klubPusat.id, requested_by: (await sessions.klub.c.auth.getUser()).data.user.id, type: "athlete_update", target_id: atlPusat.id, payload: { name: atlPusat.name, gender: "L", class: "M21", photo: "", status: "active", points: {}, profile: { phone: `0899${stamp}`, birth_date: "2009-01-02" } } }).select("id").single();
  ok("klub", "ajukan ubah atlet + data diri", !cr.error, cr.error?.message);
  if (cr.data) {
    const rv = await sessions.cabang.c.rpc("review_change_request", { p_id: cr.data.id, p_approve: true, p_note: "uji" });
    ok("cabang", "setujui pengajuan", !rv.error, rv.error?.message);
    const chk = await sa.from("athlete_profiles").select("phone").eq("athlete_id", atlPusat.id).single();
    ok("sistem", "profil diterapkan dari pengajuan", chk.data?.phone === `0899${stamp}`);
    if (hasMember) {
      const hist = await sa.from("status_history").select("status").eq("entity", "change_requests").eq("entity_id", cr.data.id).order("id");
      ok("sistem", "pelacakan status tercatat (pending > approved)", !hist.error && hist.data.map((h) => h.status).join(">") === "pending>approved", hist.error?.message ?? hist.data?.map((h) => h.status).join(">"));
      const det = await get(sessions.klub.cookie, `/admin/atlet/${atlPusat.id}`);
      ok("klub", "detail menampilkan linimasa & WIB", det.html.includes("Disetujui") && det.html.includes("WIB") && det.html.includes("Dibuat"));
    }
    await admin.from("change_requests").delete().eq("id", cr.data.id);
  }
} catch (e) { ok("eksekusi", "-", false, e.message); }
finally {
  await admin.from("athlete_profiles").delete().in("athlete_id", [atlPusat.id, atlSelatan.id]);
  for (const s of Object.values(sessions)) await s.c.auth.signOut().catch(() => {});
  for (const id of ids) await admin.auth.admin.deleteUser(id).catch(() => {});
}
console.table(results); console.log(`${results.filter((r) => r.hasil === "LOLOS").length}/${results.length} lolos`);
