import "server-only";

import { redirect } from "next/navigation";
import { hasPermission, requireAdmin, type AdminSession } from "@/lib/auth/admin";
import { classForAge, normalizeClass, suggestClass } from "@/lib/participants";
import { ageOn } from "@/lib/datetime";
import { eventClassList, fitClass, resolveEventClass } from "@/lib/eventClasses";
import { createServerSupabase } from "@/lib/supabase/server";
import type { RegistrationMode } from "@/lib/validations/events";
import type { ParticipantRow } from "@/lib/participants";
import { eventAccess, ownsEvent } from "../events/access";

export type PesertaSession = AdminSession & { canManage: boolean; canCheckin: boolean; organizer: boolean; canResults: boolean };

/**
 * Akses menu Peserta event: hak peserta.manage (kelola) dan/atau registrasi.checkin (registrasi ulang).
 * Penyelenggara (Pengurus Cabang/Klub pemilik event, migrasi 5800) boleh keduanya untuk event miliknya:
 * beri eventId agar kepemilikan diperiksa. Tanpa eventId, akun dengan events.own boleh membuka daftar event.
 */
export async function requirePeserta(need: "manage" | "checkin" | "any" = "any", eventId?: string): Promise<PesertaSession> {
  const session = await requireAdmin();
  let canManage = session.role !== "klub" && hasPermission(session, "peserta.manage");
  let canCheckin = session.role !== "klub" && hasPermission(session, "registrasi.checkin");
  let organizer = false;
  if (eventId && /^[0-9a-f-]{36}$/i.test(eventId) && eventAccess(session).own) {
    const supabase = await createServerSupabase();
    const { data } = await supabase.from("events").select("owner_level, owner_region, owner_klub_id").eq("id", eventId).maybeSingle();
    if (data && ownsEvent(session, data)) { organizer = true; canManage = true; canCheckin = true; }
  }
  const own = !eventId && eventAccess(session).own;
  const ok = need === "manage" ? canManage : need === "checkin" ? canCheckin : canManage || canCheckin || own;
  if (!ok) redirect("/admin?forbidden=1");
  // Hasil & sertifikat (sama dengan can_manage_results di database): Pengprov, atau penyelenggara dengan hak events.results.
  const canResults = session.role === "superadmin" || session.role === "admin" || (organizer && hasPermission(session, "events.results"));
  return { ...session, canManage, canCheckin, organizer, canResults };
}

/** Halaman/aksi hasil & sertifikat satu event. */
export async function requireResults(eventId: string): Promise<PesertaSession> {
  const session = await requirePeserta("manage", eventId);
  if (!session.canResults) redirect(`/admin/peserta/${eventId}`);
  return session;
}

export type PesertaEvent = {
  id: string; title: string; date: string | null; starts_at: string | null; ends_at: string | null; location: string | null;
  status: string; registration_mode: RegistrationMode; owner_klub_id: string | null;
  /** Biaya (migrasi 5700); false/null bila kolom belum ada. */
  is_paid: boolean; fee_amount: number | null; payment_info: string | null; onsite_payment: boolean;
  /** Ditautkan ke YAAP (migrasi 8300): pembayaran terjadi di YAAP, di sini hanya ditampilkan. */
  yaap: boolean;
  /** Kelas yang dibuka (migrasi 6700); null = semua. */
  classes: string[] | null;
  /** Poster / gambar event. */
  image: string | null;
  /** Relay (migrasi 7200). */
  relay: { enabled: boolean; mode: "same" | "mix"; min: number; max: number | null };
  /** Daftar pengambilan yang diaktifkan di form event (migrasi 7900). */
  pickup: { racepack: boolean; konsumsi: boolean };
  /** Hasil sudah diterbitkan (migrasi 6000). */
  resultsPublished: boolean;
};

