"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { ATHLETE_HISTORY_MSG, isHistoryBlock } from "@/lib/athleteDelete";

export async function reviewRequest(id: string, approve: boolean, note?: string): Promise<{ error?: string }> {
  await requirePermission("persetujuan.review");
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("review_change_request", {
    p_id: id, p_approve: approve, p_note: note?.trim() || null,
  });
  if (error) return { error: isHistoryBlock(error.message) ? `${ATHLETE_HISTORY_MSG} Tolak pengajuan ini.` : error.message };

  const klubId = (data as { klub_id?: string } | null)?.klub_id;
  revalidatePath("/keanggotaan");
  if (klubId) {
    revalidatePath(`/keanggotaan/${klubId}`);
    revalidatePath(`/admin/klub/${klubId}`);
  }
  revalidatePath("/admin/persetujuan");
  revalidatePath("/admin/klub-saya");
  return {};
}
