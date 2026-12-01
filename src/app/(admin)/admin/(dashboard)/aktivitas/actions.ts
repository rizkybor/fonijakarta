"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";

type Result = { error?: string; deleted?: number };

const friendly = (msg: string) =>
  /delete_activity/.test(msg) && /function|schema cache/i.test(msg)
    ? "Fitur hapus riwayat belum aktif di database. Jalankan migrasi 20261201003400_activity_log_delete.sql."
    : msg;

/** Hapus satu atau beberapa baris riwayat (superadmin). */
export async function deleteActivity(ids: number[]): Promise<Result> {
  await requireRole("superadmin");
  const clean = [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 500);
  if (!clean.length) return { error: "Tidak ada baris dipilih." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("delete_activity", { p_ids: clean });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/admin/aktivitas");
  return { deleted: Number(data ?? 0) };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const nextDay = (d: string) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };

/** Hapus rentang tanggal (WIB, inklusif), opsional dibatasi aksi/modul (superadmin). */
export async function deleteActivityRange(from: string, to: string, action?: string | null, entity?: string | null): Promise<Result> {
  await requireRole("superadmin");
  if (!DATE.test(from) || !DATE.test(to)) return { error: "Tanggal tidak valid." };
  if (to < from) return { error: "Tanggal akhir harus sama atau setelah tanggal awal." };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("delete_activity_range", {
    p_from: `${from}T00:00:00+07:00`,
    p_to: `${nextDay(to)}T00:00:00+07:00`,
    p_action: action || null,
    p_entity: entity || null,
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/admin/aktivitas");
  return { deleted: Number(data ?? 0) };
}
