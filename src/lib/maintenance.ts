import { cache } from "react";
import { supabase } from "@/lib/supabase";

/**
 * Mode maintenance situs publik (site_settings kunci "maintenance"), diatur di SISDAT > Menu situs (hak menu.manage).
 * Saat aktif, seluruh halaman src/app/(site) menampilkan layar perbaikan; SISDAT (/admin) tetap berjalan.
 * Pengurus Provinsi bisa melihat situs asli lewat Pratinjau (Draft Mode Next.js, cookie per peramban).
 */
export type MaintenanceSettings = { enabled: boolean; title: string; message: string; until: string | null };

export const DEFAULT_MAINTENANCE: MaintenanceSettings = {
  enabled: false,
  title: "Situs sedang dalam perbaikan",
  message: "Kami sedang memperbarui situs agar lebih baik untuk seluruh pegiat orienteering Jakarta. Silakan kembali beberapa saat lagi.",
  until: null,
};

export function normalizeMaintenance(v: unknown): MaintenanceSettings {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const str = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
  const until = typeof o.until === "string" && !Number.isNaN(Date.parse(o.until)) ? o.until : null;
  return {
    enabled: o.enabled === true,
    title: str(o.title, 120) || DEFAULT_MAINTENANCE.title,
    message: str(o.message, 600) || DEFAULT_MAINTENANCE.message,
    until,
  };
}

/** Sekali per permintaan; nonaktif bila tabel/kunci belum ada atau gagal dibaca (situs tetap terbuka). */
export const fetchMaintenance = cache(async (): Promise<MaintenanceSettings> => {
  const { data, error } = await supabase.from("site_settings").select("value").eq("key", "maintenance").maybeSingle();
  if (error || !data?.value) return DEFAULT_MAINTENANCE;
  return normalizeMaintenance(data.value);
});

/** "Sabtu, 6 Desember 2026 pukul 14.00 WIB" */
export const formatUntil = (iso: string) =>
  `${new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).replace(/\./g, ".")} WIB`;
