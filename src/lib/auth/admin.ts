import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";

export type AdminSession = {
  userId: string;
  email: string;
  role: "admin";
};

/**
 * Data Access Layer: mengembalikan sesi admin, atau null bila
 * belum login / bukan admin. Di-cache per request.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: admin } = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!admin) return null;

  return { userId: user.id, email: user.email ?? "", role: "admin" };
});

/**
 * Wajib dipanggil di setiap page & Server Action area admin.
 * Login tapi bukan admin -> /admin/login?error=forbidden.
 */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login?error=forbidden");
  return session;
}
