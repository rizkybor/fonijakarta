"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccountScope, type AdminSession } from "@/lib/auth/admin";

type ScopedSession = Awaited<ReturnType<typeof requireAccountScope>>;
import { createServerSupabase } from "@/lib/supabase/server";
import { createAdminSupabase, generatePassword } from "@/lib/supabase/admin";
import { REGIONS } from "@/lib/regions";
import { ASSIGNABLE_ROLES } from "@/lib/auth/roles";
import { parseForm, type FormState } from "@/lib/validations/parse";

const scopeRefine = <T extends { role: string; region: string | null; klub_id: string | null }>(obj: z.ZodType<T>) =>
  obj
    .refine((d) => d.role !== "cabang" || d.region, { path: ["region"], message: "Pilih wilayah untuk pengurus cabang." })
    .refine((d) => d.role !== "klub" || d.klub_id, { path: ["klub_id"], message: "Pilih klub untuk akun klub." });

const baseFields = {
    email: z.string().trim().email("Format email tidak valid."),
    password: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z.string().min(8, "Kata sandi minimal 8 karakter.").max(72).optional(),
    ),
    role: z.enum(ASSIGNABLE_ROLES, { message: "Peran tidak diizinkan." }),
    // Field wilayah/klub hanya dirender untuk peran tertentu: tidak terkirim -> null.
    region: z.preprocess((v) => (v == null || v === "" ? null : v), z.enum(REGIONS).nullable()),
    // Bukan z.uuid(): id klub lama berpola d0000000-... bukan UUID v4 yang sah.
    klub_id: z.preprocess((v) => (v == null || v === "" ? null : v), z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "ID klub tidak valid.").nullable()),
};

const schema = scopeRefine(z.object(baseFields));
const roleSchema = scopeRefine(z.object({ role: baseFields.role, region: baseFields.region, klub_id: baseFields.klub_id }));

export type AkunInput = z.infer<typeof schema>;
export type RoleInput = z.infer<typeof roleSchema>;
export type RoleFormState = (FormState<RoleInput> & { ok?: boolean }) | undefined;
export type AkunFormState =
  | (FormState<AkunInput> & { ok?: boolean; created?: boolean; email?: string; password?: string })
  | undefined;

function friendly(message: string) {
  if (/service_role|SUPABASE_SERVICE_ROLE_KEY/i.test(message)) return message;
  if (/already|exists|registered/i.test(message)) return "Email sudah terdaftar di Auth.";
  if (/invalid/i.test(message) && /email/i.test(message)) return "Supabase menolak alamat email ini (domain tidak valid).";
  return message;
}

/**
 * Pastikan akun target boleh dikelola sesi ini (RPC can_manage_account, migrasi 5300):
 * superadmin semua; pengelola provinsi semua kecuali superadmin; cabang hanya akun klub di wilayahnya.
 * Bila migrasi 5300 belum dijalankan, hanya superadmin yang diizinkan (perilaku lama).
 */
async function assertCanManage(session: AdminSession, userId: string): Promise<string | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("can_manage_account", { p_user_id: userId });
  if (error) return session.role === "superadmin" ? null : "Jalankan migrasi 20261208005300_akun_peran_delegasi.sql terlebih dahulu.";
  return data === true ? null : "Anda tidak berwenang mengelola akun ini.";
}

/** Pengurus Cabang: hanya peran Pengurus Klub dengan klub di wilayahnya (dicek juga di assign_admin_role). */
async function assertRegionKlub(session: ScopedSession, role: string, klubId: string | null): Promise<string | null> {
  if (session.accountScope === "all") return null;
  if (role !== "klub" || !klubId) return "Pengurus Cabang hanya dapat mengelola akun Pengurus Klub.";
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("klub").select("region").eq("id", klubId).maybeSingle();
  if (!data || data.region !== session.region) return "Klub berada di luar wilayah Anda.";
  return null;
}

/**
 * Buat akun baru (user Auth + peran) atau, bila email sudah ada di Auth,
 * hanya tetapkan perannya. Kata sandi kosong = dibuat otomatis dan ditampilkan sekali.
 */
