"use server";

import { revalidatePath } from "next/cache";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseSiTiming } from "@/lib/results/sitiming";
import { matchResults, type MatchedRow } from "@/lib/results/match";
import { fetchParticipants, requireResults } from "./data";

export type ResultInput = { id: string; rank: number | null; time: string | null; status: string | null; points: Record<string, number | null> };

const friendly = (m: string) => (/save_event_results|publish_event_results|unpublish_event_results/.test(m) ? "Fitur hasil belum aktif: jalankan migrasi 6000." : m);
function refresh(eventId: string) {
  revalidatePath(`/admin/peserta/${eventId}/hasil`);
  revalidatePath(`/events/${eventId}`);
  revalidatePath("/events");
}

/** Simpan hasil (peringkat, waktu, status, poin). Bila hasil sudah terbit, koreksi poin langsung diterapkan. */
export async function saveResults(eventId: string, rows: ResultInput[]): Promise<{ error?: string; saved?: number }> {
  await requireResults(eventId);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("save_event_results", { p_event_id: eventId, p_rows: rows.slice(0, 5000) });
  if (error) return { error: friendly(error.message) };
  refresh(eventId);
  return { saved: Number(data ?? 0) };
}

export async function publishResults(eventId: string): Promise<{ error?: string; certs?: number }> {
  await requireResults(eventId);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("publish_event_results", { p_event_id: eventId });
  if (error) return { error: friendly(error.message) };
  refresh(eventId);
  return { certs: Number(data ?? 0) };
}

export async function unpublishResults(eventId: string): Promise<{ error?: string }> {
  await requireResults(eventId);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("unpublish_event_results", { p_event_id: eventId });
  if (error) return { error: friendly(error.message) };
  refresh(eventId);
  return {};
}

// ---------- Impor hasil dari timing (SPORTident SiTiming) ----------

export type TimingSource = "sitiming";
export type TimingPreview = {
  error?: string;
  meta?: { eventName: string | null; eventDate: string | null; final: boolean; classes: string[] };
  rows?: MatchedRow[];
  /** Peserta Hadir yang tidak ada di berkas & belum punya hasil (kandidat DNS). */
  dns?: { id: string; name: string; class: string | null }[];
};
export type TimingCommit = {
  /** Baris berkas yang diterapkan ke peserta yang cocok: idx → id peserta yang ditampilkan di pratinjau. */
  apply: { idx: number; pid: string }[];
  /** Baris berkas yang belum ada pesertanya → tambahkan sebagai peserta (Hadir). */
  create: number[];
  markPresent: boolean;
  markDns: boolean;
};

const MAX_HTML = 1_500_000;

async function timingContext(eventId: string, html: string) {
  if (typeof html !== "string" || !html.trim()) throw new Error("Berkas kosong.");
  if (html.length > MAX_HTML) throw new Error("Berkas terlalu besar (maks 1,5 MB).");
  const parsed = parseSiTiming(html);
  const { rows: all, error } = await fetchParticipants(eventId);
  if (error) throw new Error(error);
  const people = all.filter((p) => p.status !== "cancelled");
  const matched = matchResults(parsed.rows, people.map((p) => ({ id: p.id, name: p.name, bib: p.bib, class: p.class, present: p.status === "checked_in" })));
  return { parsed, people, matched };
}

type ResultCols = { rank?: number | null; result_time?: string | null; result_status?: string | null; points?: Record<string, number> | null };

/** Baca berkas hasil timing dan cocokkan dengan peserta; belum menyimpan apa pun. */
export async function previewTimingImport(eventId: string, source: TimingSource, html: string): Promise<TimingPreview> {
  await requireResults(eventId);
  if (source !== "sitiming") return { error: "Sumber timing belum didukung." };
  try {
    const { parsed, people, matched } = await timingContext(eventId, html);
    const used = new Set(matched.map((m) => m.pid).filter(Boolean));
    const dns = people
      .filter((p) => p.status === "checked_in" && !used.has(p.id) && (p as typeof p & ResultCols).result_status == null && (p as typeof p & ResultCols).rank == null)
      .map((p) => ({ id: p.id, name: p.name, class: p.class }));
    return { meta: { eventName: parsed.eventName, eventDate: parsed.eventDate, final: parsed.final, classes: parsed.classes }, rows: matched, dns };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Berkas tidak bisa dibaca." };
  }
}

/**
 * Simpan hasil dari berkas timing. Berkas dibaca & dicocokkan ulang di server; baris hanya diterapkan bila
 * peserta hasil pencocokan sama dengan yang dikonfirmasi di pratinjau. Poin yang sudah diisi tidak diubah.
 */
