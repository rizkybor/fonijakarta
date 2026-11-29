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
};

/**
 * Data Access Layer: sesi akun admin (semua level), atau null bila
 * belum login / tidak terdaftar di admin_users. Di-cache per request.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: admin } = await supabase
    .from("admin_users")
    .select("role, region, klub_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!admin) return null;

  return {
    userId: user.id,
    email: user.email ?? "",
    role: admin.role as Role,
    region: admin.region ?? null,
    klubId: admin.klub_id ?? null,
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

/** Lempar ke 404 bila cabang mencoba mengakses data wilayah lain. */
export function assertRegion(s: AdminSession, region: string | null | undefined) {
  const scope = regionScope(s);
  if (scope && region !== scope) redirect("/admin?forbidden=1");
}
