import "server-only";
import type { createServerSupabase } from "@/lib/supabase/server";
import type { LinkableEvent } from "@/lib/kalender";

/**
 * Event yang bisa dikaitkan ke agenda: belum punya agenda kalender (kecuali `keep`, event agenda yang sedang diubah).
 * null = migrasi 5100 (kolom event_id) belum dijalankan, pilihan event disembunyikan.
 */
export async function fetchLinkableEvents(supabase: Awaited<ReturnType<typeof createServerSupabase>>, keep?: string | null): Promise<LinkableEvent[] | null> {
  const [linked, events] = await Promise.all([
    supabase.from("kalender_kegiatan").select("event_id").not("event_id", "is", null),
    supabase.from("events").select("id, title, starts_at, ends_at, location, category").order("starts_at", { ascending: false, nullsFirst: false }).limit(300),
  ]);
  if (linked.error) return null;
  const taken = new Set((linked.data ?? []).map((r) => r.event_id as string).filter((id) => id !== keep));
  return ((events.data ?? []) as LinkableEvent[]).filter((e) => !taken.has(e.id));
}
