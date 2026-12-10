import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { hasPermission, type AdminSession } from "@/lib/auth/admin";
import { todayJakarta } from "@/lib/events";
import { checkClass } from "@/lib/athleteClass";
import { fetchLegalKlubIds } from "@/lib/klubLegalServer";
import { ownsEvent } from "@/app/(admin)/admin/(dashboard)/events/access";

/** Satu baris "Perlu tindakan" di dashboard. */
export type ActionItem = { label: string; count: number; href: string; tone: "danger" | "warning" | "info"; hint?: string };

export type UpcomingEvent = {
  id: string; title: string; image: string | null; startsAt: string | null; endsAt: string | null; date: string | null; location: string | null;
  status: string | null; total: number; hadir: number; pending: number; isToday: boolean; canManage: boolean; canCheckin: boolean;
};

/** Event terdekat (sedang berlangsung atau akan datang, sudah disetujui) + jumlah peserta dalam cakupan akun. */
export async function fetchUpcomingEvents(supabase: SupabaseClient, session: AdminSession, limit = 5): Promise<UpcomingEvent[]> {
  const today = todayJakarta();
  const { data } = await supabase.from("events")
    .select("id, title, image, date, starts_at, ends_at, location, status, owner_level, owner_region, owner_klub_id")
    .eq("approval_status", "approved").or(`starts_at.gte.${today},ends_at.gte.${today}`)
    .order("starts_at", { ascending: true, nullsFirst: false }).limit(limit);
  const rows = (data ?? []) as Record<string, unknown>[];
  if (!rows.length) return [];
  const manage = session.role !== "klub" && hasPermission(session, "peserta.manage");
  const checkin = session.role !== "klub" && hasPermission(session, "registrasi.checkin");
  const counts = new Map<string, { total: number; hadir: number; pending: number }>();
  if (manage || checkin || rows.some((e) => ownsEvent(session, e as never))) {
    const { data: ps } = await supabase.from("event_participants").select("event_id, status")
      .in("event_id", rows.map((e) => e.id as string)).not("status", "in", "(cancelled,rejected)");
    for (const p of ps ?? []) {
      const c = counts.get(p.event_id as string) ?? { total: 0, hadir: 0, pending: 0 };
      if (p.status === "pending") c.pending++; else { c.total++; if (p.status === "checked_in") c.hadir++; }
      counts.set(p.event_id as string, c);
    }
  }
  return rows.map((e) => {
    const own = ownsEvent(session, e as never);
    const s = (e.starts_at as string | null) ?? null, en = (e.ends_at as string | null) ?? s;
    const c = counts.get(e.id as string) ?? { total: 0, hadir: 0, pending: 0 };
    return {
      id: e.id as string, title: e.title as string, image: (e.image as string) ?? null, startsAt: s, endsAt: (e.ends_at as string) ?? null,
      date: (e.date as string) ?? null, location: (e.location as string) ?? null, status: (e.status as string) ?? null,
      ...c, isToday: Boolean(s && s <= today && (en ?? s) >= today), canManage: manage || own, canCheckin: checkin || own,
    };
  });
}

export type ClassIssue = { id: string; name: string; class: string; klub: string; region: string; status: "invalid" | "soon"; message: string };

/** Atlet aktif yang kelasnya tidak sesuai usia (invalid) atau segera harus naik kelas (soon), dalam cakupan wilayah. */
export async function fetchClassIssues(supabase: SupabaseClient, region: string | null): Promise<ClassIssue[]> {
  const out: ClassIssue[] = [];
  for (let from = 0; from < 10000; from += 1000) {
    let q = supabase.from("athlete_recap").select("id, name, class, birth_date, klub_name, region").eq("status", "active").not("birth_date", "is", null).order("id").range(from, from + 999);
    if (region) q = q.eq("region", region);
    const { data, error } = await q;
    if (error || !data?.length) break;
    for (const a of data as { id: string; name: string; class: string; birth_date: string; klub_name: string; region: string }[]) {
      const c = checkClass(a.class, a.birth_date);
      if (c && c.status !== "ok") out.push({ id: a.id, name: a.name, class: a.class, klub: a.klub_name, region: a.region, status: c.status, message: c.message });
    }
    if (data.length < 1000) break;
  }
  return out.sort((a, b) => (a.status === b.status ? a.name.localeCompare(b.name) : a.status === "invalid" ? -1 : 1));
}

