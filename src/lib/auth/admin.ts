import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Role } from "./roles";
import { DEFAULT_PERMISSIONS, PERMISSION_KEYS, type ConfigurableRole, type PermissionKey } from "./permissions";

export type AdminSession = {
  userId: string;
  email: string;
  role: Role;
  /** Hanya untuk role cabang. */
  region: string | null;
  /** Hanya untuk role klub. */
  klubId: string | null;
  /** Nama klub untuk role klub. */
  klubName: string | null;
  /** Pengajuan atlet menunggu sesuai cakupan (0 untuk role klub). */
  pendingCount: number;
  /** Pengajuan umum menunggu ditinjau sesuai cakupan. */
  submissionCount: number;
  /** Notifikasi belum dibaca. */
  unreadCount: number;
  /** Laporan terkirim yang menunggu tinjauan saya. */
  reportCount: number;
  /** Hak akses modul (superadmin: semua). Sumber: role_permissions. */
  permissions: PermissionKey[];
};

type Profile = { role: Role; region: string | null; klub_id: string | null; klub_name: string | null; pending_count: number; submission_count?: number; unread_count?: number; report_count?: number; permissions?: string[] };

/**
 * Data Access Layer: sesi akun admin (semua level), atau null bila
 * belum login / tidak terdaftar di admin_users. Di-cache per request.
 * Verifikasi user (Auth) dan profil peran (RPC) berjalan paralel: 1 round trip, bukan 3-4.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null | "not-admin"> => {
  const supabase = await createServerSupabase();
  const [{ data: { user } }, rpc] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("my_admin_profile"),
  ]);
  if (!user) return null;

  let profile = (rpc.data ?? null) as Profile | null;
  if (rpc.error) {
    // Fallback bila migrasi 0900 belum dijalankan.
    const { data } = await supabase.from("admin_users").select("role, region, klub_id").eq("user_id", user.id).maybeSingle();
    profile = data ? { ...(data as Omit<Profile, "klub_name" | "pending_count">), klub_name: null, pending_count: 0 } : null;
  }
  if (!profile) return "not-admin";

  return {
    userId: user.id,
    email: user.email ?? "",
    role: profile.role,
    region: profile.region ?? null,
    klubId: profile.klub_id ?? null,
    klubName: profile.klub_name ?? null,
    pendingCount: Number(profile.pending_count ?? 0),
    submissionCount: Number(profile.submission_count ?? 0),
    unreadCount: Number(profile.unread_count ?? 0),
    reportCount: Number(profile.report_count ?? 0),
    permissions: profile.role === "superadmin"
      ? [...PERMISSION_KEYS]
      // Bila migrasi 1800 belum dijalankan (tidak ada field permissions), pakai bawaan sistem.
      : profile.permissions ? profile.permissions.filter((k): k is PermissionKey => (PERMISSION_KEYS as string[]).includes(k)) : [...DEFAULT_PERMISSIONS[profile.role as ConfigurableRole]],
  };
});

/** Wajib login sebagai akun admin level apa pun. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  // Login tapi tidak terdaftar: keluar dulu (hapus cookie) agar proxy tidak memantulkan balik ke /admin.
  if (session === "not-admin") redirect("/admin/logout?reason=forbidden");
  // Tidak ada user walau cookie ada (sesi dicabut/basi): bersihkan cookie lewat /admin/logout agar tidak loop.
  if (!session) redirect("/admin/logout");
  return session;
}

/** Wajib salah satu peran. Peran lain diarahkan ke dashboard dengan pesan. */
export async function requireRole(...roles: Role[]): Promise<AdminSession> {
  const session = await requireAdmin();
  if (!roles.includes(session.role)) redirect("/admin?forbidden=1");
  return session;
}

export const hasPermission = (s: AdminSession, key: PermissionKey) => s.role === "superadmin" || s.permissions.includes(key);

/** Wajib memiliki hak akses tertentu (diatur superadmin di menu Peran & hak). */
export async function requirePermission(...keys: PermissionKey[]): Promise<AdminSession> {
  const session = await requireAdmin();
  if (!keys.some((k) => hasPermission(session, k))) redirect("/admin?forbidden=1");
  return session;
}

export const isProv = (s: AdminSession) => s.role === "superadmin" || s.role === "admin";

/**
 * Cakupan menu Akun (sama dengan can_manage_accounts()/list_admin_accounts() di migrasi 5300):
 *  "all"    = superadmin, atau Pengurus Provinsi dengan hak akun.manage (semua akun kecuali superadmin)
 *  "region" = Pengurus Cabang dengan hak akun.manage (hanya akun Pengurus Klub di wilayahnya: buat, reset sandi, cabut, hapus; tanpa ubah peran)
 *  null     = tidak berwenang
 */
export type AccountScope = "all" | "region" | null;
export function accountScope(s: AdminSession): AccountScope {
  if (s.role === "superadmin") return "all";
  if (!s.permissions.includes("akun.manage")) return null;
  if (s.role === "admin" || s.role === "humas" || s.role === "bendahara") return "all";
  if (s.role === "cabang" && s.region) return "region";
  return null;
}

/** Wajib boleh membuka menu Akun; `full` = hanya cakupan "all" (mis. ubah peran). */
export async function requireAccountScope(full = false): Promise<AdminSession & { accountScope: "all" | "region" }> {
  const session = await requireAdmin();
  const scope = accountScope(session);
  if (!scope || (full && scope !== "all")) redirect("/admin?forbidden=1");
  return { ...session, accountScope: scope };
}

/** Boleh membuka menu Peran & hak: superadmin, atau Pengurus Provinsi dengan hak peran.manage. */
export const canManageRoles = (s: AdminSession) =>
  s.role === "superadmin" || ((s.role === "admin" || s.role === "humas" || s.role === "bendahara") && s.permissions.includes("peran.manage"));

/** Wilayah yang boleh dikelola; null = semua wilayah. */
export const regionScope = (s: AdminSession): string | null => (s.role === "cabang" ? s.region : null);

/**
 * Pengurus Cabang hanya boleh mengubah/menghapus data yang dibuatnya sendiri (created_by).
 * Provinsi selalu boleh. Data lama tanpa created_by dianggap bukan milik cabang.
 */
export const canManageRow = (s: AdminSession, createdBy: string | null | undefined) =>
  s.role !== "cabang" || (Boolean(createdBy) && createdBy === s.userId);

/** Lempar ke dashboard bila cabang mencoba mengubah data yang bukan buatannya. */
export function assertOwner(s: AdminSession, createdBy: string | null | undefined) {
  if (!canManageRow(s, createdBy)) redirect("/admin?forbidden=2");
}

/** Lempar ke dashboard bila cabang mencoba mengakses data wilayah lain. */
export function assertRegion(s: AdminSession, region: string | null | undefined) {
  const scope = regionScope(s);
  if (scope && region !== scope) redirect("/admin?forbidden=1");
}