export async function fetchPesertaEvent(id: string): Promise<PesertaEvent | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createServerSupabase();
  // "*" agar tetap terbaca sebelum migrasi 5500 (registration_mode) dijalankan.
  const { data } = await supabase.from("events").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  const e = data as Record<string, unknown>;
  return {
    id: e.id as string, title: e.title as string, date: (e.date as string) ?? null, starts_at: (e.starts_at as string) ?? null,
    ends_at: (e.ends_at as string) ?? null, location: (e.location as string) ?? null, status: e.status as string,
    registration_mode: ((e.registration_mode as RegistrationMode) ?? "antar_klub"), owner_klub_id: (e.owner_klub_id as string) ?? null,
    is_paid: Boolean(e.is_paid), fee_amount: (e.fee_amount as number) ?? null, payment_info: (e.payment_info as string) ?? null, onsite_payment: e.onsite_payment !== false,
    yaap: Boolean(e.yaap_event_id),
    classes: eventClassList(e.classes as string[] | null),
    image: (e.image as string) ?? null,
    pickup: { racepack: e.pickup_racepack === true, konsumsi: e.pickup_konsumsi === true },
    resultsPublished: Boolean(e.results_published_at),
    relay: { enabled: Boolean(e.relay_enabled), mode: e.relay_class_mode === "mix" ? "mix" : "same", min: Number(e.relay_min) || 3, max: (e.relay_max as number | null) ?? null },
  };
}

export const eventYear = (e: Pick<PesertaEvent, "starts_at">) => Number(e.starts_at?.slice(0, 4)) || new Date().getFullYear();

export type ScopedKlub = { id: string; name: string; region: string; registered: boolean };

/** Klub yang boleh dipilih sesi ini (cabang: wilayahnya; penyelenggara: semua; event internal: klub penyelenggara). */
export async function fetchScopedKlubs(session: PesertaSession, evt?: Pick<PesertaEvent, "registration_mode" | "owner_klub_id">): Promise<ScopedKlub[]> {
  const supabase = await createServerSupabase();
  let q = supabase.from("klub").select("id, name, region, registered").order("region").order("name");
  if (evt?.registration_mode === "internal" && evt.owner_klub_id) q = q.eq("id", evt.owner_klub_id);
  else if (session.role === "cabang" && session.region && !session.organizer) q = q.eq("region", session.region);
  const { data } = await q;
  return ((data ?? []) as ScopedKlub[]).map((k) => ({ ...k, registered: Boolean(k.registered) }));
}

/** Aturan jenis pendaftaran & cakupan wilayah untuk satu peserta. null = boleh. */
export function scopeError(evt: PesertaEvent, klub: ScopedKlub | null, session: PesertaSession): string | null {
  // Penyelenggara (pemilik event) tidak dibatasi wilayah; aturan jenis pendaftaran tetap berlaku.
  if (session.role === "cabang" && !session.organizer) {
    if (!klub) return "Pengurus Cabang hanya dapat menambahkan peserta dari klub di wilayahnya.";
    if (klub.region !== session.region) return `Klub ${klub.name} berada di luar wilayah Anda.`;
  }
  // Antar klub: peserta tanpa klub tetap boleh (ditandai "Tanpa klub"); klub yang dipilih wajib berstatus terdaftar.
  if (evt.registration_mode === "antar_klub" && klub) {
    if (!klub.registered) return `Klub ${klub.name} belum berstatus terdaftar di FONI DKI Jakarta, sehingga tidak bisa mengikuti event ini.`;
  }
  if (evt.registration_mode === "internal" && (!klub || klub.id !== evt.owner_klub_id)) return "Event ini internal: hanya atlet klub penyelenggara.";
  return null;
}

/**
 * Peserta event sesuai cakupan (RLS: cabang hanya klub di wilayahnya).
 * Bawaan tanpa pendaftaran yang menunggu konfirmasi/ditolak (migrasi 5900); `registrations` = hanya keduanya.
 */
export async function fetchParticipants(eventId: string, which: "confirmed" | "registrations" = "confirmed"): Promise<{ rows: ParticipantRow[]; error: string | null }> {
  const supabase = await createServerSupabase();
  let q = supabase
    .from("event_participants")
    .select("*, klub:klub_id(name, region, registered), athlete:athlete_id(member_no, class)")
    .eq("event_id", eventId);
  q = which === "confirmed" ? q.not("status", "in", "(pending,rejected)").order("name") : q.in("status", ["pending", "rejected"]).order("created_at", { ascending: false });
  const { data, error } = await q;
  return { rows: (data ?? []) as ParticipantRow[], error: error?.message ?? null };
}

export const migrationHint = (msg: string | null) =>
  msg && /event_participants|registration_mode|checkin_|schema cache|does not exist/i.test(msg)
    ? `${msg}. Jalankan migrasi 20261208005500_event_participants.sql terlebih dahulu.`
    : msg;