/** Klub dalam cakupan yang belum punya dokumen legalitas / belum punya akun klub. */
export async function fetchKlubGaps(supabase: SupabaseClient, region: string | null) {
  let q = supabase.from("klub").select("id");
  if (region) q = q.eq("region", region);
  const [{ data: klubs }, legal, { data: accounts, error: accErr }] = await Promise.all([q, fetchLegalKlubIds(supabase), supabase.rpc("klub_account_list")]);
  const ids = (klubs ?? []).map((k) => k.id as string);
  const legalSet = new Set(legal ?? []);
  const accSet = new Set(((accounts ?? []) as { klub_id: string }[]).map((a) => a.klub_id));
  return {
    total: ids.length,
    noLegal: legal === null ? null : ids.filter((id) => !legalSet.has(id)).length,
    noAccount: accErr ? null : ids.filter((id) => !accSet.has(id)).length,
  };
}

export type ActiveDelegation = { id: string; name: string; status: string; startsAt: string | null; athletes: number };

/** Delegasi berjalan (Draf/Final) yang belum lewat; jumlah atlet mengikuti RLS (Pengcab: atlet wilayahnya). */
export async function fetchActiveDelegations(supabase: SupabaseClient): Promise<ActiveDelegation[]> {
  const today = todayJakarta();
  const { data } = await supabase.from("delegations").select("id, name, status, starts_at, ends_at, delegation_athletes(count)")
    .in("status", ["draft", "final"]).or(`ends_at.gte.${today},ends_at.is.null`).order("starts_at", { ascending: true, nullsFirst: false }).limit(5);
  return ((data ?? []) as unknown as { id: string; name: string; status: string; starts_at: string | null; delegation_athletes: { count: number }[] }[])
    .map((d) => ({ id: d.id, name: d.name, status: d.status, startsAt: d.starts_at, athletes: d.delegation_athletes?.[0]?.count ?? 0 }));
}

/* ---------- Klasemen musim (Pengprov & Pengcab) ---------- */
type StandingRow = { athlete_id: string; athlete_name: string; klub_id: string; klub_name: string; region: string; points: number; events: number; wins: number; podiums: number };
type Tally = { points: number; wins: number; podiums: number };
export type SeasonAthlete = Tally & { id: string; name: string; klub: string; region: string; events: number };
export type SeasonKlub = Tally & { id: string; name: string; region: string; athletes: number };
export type SeasonStandings = { year: number; athletes: SeasonAthlete[]; clubs: SeasonKlub[] };

/** Urutan: poin, lalu juara 1, lalu podium. */
const byTally = (a: Tally, b: Tally) => b.points - a.points || b.wins - a.wins || b.podiums - a.podiums;

/**
 * Atlet & klub terbaik satu musim (tahun kalender) dari event BERPOIN yang hasilnya sudah terbit (migrasi 7600).
 * Wilayah Pengurus Cabang dikunci di database. null = fungsi belum ada (migrasi belum dijalankan).
 */
export async function fetchSeasonStandings(supabase: SupabaseClient, year: number, topAthletes = 5, topClubs = 3): Promise<SeasonStandings | null> {
  const { data, error } = await supabase.rpc("season_standings", { p_year: year });
  if (error) return null;
  const rows = (data ?? []) as StandingRow[];

  // Atlet bisa tercatat di >1 klub dalam semusim (pindah klub): gabungkan, tampilkan klub dengan poin terbesar.
  const ath = new Map<string, SeasonAthlete & { best: number }>();
  const klub = new Map<string, SeasonKlub & { ids: Set<string> }>();
  for (const r of rows) {
    const a = ath.get(r.athlete_id) ?? { id: r.athlete_id, name: r.athlete_name, klub: r.klub_name, region: r.region, events: 0, points: 0, wins: 0, podiums: 0, best: -1 };
    a.points += r.points; a.wins += r.wins; a.podiums += r.podiums; a.events += r.events;
    if (r.points > a.best) { a.best = r.points; a.klub = r.klub_name; a.region = r.region; }
    ath.set(r.athlete_id, a);
    const k = klub.get(r.klub_id) ?? { id: r.klub_id, name: r.klub_name, region: r.region, athletes: 0, points: 0, wins: 0, podiums: 0, ids: new Set<string>() };
    k.points += r.points; k.wins += r.wins; k.podiums += r.podiums; k.ids.add(r.athlete_id); k.athletes = k.ids.size;
    klub.set(r.klub_id, k);
  }
  // Hanya yang benar-benar punya poin (event berpoin); tanpa poin tidak masuk klasemen.
  const scored = (t: Tally) => t.points > 0;
  return {
    year,
    athletes: [...ath.values()].filter(scored).sort(byTally).slice(0, topAthletes).map((a): SeasonAthlete => ({ id: a.id, name: a.name, klub: a.klub, region: a.region, events: a.events, points: a.points, wins: a.wins, podiums: a.podiums })),
    clubs: [...klub.values()].filter(scored).sort(byTally).slice(0, topClubs).map((k): SeasonKlub => ({ id: k.id, name: k.name, region: k.region, athletes: k.athletes, points: k.points, wins: k.wins, podiums: k.podiums })),
  };
}

