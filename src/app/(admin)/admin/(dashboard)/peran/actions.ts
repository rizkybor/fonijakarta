"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/admin";
import { CONFIGURABLE_ROLES, DEFAULT_PERMISSIONS, isPermissionKey, PERMISSIONS, type ConfigurableRole, type PermissionKey } from "@/lib/auth/permissions";
import { createServerSupabase } from "@/lib/supabase/server";

function revalidate() { revalidatePath("/admin/peran"); revalidatePath("/admin", "layout"); }

/** Ubah satu hak untuk satu peran. Hanya superadmin (dicek di aplikasi dan di RPC set_permission). */
export async function setPermission(role: ConfigurableRole, key: PermissionKey, allowed: boolean): Promise<{ error?: string }> {
  await requireRole("superadmin");
  if (!(CONFIGURABLE_ROLES as readonly string[]).includes(role)) return { error: "Peran tidak valid." };
  if (!isPermissionKey(key)) return { error: "Hak tidak dikenal." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("set_permission", { p_role: role, p_key: key, p_allowed: allowed });
  if (error) return { error: `Gagal menyimpan: ${error.message}` };
  revalidate();
  return {};
}

/** Kembalikan seluruh hak satu peran ke bawaan sistem. */
export async function resetRolePermissions(role: ConfigurableRole): Promise<{ error?: string }> {
  await requireRole("superadmin");
  if (!(CONFIGURABLE_ROLES as readonly string[]).includes(role)) return { error: "Peran tidak valid." };
  const supabase = await createServerSupabase();
  for (const p of PERMISSIONS) {
    const { error } = await supabase.rpc("set_permission", { p_role: role, p_key: p.key, p_allowed: DEFAULT_PERMISSIONS[role].includes(p.key) });
    if (error) return { error: `Gagal menyimpan: ${error.message}` };
  }
  revalidate();
  return {};
}