export type PickerAthlete = {
  id: string; name: string; member_no: string | null; gender: "L" | "P" | null; birth_year: number | null;
  /** Kelas dihitung dari tahun lahir & jenis kelamin (tahun event) dan kelas tercatat di data atlet. */
  auto_class: string | null; athlete_class: string | null;
  inactive: boolean; registered: boolean;
};
export type PickerKlub = ScopedKlub & { blocked: string | null; athletes: PickerAthlete[] };

/** Data halaman "Pilih dari klub & atlet": klub dalam cakupan + atletnya + tanda yang sudah terdaftar di event. */
export async function fetchPickerData(session: PesertaSession, evt: PesertaEvent): Promise<PickerKlub[]> {
  const supabase = await createServerSupabase();
  const klubs = await fetchScopedKlubs(session, evt);
  const ids = klubs.map((k) => k.id);
  type A = { id: string; klub_id: string; name: string; gender: string | null; class: string | null; member_no: string | null; status: string | null };
  const athletes: A[] = [];
  // Batas 1000 baris per permintaan (PostgREST): ambil per halaman.
  const PAGE = 1000;
  for (let i = 0; i < ids.length; i += 150) {
    for (let from = 0; ; from += PAGE) {
      const { data } = await supabase.from("athletes").select("id, klub_id, name, gender, class, member_no, status")
        .in("klub_id", ids.slice(i, i + 150)).order("name").order("id").range(from, from + PAGE - 1);
      athletes.push(...((data ?? []) as A[]));
      if ((data?.length ?? 0) < PAGE) break;
    }
  }
  const birth = new Map<string, number>(), birthDate = new Map<string, string>();
  const aIds = athletes.map((a) => a.id);
  for (let i = 0; i < aIds.length; i += 300) {
    const { data } = await supabase.from("athlete_profiles").select("athlete_id, birth_date").in("athlete_id", aIds.slice(i, i + 300));
    for (const p of data ?? []) if (p.birth_date) { birth.set(p.athlete_id as string, Number(String(p.birth_date).slice(0, 4))); birthDate.set(p.athlete_id as string, String(p.birth_date)); }
  }
  const at = evt.starts_at ?? new Date().toISOString().slice(0, 10);
  const ageOf = (id: string, by: number | null) => (birthDate.has(id) ? ageOn(birthDate.get(id)!, at) : by ? year - by : null);
  const ageCls = (g: string | null, id: string, by: number | null) => classForAge(g, ageOf(id, by));
  const takenSet = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data: taken } = await supabase.from("event_participants").select("athlete_id").eq("event_id", evt.id).not("athlete_id", "is", null).order("id").range(from, from + PAGE - 1);
    for (const t of taken ?? []) takenSet.add(t.athlete_id as string);
    if ((taken?.length ?? 0) < PAGE) break;
  }
  const year = eventYear(evt);
  const byKlub = new Map<string, PickerAthlete[]>();
  for (const a of athletes) {
    const gender = a.gender === "L" || a.gender === "P" ? a.gender : null;
    const by = birth.get(a.id) ?? null;
    const row: PickerAthlete = {
      id: a.id, name: a.name, member_no: a.member_no, gender, birth_year: by,
      // Kelas peserta (migrasi 7000): auto = kelas sesuai usia; athlete = kelas di data atlet bila sah untuk usianya (boleh naik).
      auto_class: resolveEventClass(null, ageCls(gender, a.id, by), ageOf(a.id, by), evt.classes, gender).cls,
      athlete_class: resolveEventClass(normalizeClass(a.class), ageCls(gender, a.id, by), ageOf(a.id, by), evt.classes, gender).cls,
      inactive: a.status === "inactive", registered: takenSet.has(a.id),
    };
    byKlub.set(a.klub_id, [...(byKlub.get(a.klub_id) ?? []), row]);
  }
  return klubs.map((k) => ({ ...k, blocked: scopeError(evt, k, session), athletes: byKlub.get(k.id) ?? [] }));
}

// ---------- Sinkronkan data peserta dengan data klub & atlet ----------

