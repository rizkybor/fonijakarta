"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";

function revalidate() { revalidatePath("/admin/notifikasi"); revalidatePath("/admin", "layout"); }

export async function markRead(id: string): Promise<{ error?: string }> {
  const session = await requireAdmin();
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", session.userId).is("read_at", null);
  if (error) return { error: error.message };
  revalidate();
  return {};
}

export async function markAllRead(): Promise<{ error?: string }> {
  const session = await requireAdmin();
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", session.userId).is("read_at", null);
  if (error) return { error: error.message };
  revalidate();
  return {};
}

export async function clearRead(): Promise<{ error?: string }> {
  const session = await requireAdmin();
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("notifications").delete().eq("user_id", session.userId).not("read_at", "is", null);
  if (error) return { error: error.message };
  revalidate();
  return {};
}