/** Tahun yang punya event berpoin dengan hasil terbit (untuk pilihan musim), terbaru dulu; tahun ini selalu ada. */
export async function fetchSeasonYears(supabase: SupabaseClient, current: number): Promise<number[]> {
  const { data } = await supabase.from("events").select("starts_at, point_system_ids").not("results_published_at", "is", null).not("starts_at", "is", null);
  const years = new Set<number>([current]);
  for (const e of (data ?? []) as { starts_at: string; point_system_ids: string[] | null }[]) if (e.point_system_ids?.length) years.add(Number(e.starts_at.slice(0, 4)));
  return [...years].filter((y) => y >= 2000 && y <= current + 1).sort((a, b) => b - a);
}

/** Jumlah atlet aktif per wilayah (Pengprov). */
export async function fetchAthletesPerRegion(supabase: SupabaseClient): Promise<{ region: string; count: number }[]> {
  const m = new Map<string, number>();
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase.from("athlete_recap").select("region").eq("status", "active").order("id").range(from, from + 999);
    if (error || !data?.length) break;
    for (const r of data as { region: string | null }[]) m.set(r.region ?? "–", (m.get(r.region ?? "–") ?? 0) + 1);
    if (data.length < 1000) break;
  }
  return [...m.entries()].map(([region, count]) => ({ region, count })).sort((a, b) => b.count - a.count);
}

export type KlubOpenEvent = { id: string; title: string; image: string | null; date: string | null; startsAt: string | null; deadline: string | null; closed: string | null; registered: number; pending: number; rejected: number };
export type KlubResult = { eventId: string; title: string; date: string | null; rows: { name: string; class: string | null; rank: number | null; status: string | null; time: string | null }[] };

/** Beranda akun klub: event yang membuka pendaftaran, status pendaftaran atlet klub, dan hasil terakhir. */
export async function fetchKlubHome(supabase: SupabaseClient, session: AdminSession, klubRegistered: boolean) {
  const { closedReason, fetchMyRegistrations } = await import("@/app/(admin)/admin/(dashboard)/daftar-event/data");
  const today = todayJakarta();
  const [{ data: evs }, { rows: mine }] = await Promise.all([
    supabase.from("events").select("*").eq("approval_status", "approved").eq("status", "registration_open").gte("starts_at", today).order("starts_at").limit(6),
    fetchMyRegistrations(),
  ]);
  const by = new Map<string, { registered: number; pending: number; rejected: number }>();
  for (const r of mine) {
    const c = by.get(r.event_id) ?? { registered: 0, pending: 0, rejected: 0 };
    if (r.status === "pending") c.pending++; else if (r.status === "rejected") c.rejected++; else if (r.status !== "cancelled") c.registered++;
    by.set(r.event_id, c);
  }
  const open: KlubOpenEvent[] = ((evs ?? []) as Parameters<typeof closedReason>[0][]).map((e) => ({
    id: e.id, title: e.title, image: e.image, date: e.date, startsAt: e.starts_at, deadline: e.registration_deadline,
    closed: closedReason(e, session, klubRegistered), ...(by.get(e.id) ?? { registered: 0, pending: 0, rejected: 0 }),
  }));

  // Hasil terakhir: event terbaru yang punya hasil atlet klub (hasil hanya dikirim RPC bila sudah terbit).
  const withResult = mine.filter((r) => r.rank != null || (r.result_status && r.result_status !== "ok") );
  let latest: KlubResult | null = null;
  if (withResult.length) {
    const ids = [...new Set(withResult.map((r) => r.event_id))];
    const { data: ev } = await supabase.from("events").select("id, title, date, starts_at").in("id", ids).order("starts_at", { ascending: false }).limit(1);
    const e = ev?.[0];
    if (e) latest = {
      eventId: e.id as string, title: e.title as string, date: (e.date as string) ?? (e.starts_at as string) ?? null,
      rows: withResult.filter((r) => r.event_id === e.id).sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999) || a.name.localeCompare(b.name))
        .map((r) => ({ name: r.name, class: r.class, rank: r.rank ?? null, status: r.result_status ?? null, time: r.result_time ?? null })),
    };
  }
  const upcomingIds = new Set(open.map((e) => e.id));
  return {
    open, latest,
    rejected: mine.filter((r) => r.status === "rejected" && upcomingIds.has(r.event_id)).length,
    pending: mine.filter((r) => r.status === "pending").length,
  };
}