export type SyncAdd = PickerAthlete & { klub_id: string; klub_name: string; class_preview: string | null };
export type SyncChange = { field: "name" | "gender" | "birth_year" | "class"; label: string; from: string | null; to: string | null };
export type SyncUpdate = { id: string; name: string; klub_name: string | null; changes: SyncChange[]; locked: string | null };
export type SyncReview = { id: string; name: string; klub_name: string | null; reason: string };
export type SyncPlan = { addJoined: SyncAdd[]; addNew: SyncAdd[]; updates: SyncUpdate[]; review: SyncReview[] };

type SyncParticipant = {
  id: string; athlete_id: string | null; klub_id: string | null; name: string; gender: "L" | "P"; birth_year: number | null;
  class: string | null; status: string; rank: number | null; result_status: string | null;
};

const squash = (v: string) => v.replace(/\s+/g, " ").trim();

/**
 * Bandingkan peserta event dengan data klub & atlet terbaru (sesuai cakupan sesi):
 * - addJoined: atlet baru yang memenuhi syarat dari klub yang sudah punya peserta di event;
 * - addNew: atlet dari klub yang belum punya peserta;
 * - updates: peserta tertaut atlet yang nama/jenis kelamin/tahun lahirnya berubah. Kelas ikut diperbarui hanya bila
 *   kelas peserta masih sama dengan kelas otomatis lama (tidak diubah manual). Peserta yang sudah punya hasil tidak
 *   diubah jenis kelamin/kelasnya;
 * - review: peserta yang atletnya nonaktif, pindah klub, atau datanya terhapus (tidak diubah otomatis).
 */
export async function computeSync(session: PesertaSession, evt: PesertaEvent, classMode: "auto" | "athlete" = "auto"): Promise<SyncPlan> {
  const supabase = await createServerSupabase();
  const PAGE = 1000;
  const parts: SyncParticipant[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data } = await supabase.from("event_participants")
      .select("id, athlete_id, klub_id, name, gender, birth_year, class, status, rank, result_status, source")
      .eq("event_id", evt.id).not("status", "in", "(pending,rejected,cancelled)").order("id").range(from, from + PAGE - 1);
    parts.push(...((data ?? []) as SyncParticipant[]));
    if ((data?.length ?? 0) < PAGE) break;
  }
  const klubs = await fetchPickerData(session, evt);
  const klubName = new Map(klubs.map((k) => [k.id, k.name]));
  const joined = new Set(parts.map((p) => p.klub_id).filter(Boolean) as string[]);
  const year = eventYear(evt);

  // Tambahan
  const addJoined: SyncAdd[] = [], addNew: SyncAdd[] = [];
  for (const k of klubs) {
    if (k.blocked) continue;
    for (const a of k.athletes) {
      if (a.registered || a.inactive || !a.gender) continue;
      const row: SyncAdd = { ...a, klub_id: k.id, klub_name: k.name, class_preview: classMode === "athlete" ? a.athlete_class ?? a.auto_class : a.auto_class ?? a.athlete_class };
      (joined.has(k.id) ? addJoined : addNew).push(row);
    }
  }

  // Perubahan data atlet
  type A = { id: string; klub_id: string; name: string; gender: string | null; status: string | null };
  const ids = [...new Set(parts.map((p) => p.athlete_id).filter(Boolean) as string[])];
  const athletes = new Map<string, A>(), birth = new Map<string, number | null>();
  for (let i = 0; i < ids.length; i += 300) {
    const chunk = ids.slice(i, i + 300);
    const [{ data: as }, { data: ps }] = await Promise.all([
      supabase.from("athletes").select("id, klub_id, name, gender, status").in("id", chunk),
      supabase.from("athlete_profiles").select("athlete_id, birth_date").in("athlete_id", chunk),
    ]);
    for (const a of (as ?? []) as A[]) athletes.set(a.id, a);
    for (const p of ps ?? []) birth.set(p.athlete_id as string, p.birth_date ? Number(String(p.birth_date).slice(0, 4)) : null);
  }

  const updates: SyncUpdate[] = [], review: SyncReview[] = [];
  for (const p of parts.sort((x, y) => x.name.localeCompare(y.name, "id"))) {
    if (!p.athlete_id) continue;
    const kn = p.klub_id ? klubName.get(p.klub_id) ?? null : null;
    const a = athletes.get(p.athlete_id);
    if (!a) { review.push({ id: p.id, name: p.name, klub_name: kn, reason: "Data atlet tidak ditemukan (dihapus atau di luar cakupan Anda)." }); continue; }
    if (a.klub_id !== p.klub_id) review.push({ id: p.id, name: p.name, klub_name: kn, reason: `Atlet kini tercatat di klub ${klubName.get(a.klub_id) ?? "lain"}.` });
    else if (a.status === "inactive") review.push({ id: p.id, name: p.name, klub_name: kn, reason: "Atlet berstatus tidak aktif." });

    const hasResult = p.rank != null || p.result_status != null;
    const changes: SyncChange[] = [];
    const name = squash(a.name);
    if (name.length >= 2 && name !== squash(p.name)) changes.push({ field: "name", label: "Nama", from: p.name, to: name });
    const gender = a.gender === "L" || a.gender === "P" ? a.gender : null;
    const by = birth.has(a.id) ? birth.get(a.id)! : p.birth_year;
    let locked: string | null = null;
    const genderChanged = Boolean(gender && gender !== p.gender);
    const byChanged = (by ?? null) !== (p.birth_year ?? null);
    if (genderChanged || byChanged) {
      if (genderChanged && hasResult) locked = "Sudah punya hasil: jenis kelamin & kelas tidak diubah.";
      else if (genderChanged) changes.push({ field: "gender", label: "Jenis kelamin", from: p.gender, to: gender });
      if (byChanged) changes.push({ field: "birth_year", label: "Tahun lahir", from: p.birth_year?.toString() ?? null, to: by?.toString() ?? null });
      // Kelas hanya ikut berubah bila sebelumnya sama dengan kelas otomatis (bukan diubah manual).
      const oldAuto = fitClass(suggestClass(p.gender, p.birth_year, year), evt.classes).cls;
      const newAuto = fitClass(suggestClass(genderChanged && !locked ? gender : p.gender, by, year), evt.classes).cls;
      if (!hasResult && newAuto && newAuto !== p.class && (!p.class || p.class === oldAuto)) changes.push({ field: "class", label: "Kelas", from: p.class, to: newAuto });
      else if (hasResult && byChanged && !locked) locked = "Sudah punya hasil: kelas tidak diubah.";
    }
    if (changes.length) updates.push({ id: p.id, name: p.name, klub_name: kn, changes, locked });
    // Hanya perubahan yang dikunci (sudah ada hasil): jangan diam-diam diabaikan, tampilkan untuk ditinjau.
    else if (locked) review.push({ id: p.id, name: p.name, klub_name: kn, reason: `Data atlet berubah (${genderChanged ? `jenis kelamin ${p.gender} → ${gender}` : "tahun lahir/kelas"}), tetapi peserta sudah punya hasil sehingga tidak diubah otomatis.` });
  }
  return { addJoined, addNew, updates, review };
}

