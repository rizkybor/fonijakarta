import "server-only";

import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { hideColumn, readLinkColumn, readValues, replaceValues, sheetsConfigured, writeLinkColumnAndFormats, writeValues, type LinkCell, type RichPart } from "@/lib/googleSheets";
import { SITE_URL } from "@/lib/site";
import { BULAN_ID, KATEGORI_KEYS, SURAT_KATEGORI, formatTanggalId, type SuratKategori } from "@/lib/validations/surat";

/**
 * Sinkron DUA ARAH antara SISDAT (tabel surat) dan Google Sheets "Surat-surat" (tab S. INTERNAL, S. EKSTERNAL, S. LAINNYA).
 * Setiap tab: baris judul "NO" di kolom B (dicari otomatis), lalu baris sub-judul dan baris EXAMPLE; data mulai judul+3.
 * Kolom: B No | C Tanggal keluar | E Nomor | F / | G Sifat | H / | I Jenis | J / | K Org | L / | M Bulan | N / | O Tahun |
 *        Q Perihal | R Ditujukan | S Instansi | T PIC FU | U A.N FU | V Lampiran | W Keterangan | X Link | Y ID SISDAT (tersembunyi)
 * Nilai dibaca berformat & ditulis RAW agar "001" dan "22 Mei 2026" tidak berubah. Tautan kolom Link dibaca & ditulis ulang.
 */
export const SURAT_SPREADSHEET_ID = process.env.SURAT_SPREADSHEET_ID || "1eV76GVwGr32ByJbGlhsLMxjYS7dsU9VYWYvnvQWbomY";
export const suratSheetUrl = `https://docs.google.com/spreadsheets/d/${SURAT_SPREADSHEET_ID}/edit`;
const MAX_ROW = 3000;
const X = 22, Y = 23; // indeks relatif kolom B (B=0): X = Link, Y = ID
const LINK_COL = "X", ID_COL_ABS = 24; // kolom Y = indeks 24 dari A
const SISDAT_PREFIX = `${SITE_URL}/admin/surat/`;
const SISDAT_LABEL = "Berkas di SISDAT";
const r = (tab: string, from: string, to: string) => `'${tab}'!${from}:${to}`;

export type SuratSyncStatus = { ok: boolean | null; at: string | null; error: string | null; rows: number; lastOkAt?: string | null; pulled?: { inserted: number; updated: number; deleted: number } };
async function readStatus(): Promise<SuratSyncStatus | null> {
  try { const { data } = await createAdminSupabase().from("site_settings").select("value").eq("key", "surat_sync").maybeSingle(); return (data?.value as SuratSyncStatus) ?? null; } catch { return null; }
}
async function writeStatus(s: SuratSyncStatus) {
  try { await createAdminSupabase().from("site_settings").upsert({ key: "surat_sync", value: s }, { onConflict: "key" }); } catch { /* opsional */ }
}