export async function createAccount(_prev: AkunFormState, formData: FormData): Promise<AkunFormState> {
  const session = await requireAccountScope();
  const { data, state } = parseForm(schema, formData);
  if (!data) return state;
  // Dicek sebelum user Auth dibuat agar tidak ada user yatim bila klub di luar wilayah.
  const outOfScope = await assertRegionKlub(session, data.role, data.klub_id);
  if (outOfScope) return { error: outOfScope };

  let admin;
  try {
    admin = createAdminSupabase();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Service role key tidak tersedia." };
  }

  const password = data.password ?? generatePassword();
  let created = false;

  const { error: createErr } = await admin.auth.admin.createUser({
    email: data.email,
    password,
    email_confirm: true,
  });
  if (createErr) {
    const exists = /already|exists|registered/i.test(createErr.message);
    if (!exists) return { error: `Gagal membuat user: ${friendly(createErr.message)}` };
  } else {
    created = true;
  }

  // Akun superadmin yang sudah ada tidak boleh diturunkan lewat form ini (dicek juga di assign_admin_role).
  const supabase = await createServerSupabase();
  const { data: accounts } = await supabase.rpc("list_admin_accounts");
  const existing = (accounts as { email: string; role: string }[] | null)?.find((a) => a.email.toLowerCase() === data.email.toLowerCase());
  if (existing?.role === "superadmin") return { error: "Akun superadmin tidak bisa diubah lewat form ini." };

  // Tetapkan peran lewat RPC yang memeriksa is_superadmin() di database.
  const { error: roleErr } = await supabase.rpc("assign_admin_role", {
    p_email: data.email,
    p_role: data.role,
    p_region: data.role === "cabang" ? data.region : null,
    p_klub_id: data.role === "klub" ? data.klub_id : null,
  });
  if (roleErr) return { error: `User ${created ? "dibuat" : "ada"}, tapi peran gagal disimpan: ${roleErr.message}` };

  revalidatePath("/admin/akun");
  return { ok: true, created, email: data.email, password: created ? password : undefined };
}

/** Reset kata sandi user. Kosong = dibuat otomatis. Mengembalikan sandi baru untuk ditampilkan sekali. */
export async function resetPassword(userId: string, newPassword?: string): Promise<{ error?: string; password?: string }> {
  const session = await requireAccountScope();
  const pw = newPassword?.trim() || generatePassword();
  if (pw.length < 8) return { error: "Kata sandi minimal 8 karakter." };
  // Sandi akun sendiri diubah lewat menu Ganti sandi kecuali superadmin.
  if (userId !== session.userId || session.role !== "superadmin") {
    const denied = userId === session.userId ? "Ganti sandi akun sendiri lewat menu Ganti sandi." : await assertCanManage(session, userId);
    if (denied) return { error: denied };
  }

  let admin;
  try {
    admin = createAdminSupabase();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Service role key tidak tersedia." };
  }

  // Pastikan target memang akun yang terdaftar di admin_users (bukan user Auth sembarang).
  const supabase = await createServerSupabase();
  const { data: target } = await supabase.from("admin_users").select("user_id").eq("user_id", userId).maybeSingle();
  if (!target) return { error: "Akun tidak ditemukan." };

  const { error } = await admin.auth.admin.updateUserById(userId, { password: pw });
  if (error) return { error: `Gagal mereset sandi: ${friendly(error.message)}` };

  if (userId === session.userId) revalidatePath("/admin/akun");
  return { password: pw };
}

export async function removeRole(userId: string): Promise<{ error?: string }> {
  const session = await requireAccountScope();
  if (userId === session.userId) return { error: "Tidak bisa mencabut akses akun sendiri." };
  const denied = await assertCanManage(session, userId);
  if (denied) return { error: denied };
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("remove_admin_role", { p_user_id: userId });
  if (error) return { error: error.message };
  revalidatePath("/admin/akun");
  return {};
}

async function findAccount(userId: string) {
  const supabase = await createServerSupabase();
  const { data } = await supabase.rpc("list_admin_accounts");
  return (data as { user_id: string; email: string; role: string }[] | null)?.find((a) => a.user_id === userId) ?? null;
}

/** Ubah peran / cakupan akun yang sudah ada. */
export async function updateAccountRole(userId: string, _prev: RoleFormState, formData: FormData): Promise<RoleFormState> {
  const session = await requireAccountScope(true); // Pengurus Cabang tidak bisa mengubah peran.
  const { data, state } = parseForm(roleSchema, formData);
  if (!data) return state;
  if (userId === session.userId) return { error: "Peran akun sendiri tidak bisa diubah." };

  const target = await findAccount(userId);
  if (!target) return { error: "Akun tidak ditemukan." };
  if (target.role === "superadmin") return { error: "Akun superadmin tidak bisa diubah lewat form ini." };
  const denied = await assertCanManage(session, userId);
  if (denied) return { error: denied };

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("assign_admin_role", {
    p_email: target.email,
    p_role: data.role,
    p_region: data.role === "cabang" ? data.region : null,
    p_klub_id: data.role === "klub" ? data.klub_id : null,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/akun");
  return { ok: true };
}

/** Hapus akun sepenuhnya dari Supabase Auth (baris admin_users ikut terhapus). */
export async function deleteAccount(userId: string): Promise<{ error?: string }> {
  const session = await requireAccountScope();
  if (userId === session.userId) return { error: "Tidak bisa menghapus akun sendiri." };
  const target = await findAccount(userId);
  if (!target) return { error: "Akun tidak ditemukan." };
  if (target.role === "superadmin") return { error: "Akun superadmin tidak bisa dihapus dari sini." };
  const denied = await assertCanManage(session, userId);
  if (denied) return { error: denied };

  let admin;
  try {
    admin = createAdminSupabase();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Service role key tidak tersedia." };
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { error: `Gagal menghapus: ${friendly(error.message)}` };
  revalidatePath("/admin/akun");
  return {};
}