// ---------- Kelas sesuai usia ----------

/** expected = kelas yang akan dipakai sistem untuk kelas peserta saat ini (sama dengan trigger 7000). */
export type ClassExpect = { age: number | null; approx: boolean; expected: string | null };

/**
 * Kelas yang seharusnya per peserta (aturan migrasi 6900, sama dengan trigger database):
 * usia pada tanggal event (tanggal lahir atlet bila tertaut, selain itu tahun event − tahun lahir) → kelas usia,
 * digeser ke kelas dibuka terdekat bila kelas usianya tidak dibuka.
 */
export async function expectedClasses(evt: PesertaEvent, rows: Pick<ParticipantRow, "id" | "athlete_id" | "gender" | "birth_year" | "class">[]): Promise<Map<string, ClassExpect>> {
  const supabase = await createServerSupabase();
  const ids = [...new Set(rows.map((r) => r.athlete_id).filter(Boolean) as string[])];
  const birth = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await supabase.from("athlete_profiles").select("athlete_id, birth_date").in("athlete_id", ids.slice(i, i + 300));
    for (const b of data ?? []) if (b.birth_date) birth.set(b.athlete_id as string, String(b.birth_date));
  }
  const at = evt.starts_at ?? new Date().toISOString().slice(0, 10), year = eventYear(evt);
  const out = new Map<string, ClassExpect>();
  for (const r of rows) {
    const b = r.athlete_id ? birth.get(r.athlete_id) : undefined;
    const age = b ? ageOn(b, at) : r.birth_year ? year - r.birth_year : null;
    out.set(r.id, { age, approx: !b, expected: resolveEventClass(r.class, classForAge(r.gender, age), age, evt.classes, r.gender).cls });
  }
  return out;
}