const str = (v: unknown) => String(v ?? "").trim();
const nul = (v: unknown, max: number) => { const s = str(v); return s ? s.slice(0, max) : null; };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "22 Mei 2026", "04 Juni 2026", "22 November" (+tahun dari kolom O), "2026-05-22", "22/05/2026" -> yyyy-mm-dd */
function parseTanggal(v: string, tahun: number | null): string | null {
  const s = v.trim(); if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s*(\d{4})?$/);
  if (m) {
    const bi = BULAN_ID.findIndex((b) => b.toLowerCase().startsWith(m![2].toLowerCase().slice(0, 3)));
    const y = m[3] ? Number(m[3]) : tahun;
    if (bi >= 0 && y) return `${y}-${String(bi + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

type DbSurat = { id: string; kategori: SuratKategori; nomor: string; sifat: string; jenis: string; org: string; bulan: string; tahun: number | null; tanggal: string | null; tanggal_text: string | null; perihal: string; ditujukan: string | null; instansi: string | null; pic_kontak: string | null; an_fu: string | null; lampiran: string | null; keterangan: string | null; link_text: string | null; link_url: string | null; folder: string; created_at: string; surat_files?: { id: string }[] };
type SheetSurat = Omit<DbSurat, "id" | "folder" | "created_at" | "surat_files"> & { id: string | null };
const FIELDS = ["kategori", "nomor", "sifat", "jenis", "org", "bulan", "tahun", "tanggal", "tanggal_text", "perihal", "ditujukan", "instansi", "pic_kontak", "an_fu", "lampiran", "keterangan", "link_text", "link_url"] as const;

function parseLink(c: LinkCell | undefined, fallback: string): { link_text: string | null; link_url: string | null } {
  const text = (c?.text ?? fallback).replace(new RegExp(`\\s*·?\\s*${SISDAT_LABEL}( \\(\\d+\\))?$`), "").trim();
  const url = c?.url && !c.url.startsWith(SISDAT_PREFIX) ? c.url : null;
  return { link_text: text ? text.slice(0, 200) : null, link_url: url ? url.slice(0, 1000) : null };
}
function parseRow(kategori: SuratKategori, v: unknown[], link?: LinkCell): SheetSurat | null {
  const perihal = str(v[15]), tanggalRaw = str(v[1]), nomor = str(v[3]);
  if (!perihal && !(tanggalRaw && nomor)) return null; // baris kosong / templat
  const tahun = Number(str(v[13])) || null;
  const tanggal = parseTanggal(tanggalRaw, tahun);
  const l = parseLink(link, str(v[X]));
  const id = str(v[Y]);
  return {
    id: UUID.test(id) ? id.toLowerCase() : null, kategori,
    nomor: nomor || "-", sifat: str(v[5]), jenis: str(v[7]), org: str(v[9]), bulan: str(v[11]), tahun,
    tanggal, tanggal_text: tanggal ? null : nul(tanggalRaw, 60),
    perihal: perihal.slice(0, 600), ditujukan: nul(v[16], 300), instansi: nul(v[17], 300), pic_kontak: nul(v[18], 80), an_fu: nul(v[19], 120),
    lampiran: nul(v[20], 80), keterangan: nul(v[21], 300), ...l,
  };
}

/** Baris judul "NO" di kolom B (1-based). */
async function headerRow(tab: string): Promise<number> {
  const col = await readValues(SURAT_SPREADSHEET_ID, r(tab, "B1", "B40"), "FORMATTED_VALUE");
  const i = col.findIndex((x) => str(x[0]).toUpperCase() === "NO");
  if (i < 0) throw new Error(`Baris judul "NO" tidak ditemukan di tab ${tab}.`);
  return i + 1;
}

export async function pullSuratFromSheet(userId: string | null): Promise<{ inserted: number; updated: number; deleted: number; error?: string }> {
  const out = { inserted: 0, updated: 0, deleted: 0 };
  if (!sheetsConfigured()) return { ...out, error: "Akun layanan Google belum diatur di server." };
  try {
    const supabase = await createServerSupabase();
    const [{ data, error }, status] = await Promise.all([
      supabase.from("surat").select("*, surat_files(id)"),
      readStatus(),
    ]);
    if (error) throw new Error(error.message);
    const db = new Map(((data ?? []) as unknown as DbSurat[]).map((t) => [t.id, t]));
    const seen = new Set<string>(); const inserts: Record<string, unknown>[] = [];
    let sheetHasIds = false;
    for (const k of KATEGORI_KEYS) {
      const tab = SURAT_KATEGORI[k].tab;
      const start = (await headerRow(tab)) + 3;
      const values = await readValues(SURAT_SPREADSHEET_ID, r(tab, `B${start}`, `Y${MAX_ROW}`), "FORMATTED_VALUE");
      const links = values.length ? await readLinkColumn(SURAT_SPREADSHEET_ID, tab, LINK_COL, start, start + values.length - 1) : [];
      for (const [i, v] of values.entries()) {
        const row = parseRow(k, v, links[i]);
        if (!row) continue;
        if (row.id) sheetHasIds = true;
        const cur = row.id ? db.get(row.id) : undefined;
        if (cur) {
          seen.add(cur.id);
          // Tautan: bila sel tidak bertautan tetapi teksnya sama, pertahankan tautan SISDAT
          const next = { ...row, link_url: row.link_url ?? ((cur.link_text ?? null) === row.link_text ? cur.link_url : null) };
          const changed = FIELDS.some((f) => String(cur[f] ?? "") !== String(next[f] ?? ""));
          if (changed) {
            const patch = Object.fromEntries(FIELDS.map((f) => [f, next[f]]));
            const { error: uerr } = await supabase.from("surat").update(patch).eq("id", cur.id);
            if (uerr) throw new Error(uerr.message);
            out.updated++;
          }
        } else {
          // Baris tanpa ID yang isinya sama dengan surat SISDAT (mis. tulis ID sebelumnya gagal) = surat yang sama
          const twin = [...db.values()].find((t) => !seen.has(t.id) && t.kategori === k && t.nomor === row.nomor && (t.tahun ?? null) === row.tahun && t.perihal === row.perihal);
          if (twin) { seen.add(twin.id); continue; }
          inserts.push({ ...Object.fromEntries(FIELDS.map((f) => [f, row[f]])), created_by: userId });
        }
      }
    }
    if (inserts.length) {
      const { error: ierr } = await supabase.from("surat").insert(inserts);
      if (ierr) throw new Error(ierr.message);
      out.inserted = inserts.length;
    }
    const lastOk = status?.lastOkAt ? Date.parse(status.lastOkAt) : NaN;
    if (!Number.isNaN(lastOk) && sheetHasIds) {
      const gone = [...db.values()].filter((t) => !seen.has(t.id) && Date.parse(t.created_at) < lastOk);
      if (gone.length && gone.length < Math.max(3, db.size)) {
        const { error: derr } = await supabase.from("surat").delete().in("id", gone.map((t) => t.id));
        if (derr) throw new Error(derr.message);
        for (const t of gone) {
          const { data: objs } = await supabase.storage.from("dokumen").list(`surat/${t.folder}`);
          if (objs?.length) await supabase.storage.from("dokumen").remove(objs.map((o) => `surat/${t.folder}/${o.name}`));
        }
        out.deleted = gone.length;
      }
    }
    return out;
  } catch (e) {
    return { ...out, error: (e instanceof Error ? e.message : String(e)).slice(0, 300) };
  }
}

const nomorKey = (n: string) => { const x = parseInt(n, 10); return Number.isNaN(x) ? Number.MAX_SAFE_INTEGER : x; };

export async function pushSuratToSheet(): Promise<{ rows: number; error?: string }> {
  if (!sheetsConfigured()) return { rows: 0, error: "Akun layanan Google belum diatur di server." };
  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase.from("surat").select("*, surat_files(id)");
    if (error) throw new Error(error.message);
    const all = (data ?? []) as unknown as DbSurat[];
    let total = 0;
    for (const k of KATEGORI_KEYS) {
      const tab = SURAT_KATEGORI[k].tab;
      const head = await headerRow(tab), start = head + 3;
      const list = all.filter((t) => t.kategori === k).sort((a, b) => (a.tahun ?? 0) - (b.tahun ?? 0) || nomorKey(a.nomor) - nomorKey(b.nomor) || String(a.tanggal ?? "").localeCompare(String(b.tanggal ?? "")) || a.created_at.localeCompare(b.created_at));
      const rows = list.map((t, i) => [i + 1, t.tanggal ? formatTanggalId(t.tanggal) : t.tanggal_text ?? "", "", t.nomor, "/", t.sifat, "/", t.jenis, "/", t.org, "/", t.bulan, "/", t.tahun ?? "", "",
        t.perihal, t.ditujukan ?? "", t.instansi ?? "", t.pic_kontak ?? "", t.an_fu ?? "", t.lampiran ?? "", t.keterangan ?? "", "", t.id]);
      await writeValues(SURAT_SPREADSHEET_ID, r(tab, `Y${head}`, `Y${head}`), [["ID SISDAT (jangan diubah)"]]);
      await replaceValues(SURAT_SPREADSHEET_ID, r(tab, `B${start}`, `Y${MAX_ROW}`), r(tab, `B${start}`, `Y${start + Math.max(rows.length, 1) - 1}`), rows, "RAW");
      const cells: RichPart[][] = list.map((t) => {
        const parts: RichPart[] = [];
        if (t.link_text || t.link_url) parts.push({ text: t.link_text || "Buka", url: t.link_url });
        const n = t.surat_files?.length ?? 0;
        if (n) { if (parts.length) parts.push({ text: " · " }); parts.push({ text: `${SISDAT_LABEL} (${n})`, url: `${SISDAT_PREFIX}${t.id}` }); }
        return parts;
      });
      await writeLinkColumnAndFormats(SURAT_SPREADSHEET_ID, tab, start - 1, 23, cells);
      await hideColumn(SURAT_SPREADSHEET_ID, tab, ID_COL_ABS).catch(() => undefined);
      total += rows.length;
    }
    return { rows: total };
  } catch (e) {
    return { rows: 0, error: (e instanceof Error ? e.message : String(e)).slice(0, 300) };
  }
}

export async function syncSurat(userId: string | null): Promise<SuratSyncStatus> {
  const prev = await readStatus(); const at = new Date().toISOString();
  if (!sheetsConfigured()) { const s = { ok: false, at, error: "Akun layanan Google belum diatur di server.", rows: prev?.rows ?? 0, lastOkAt: prev?.lastOkAt ?? null }; await writeStatus(s); return s; }
  const pulled = await pullSuratFromSheet(userId);
  if (pulled.error) { const s = { ok: false, at, error: `Tarik data gagal: ${pulled.error}`, rows: prev?.rows ?? 0, lastOkAt: prev?.lastOkAt ?? null }; await writeStatus(s); return s; }
  const pushed = await pushSuratToSheet();
  const s: SuratSyncStatus = pushed.error ? { ok: false, at, error: `Tulis ke spreadsheet gagal: ${pushed.error}`, rows: prev?.rows ?? 0, lastOkAt: prev?.lastOkAt ?? null, pulled } : { ok: true, at, error: null, rows: pushed.rows, lastOkAt: at, pulled };
  await writeStatus(s); return s;
}

export async function pushAndRecordSurat(pulled: Awaited<ReturnType<typeof pullSuratFromSheet>>): Promise<SuratSyncStatus> {
  const prev = await readStatus(); const at = new Date().toISOString();
  if (!sheetsConfigured()) { const s = { ok: false, at, error: "Akun layanan Google belum diatur di server.", rows: prev?.rows ?? 0, lastOkAt: prev?.lastOkAt ?? null }; await writeStatus(s); return s; }
  const pushed = await pushSuratToSheet();
  const pullErr = pulled.error ? `Tarik data gagal: ${pulled.error}` : null;
  const s: SuratSyncStatus = pushed.error
    ? { ok: false, at, error: `Tulis ke spreadsheet gagal: ${pushed.error}`, rows: prev?.rows ?? 0, lastOkAt: prev?.lastOkAt ?? null, pulled }
    : { ok: !pullErr, at, error: pullErr, rows: pushed.rows, lastOkAt: pullErr ? prev?.lastOkAt ?? null : at, pulled };
  await writeStatus(s); return s;
}

export async function syncSuratIfStale(userId: string, maxAgeMs = 3 * 60_000): Promise<SuratSyncStatus | null> {
  if (!sheetsConfigured()) return null;
  const s = await readStatus();
  if (s?.at && Date.now() - Date.parse(s.at) < maxAgeMs) return s;
  return syncSurat(userId);
}
