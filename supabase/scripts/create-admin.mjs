// Membuat user Supabase Auth dan mendaftarkannya sebagai admin CMS.
// Jalankan:  node --env-file=.env.local supabase/scripts/create-admin.mjs
// Butuh di .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL, ADMIN_PASSWORD
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
const role = process.env.ADMIN_ROLE || "superadmin"; // superadmin | admin

for (const [k, v] of Object.entries({ NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: serviceKey, ADMIN_EMAIL: email, ADMIN_PASSWORD: password })) {
  if (!v) { console.error(`Env ${k} belum diisi di .env.local`); process.exit(1); }
}
if (password.length < 8) { console.error("ADMIN_PASSWORD minimal 8 karakter"); process.exit(1); }

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
  // Endpoint admin Auth mewajibkan Bearer; kirim eksplisit agar key legacy (JWT) maupun sb_secret_ sama-sama diterima.
  global: { headers: { Authorization: `Bearer ${serviceKey}` } },
});

// 1) Cari user yang sudah ada, atau buat baru (auto-confirm, tanpa email verifikasi)
let userId;
const { data: list, error: listErr } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (listErr) { console.error("Gagal membaca daftar user:", listErr.message); process.exit(1); }
const existing = list.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());

if (existing) {
  userId = existing.id;
  const { error } = await supabase.auth.admin.updateUserById(userId, { password, email_confirm: true });
  if (error) { console.error("Gagal memperbarui user:", error.message); process.exit(1); }
  console.log(`User sudah ada (${email}), kata sandi diperbarui.`);
} else {
  const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) { console.error("Gagal membuat user:", error.message); process.exit(1); }
  userId = data.user.id;
  console.log(`User dibuat: ${email}`);
}

// 2) Daftarkan ke admin_users (service role melewati RLS)
const { error: adminErr } = await supabase.from("admin_users").upsert({ user_id: userId, role, region: null, klub_id: null }, { onConflict: "user_id" });
if (adminErr) { console.error("Gagal mendaftarkan admin:", adminErr.message); process.exit(1); }

console.log(`Terdaftar sebagai ${role}. Login di /admin/login dengan ADMIN_EMAIL dan ADMIN_PASSWORD dari .env.local.`);