export async function commitTimingImport(eventId: string, source: TimingSource, html: string, opts: TimingCommit): Promise<{ error?: string; saved?: number; created?: number; present?: number; dns?: number; classFixed?: number; skipped?: string[] }> {
  await requireResults(eventId);
  if (source !== "sitiming") return { error: "Sumber timing belum didukung." };
  let ctx: Awaited<ReturnType<typeof timingContext>>;
  try { ctx = await timingContext(eventId, html); } catch (e) { return { error: e instanceof Error ? e.message : "Berkas tidak bisa dibaca." }; }
  const { matched, people } = ctx;
  const supabase = await createServerSupabase();
  const skipped: string[] = [];
  const byId = new Map(people.map((p) => [p.id, p as typeof p & ResultCols]));
  const target = new Map<number, string>(); // idx baris → id peserta

  for (const a of opts.apply ?? []) {
    const m = matched[a.idx];
    if (!m || !m.pid || m.pid !== a.pid) { if (m) skipped.push(`${m.name} (data peserta berubah, muat ulang pratinjau)`); continue; }
    target.set(a.idx, m.pid);
  }

  // Peserta baru dari baris yang belum terdaftar: Hadir, asal = klub di berkas timing.
  let created = 0;
  const bibTaken = new Set(people.map((p) => (p.bib && /^\d+$/.test(p.bib) ? String(Number(p.bib)) : (p.bib ?? "").toLowerCase())).filter(Boolean));
  const width = Math.max(3, ...people.map((p) => (p.bib && /^\d+$/.test(p.bib) ? p.bib.length : 0)));
  for (const idx of opts.create ?? []) {
    const m = matched[idx];
    if (!m || m.kind !== "none") continue;
    const gender = /^(M|Men)/.test(m.class) ? "L" : /^(W|Women)/.test(m.class) ? "P" : null;
    if (!gender) { skipped.push(`${m.name} (kelas ${m.class} tidak dikenali)`); continue; }
    const key = m.bib && /^\d+$/.test(m.bib) ? String(Number(m.bib)) : (m.bib ?? "").toLowerCase();
    const bib = m.bib && !bibTaken.has(key) ? (/^\d+$/.test(m.bib) ? m.bib.padStart(width, "0") : m.bib) : null;
    const { data, error } = await supabase.from("event_participants").insert({
      event_id: eventId, klub_id: null, athlete_id: null, origin_type: "perorangan", origin_name: m.club || null,
      name: m.name.replace(/\s+/g, " ").trim(), gender, class: m.class, bib, status: "checked_in", checked_in_at: new Date().toISOString(),
      source: "import", notes: `Ditambahkan dari hasil timing SiTiming${m.bib && !bib ? ` (No. dada ${m.bib} sudah dipakai peserta lain)` : ""}`,
    }).select("id").single();
    if (error || !data) { skipped.push(`${m.name} (${/row-level security/i.test(error?.message ?? "") ? "tidak berwenang menambah peserta" : error?.message ?? "gagal ditambahkan"})`); continue; }
    if (bib) bibTaken.add(key);
    target.set(idx, data.id as string);
    created++;
  }

  // Kelas mengikuti berkas timing (peringkat dihitung per kelas di berkas): isi yang kosong / sesuaikan yang berbeda.
  let classFixed = 0;
  for (const [idx, pid] of target) {
    const p = byId.get(pid), m = matched[idx];
    if (!p || !m.class || p.class === m.class) continue;
    const { error } = await supabase.from("event_participants").update({ class: m.class }).eq("id", pid).eq("event_id", eventId);
    if (error) skipped.push(`${p.name} (kelas tidak bisa diubah ke ${m.class}: ${error.message})`); else classFixed++;
  }

  // Tandai Hadir peserta yang punya hasil tapi belum registrasi ulang.
  let present = 0;
  if (opts.markPresent) {
    for (const pid of new Set(target.values())) {
      const p = byId.get(pid);
      if (!p || p.status === "checked_in") continue;
      const { error } = await supabase.from("event_participants").update({ status: "checked_in", checked_in_at: new Date().toISOString() }).eq("id", pid).eq("event_id", eventId);
      if (error) skipped.push(`${p.name} (tidak bisa ditandai Hadir: ${error.message})`); else present++;
    }
  }

  const keepPoints = (pid: string) => (byId.get(pid)?.points ?? {}) as Record<string, number>;
  const rows: ResultInput[] = [...target.entries()].map(([idx, pid]) => {
    const m = matched[idx];
    return { id: pid, rank: m.status === "ok" ? m.rank : null, time: m.status === "ok" ? m.time : null, status: m.status, points: keepPoints(pid) };
  });
  let dns = 0;
  if (opts.markDns) {
    const used = new Set([...target.values(), ...matched.map((m) => m.pid).filter(Boolean) as string[]]);
    for (const p of people) {
      const x = p as typeof p & ResultCols;
      if (p.status !== "checked_in" || used.has(p.id) || x.result_status != null || x.rank != null) continue;
      rows.push({ id: p.id, rank: null, time: null, status: "dns", points: keepPoints(p.id) });
      dns++;
    }
  }
  if (!rows.length) return { error: skipped.length ? `Tidak ada hasil yang disimpan. ${skipped.join("; ")}` : "Tidak ada baris yang dipilih." };
  const { data, error } = await supabase.rpc("save_event_results", { p_event_id: eventId, p_rows: rows });
  if (error) return { error: friendly(error.message), created, present, skipped };
  refresh(eventId);
  revalidatePath(`/admin/peserta/${eventId}`);
  return { saved: Number(data ?? 0), created, present, dns, classFixed, skipped };
}
