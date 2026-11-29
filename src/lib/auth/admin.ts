import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Role } from "./roles";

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
  /** Pengajuan menunggu sesuai cakupan (0 untuk role klub). */
  pendingCount: number;
};

type Profile = { role: Role; region: string | null; klub_id: string | null; klub_name: string | null; pending_count: number };

/**
 * Data Access Layer: sesi akun admin (semua level), atau null bila
 * belum login / tidak terdaftar di admin_users. Di-cache per request.
 * Verifikasi user (Auth) dan profil peran (RPC) berjalan paralel: 1 round trip, bukan 3-4.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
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
  if (!profile) return null;

  return {
    userId: user.id,
    email: user.email ?? "",
    role: profile.role,
    region: profile.region ?? null,
    klubId: profile.klub_id ?? null,
    klubName: profile.klub_name ?? null,
    pendingCount: Number(profile.pending_count ?? 0),
  };
});

/** Wajib login sebagai akun admin level apa pun. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login?error=forbidden");
  return session;
}

/** Wajib salah satu peran. Peran lain diarahkan ke dashboard dengan pesan. */
export async function requireRole(...roles: Role[]): Promise<AdminSession> {
  const session = await requireAdmin();
  if (!roles.includes(session.role)) redirect("/admin?forbidden=1");
  return session;
}

export const isProv = (s: AdminSession) => s.role === "superadmin" || s.role === "admin";

/** Wilayah yang boleh dikelola; null = semua wilayah. */
export const regionScope = (s: AdminSession): string | null => (s.role === "cabang" ? s.region : null);

/** Lempar ke dashboard bila cabang mencoba mengakses data wilayah lain. */
export function assertRegion(s: AdminSession, region: string | null | undefined) {
  const scope = regionScope(s);
  if (scope && region !== scope) redirect("/admin?forbidden=1");
}
