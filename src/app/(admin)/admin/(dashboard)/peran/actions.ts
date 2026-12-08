"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canManageRoles, requireAdmin } from "@/lib/auth/admin";
import { CONFIGURABLE_ROLES, DEFAULT_PERMISSIONS, NOT_APPLICABLE, isPermissionKey, PERMISSIONS, SUPERADMIN_ONLY_KEYS, type ConfigurableRole, type PermissionKey } from "@/lib/auth/permissions";
import { createServerSupabase } from "@/lib/supabase/server";

function revalidate() { revalidatePath("/admin/peran"); revalidatePath("/admin", "layout"); }

async function requireRoleManager() {
  const session = await requireAdmin();
  if (!canManageRoles(session)) redirect("/admin?forbidden=1");
  return session;
}

/** Ubah satu hak untuk satu peran (dicek di aplikasi dan di RPC set_permission). Hak akun/peran hanya superadmin. */
export async function setPermission(role: ConfigurableRole, key: PermissionKey, allowed: boolean): Promise<{ error?: string }> {
  const session = await requireRoleManager();
  if (!(CONFIGURABLE_ROLES as readonly string[]).includes(role)) return { error: "Peran tidak valid." };
  if (!isPermissionKey(key)) return { error: "Hak tidak dikenal." };
  if (session.role !== "superadmin" && SUPERADMIN_ONLY_KEYS.includes(key)) return { error: "Hak Akun dan Peran & hak hanya bisa diubah superadmin." };
  if (allowed && NOT_APPLICABLE[role]?.includes(key)) return { error: "Hak ini tidak berlaku untuk peran tersebut." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("set_permission", { p_role: role, p_key: key, p_allowed: allowed });
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  revalidate();
  return {};
}

/** Kembalikan seluruh hak satu peran ke bawaan sistem (non-superadmin: hak akun/peran tidak disentuh). */
export async function resetRolePermissions(role: ConfigurableRole): Promise<{ error?: string }> {
  const session = await requireRoleManager();
  if (!(CONFIGURABLE_ROLES as readonly string[]).includes(role)) return { error: "Peran tidak valid." };
  const supabase = await createServerSupabase();
  for (const p of PERMISSIONS) {
    if (session.role !== "superadmin" && SUPERADMIN_ONLY_KEYS.includes(p.key)) continue;
    const { error } = await supabase.rpc("set_permission", { p_role: role, p_key: p.key, p_allowed: DEFAULT_PERMISSIONS[role].includes(p.key) });
    if (error) return { error: `Gagal menyimpan: ${error.message}` };
  }
  revalidate();
  return {};
}
