"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { REGIONS } from "@/lib/regions";
import { ROLES } from "@/lib/auth/roles";
import { parseForm, type FormState } from "@/lib/validations/parse";

const schema = z
  .object({
    email: z.string().trim().email("Format email tidak valid."),
    role: z.enum(ROLES, { message: "Pilih peran." }),
    region: z.preprocess((v) => (v === "" ? null : v), z.enum(REGIONS).nullable()),
    klub_id: z.preprocess((v) => (v === "" ? null : v), z.string().uuid().nullable()),
  })
  .refine((d) => d.role !== "cabang" || d.region, { path: ["region"], message: "Pilih wilayah untuk pengurus cabang." })
  .refine((d) => d.role !== "klub" || d.klub_id, { path: ["klub_id"], message: "Pilih klub untuk akun klub." });

export type AkunInput = z.infer<typeof schema>;
export type AkunFormState = (FormState<AkunInput> & { ok?: boolean }) | undefined;

export async function assignRole(_prev: AkunFormState, formData: FormData): Promise<AkunFormState> {
  await requireRole("superadmin");
  const { data, state } = parseForm(schema, formData);
  if (!data) return state;

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("assign_admin_role", {
    p_email: data.email,
    p_role: data.role,
    p_region: data.role === "cabang" ? data.region : null,
    p_klub_id: data.role === "klub" ? data.klub_id : null,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin/akun");
  return { ok: true };
}

export async function removeRole(userId: string): Promise<{ error?: string }> {
  await requireRole("superadmin");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("remove_admin_role", { p_user_id: userId });
  if (error) return { error: error.message };
  revalidatePath("/admin/akun");
  return {};
}
