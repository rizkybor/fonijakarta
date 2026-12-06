import "server-only";

import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { hideColumn, readLinkColumn, readValues, replaceValues, sheetsConfigured, writeLinkColumnAndFormats, writeValues, type LinkCell, type RichPart } from "@/lib/googleSheets";
import { SITE_URL } from "@/lib/site";

/**
 * Sinkron DUA ARAH antara SISDAT (tabel kas_transactions) dan Google Sheets "TABLE KAS - FONI DKI", tab "Buku Kas Master".
 * Baris transaksi mulai baris 13 (baris 12 = judul kolom). Kolom:
 *  A No | B Tanggal | C Tipe | D Kategori | E Keterangan | F Debit | G Kredit | H Saldo Kumulatif (rumus) | I Link Nota/Bukti | J PIC | K ID SISDAT (tersembunyi)
 *
 * Tarik (spreadsheet -> SISDAT): baris tanpa ID = transaksi baru; baris ber-ID = perbarui bila isinya berubah;
 *   transaksi yang sudah pernah tersinkron tetapi barisnya hilang dari spreadsheet = dihapus.
 * Dorong (SISDAT -> spreadsheet): tulis ulang seluruh baris urut tanggal beserta ID-nya.
 * Tab Dashboard & Laporan memakai rumus dari tab ini, jadi ikut terbarui otomatis.
 */
export const KAS_SPREADSHEET_ID = process.env.KAS_SPREADSHEET_ID || "1D8m1RjmXFUgi3xyvdpg6V6t23o0T0cLOHR2v2vY2txk";
export const KAS_SHEET = process.env.KAS_SHEET_NAME || "Buku Kas Master";
export const KAS_START_ROW = 13;
const HEADER_ROW = KAS_START_ROW - 1;
const MAX_ROW = 5000;
const ID_COL_INDEX = 10; // K
export const kasSheetUrl = `https://docs.google.com/spreadsheets/d/${KAS_SPREADSHEET_ID}/edit`;
const range = (from: string, to: string) => `'${KAS_SHEET}'!${from}:${to}`;
const txLink = (id: string) => `${SITE_URL}/admin/bendahara/${id}`;
const SISDAT_LINK_PREFIX = `${SITE_URL}/admin/bendahara/`;
const SISDAT_LABEL = "Bukti di SISDAT";
const NOTA_COL = "I", NOTA_COL_INDEX = 8;
/** Bagian sel "Link Nota / Bukti": catatan nota bertautan (bila ada) + tautan ke transaksi SISDAT (bila ada bukti terunggah). */
function notaCell(t: { id: string; nota_text: string | null; nota_url: string | null; files: number }): RichPart[] {
  const parts: RichPart[] = [];
  if (t.nota_text || t.nota_url) parts.push({ text: t.nota_text || "Nota", url: t.nota_url });
  if (t.files) { if (parts.length) parts.push({ text: " · " }); parts.push({ text: `${SISDAT_LABEL} (${t.files})`, url: txLink(t.id) }); }
  return parts;
}
/** Kebalikan notaCell: ambil catatan & tautan nota asli, abaikan bagian tautan SISDAT yang kami tulis sendiri. */
function parseNotaCell(c: LinkCell | undefined): { nota_text: string | null; nota_url: string | null } {
  if (!c) return { nota_text: null, nota_url: null };
  const text = c.text.replace(new RegExp(`\\s*·?\\s*${SISDAT_LABEL}( \\(\\d+\\))?$`), "").trim();
  const url = c.url && !c.url.startsWith(SISDAT_LINK_PREFIX) ? c.url : null;
  return { nota_text: text && !text.startsWith(SISDAT_LINK_PREFIX) ? text.slice(0, 200) : null, nota_url: url ? url.slice(0, 1000) : null };
}

export type KasSyncStatus = { ok: boolean | null; at: string | null; error: string | null; rows: number; lastOkAt?: string | null; pulled?: { inserted: number; updated: number; deleted: number } };

async function readStatus(): Promise<KasSyncStatus | null> {
  try { const { data } = await createAdminSupabase().from("site_settings").select("value").eq("key", "kas_sync").maybeSingle(); return (data?.value as KasSyncStatus) ?? null; } catch { return null; }
}
async function writeStatus(s: KasSyncStatus) {
  try { await createAdminSupabase().from("site_settings").upsert({ key: "kas_sync", value: s }, { onConflict: "key" }); } catch { /* status opsional */ }
}

type Tx = { id: string; tanggal: string; tipe: "pemasukan" | "pengeluaran"; kategori: string; keterangan: string; jumlah: number; pic: string | null; nota_text: string | null; nota_url: string | null; folder: string; created_at: string; kas_files: { id: string }[] };

const num = (v: unknown) => (typeof v === "number" ? v : Number(String(v ?? "").replace(/[^\d-]/g, "")) || 0);
const str = (v: unknown) => String(v ?? "").trim();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Nomor seri tanggal Sheets (hari sejak 1899-12-30) atau teks dd/mm/yyyy / yyyy-mm-dd -> yyyy-mm-dd */
function toIsoDate(v: unknown): string | null {
  if (typeof v === "number" && v > 20000) return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000).toISOString().slice(0, 10);
  const s = str(v);
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

type SheetTx = { id: string | null; tanggal: string; tipe: "pemasukan" | "pengeluaran"; kategori: string; keterangan: string; jumlah: number; pic: string | null; nota_text: string | null; nota_url: string | null };
function parseRow(v: unknown[], link?: LinkCell): SheetTx | null {
  const tanggal = toIsoDate(v[1]); const debit = num(v[5]), kredit = num(v[6]); const keterangan = str(v[4]);
  if (!tanggal || (!debit && !kredit) || !keterangan) return null;
  const t = str(v[2]).toLowerCase();
  const tipe = t.startsWith("pemasukan") || (!t && debit > 0 && !kredit) ? "pemasukan" : "pengeluaran";
  const nota = parseNotaCell(link ?? { text: str(v[NOTA_COL_INDEX]), url: null });
  const id = str(v[ID_COL_INDEX]);
  return {
    id: UUID.test(id) ? id.toLowerCase() : null, tanggal, tipe,
    kategori: (str(v[3]) || "Lainnya").slice(0, 80), keterangan: keterangan.slice(0, 300),
    jumlah: Math.abs(tipe === "pemasukan" ? debit || kredit : kredit || debit),
    pic: str(v[9]).slice(0, 80) || null,
    nota_text: nota.nota_text, nota_url: nota.nota_url,
  };
}

/** Tarik perubahan dari spreadsheet ke SISDAT. */
export async function pullKasFromSheet(userId: string | null): Promise<{ inserted: number; updated: number; deleted: number; skipped: number; error?: string }> {
  const out = { inserted: 0, updated: 0, deleted: 0, skipped: 0 };
  if (!sheetsConfigured()) return { ...out, error: "Akun layanan Google belum diatur di server." };
  try {
    const supabase = await createServerSupabase();
    const [values, { data, error }, status] = await Promise.all([
      readValues(KAS_SPREADSHEET_ID, range(`A${KAS_START_ROW}`, `K${MAX_ROW}`)),
      supabase.from("kas_transactions").select("id, tanggal, tipe, kategori, keterangan, jumlah, pic, nota_text, nota_url, folder, created_at, kas_files(id)"),
      readStatus(),
    ]);
    const links = values.length ? await readLinkColumn(KAS_SPREADSHEET_ID, KAS_SHEET, NOTA_COL, KAS_START_ROW, KAS_START_ROW + values.length - 1) : [];
    if (error) throw new Error(error.message);
    const db = new Map(((data ?? []) as unknown as Tx[]).map((t) => [t.id, t]));
    const seen = new Set<string>();
    const inserts: Record<string, unknown>[] = [];
    for (const [vi, v] of values.entries()) {
      const row = parseRow(v, links[vi]);
      if (!row) { if (v.some((c) => str(c))) out.skipped++; continue; }
      if (row.id && db.has(row.id)) {
        seen.add(row.id);
        const cur = db.get(row.id)!;
        const nota = row.nota_text;
        // Tautan: pakai tautan dari spreadsheet; bila sel tidak bertautan tetapi teksnya sama, pertahankan tautan SISDAT
        const notaUrl = row.nota_url ?? ((cur.nota_text ?? null) === nota ? cur.nota_url ?? null : null);
        const changed = cur.tanggal !== row.tanggal || cur.tipe !== row.tipe || cur.kategori !== row.kategori || cur.keterangan !== row.keterangan
          || Number(cur.jumlah) !== row.jumlah || (cur.pic ?? null) !== row.pic || (cur.nota_text ?? null) !== nota || (cur.nota_url ?? null) !== notaUrl;
        if (changed) {
          const { error: uerr } = await supabase.from("kas_transactions").update({ tanggal: row.tanggal, tipe: row.tipe, kategori: row.kategori, keterangan: row.keterangan, jumlah: row.jumlah, pic: row.pic, nota_text: nota, nota_url: notaUrl }).eq("id", row.id);
          if (uerr) throw new Error(uerr.message);
          out.updated++;
        }
      } else {
        // Baris tanpa ID yang isinya sama persis dengan transaksi SISDAT (mis. dorong sebelumnya gagal menulis ID) = transaksi yang sama
        const twin = [...db.values()].find((t) => !seen.has(t.id) && t.tanggal === row.tanggal && t.tipe === row.tipe && Number(t.jumlah) === row.jumlah && t.keterangan === row.keterangan);
        if (twin) { seen.add(twin.id); continue; }
        inserts.push({ tanggal: row.tanggal, tipe: row.tipe, kategori: row.kategori, keterangan: row.keterangan, jumlah: row.jumlah, pic: row.pic, nota_text: row.nota_text, nota_url: row.nota_url, created_by: userId });
      }
    }
    if (inserts.length) {
      const { error: ierr } = await supabase.from("kas_transactions").insert(inserts);
      if (ierr) throw new Error(ierr.message);
      out.inserted = inserts.length;
    }
    // Hapus: hanya transaksi yang sudah pernah tersinkron (dibuat sebelum sinkron berhasil terakhir) dan barisnya hilang.
    // Pengaman: bila spreadsheet terbaca kosong padahal SISDAT berisi data, jangan menghapus apa pun.
    const lastOk = status?.lastOkAt ? Date.parse(status.lastOkAt) : NaN;
    const sheetHasIds = values.some((v) => UUID.test(str(v[ID_COL_INDEX])));
    if (!Number.isNaN(lastOk) && sheetHasIds) {
      const gone = [...db.values()].filter((t) => !seen.has(t.id) && Date.parse(t.created_at) < lastOk);
      if (gone.length && gone.length < Math.max(3, db.size)) {
        const { error: derr } = await supabase.from("kas_transactions").delete().in("id", gone.map((t) => t.id));
        if (derr) throw new Error(derr.message);
        for (const t of gone) {
          const { data: objs } = await supabase.storage.from("dokumen").list(`kas/${t.folder}`);
          if (objs?.length) await supabase.storage.from("dokumen").remove(objs.map((o) => `kas/${t.folder}/${o.name}`));
        }
        out.deleted = gone.length;
      }
    }
    return out;
  } catch (e) {
    return { ...out, error: (e instanceof Error ? e.message : String(e)).slice(0, 300) };
  }
}

/** Tulis ulang seluruh baris transaksi di spreadsheet (urut tanggal) beserta ID tersembunyi. */
export async function pushKasToSheet(): Promise<{ rows: number; error?: string }> {
  if (!sheetsConfigured()) return { rows: 0, error: "Akun layanan Google belum diatur di server." };
  try {
    const supabase = await createServerSupabase();
    const { data, error } = await supabase.from("kas_transactions").select("id, tanggal, tipe, kategori, keterangan, jumlah, pic, nota_text, nota_url, kas_files(id)").order("tanggal").order("created_at");
    if (error) throw new Error(error.message);
    const txs = (data ?? []) as unknown as Tx[];
    const rows = txs.map((t, i) => {
      const r = KAS_START_ROW + i;
      const masuk = t.tipe === "pemasukan";
      // Kolom I diisi terpisah sebagai teks bertautan (writeLinkColumnAndFormats)
      return [i + 1, t.tanggal, masuk ? "Pemasukan" : "Pengeluaran", t.kategori, t.keterangan, masuk ? Number(t.jumlah) : "", masuk ? "" : Number(t.jumlah), `=SUM(F$${KAS_START_ROW}:F${r})-SUM(G$${KAS_START_ROW}:G${r})`, "", t.pic ?? "", t.id];
    });
    await writeValues(KAS_SPREADSHEET_ID, range(`K${HEADER_ROW}`, `K${HEADER_ROW}`), [["ID SISDAT (jangan diubah)"]]);
    await replaceValues(KAS_SPREADSHEET_ID, range(`A${KAS_START_ROW}`, `K${MAX_ROW}`), range(`A${KAS_START_ROW}`, `K${KAS_START_ROW + Math.max(rows.length, 1) - 1}`), rows);
    await writeLinkColumnAndFormats(KAS_SPREADSHEET_ID, KAS_SHEET, KAS_START_ROW - 1, NOTA_COL_INDEX,
      txs.map((t) => notaCell({ id: t.id, nota_text: t.nota_text, nota_url: t.nota_url, files: t.kas_files?.length ?? 0 })),
      { dateCol: 1, moneyCols: [5, 7] });
    await hideColumn(KAS_SPREADSHEET_ID, KAS_SHEET, ID_COL_INDEX).catch(() => undefined);
    return { rows: rows.length };
  } catch (e) {
    return { rows: 0, error: (e instanceof Error ? e.message : String(e)).slice(0, 300) };
  }
}

/** Sinkron dua arah: tarik dulu (agar perubahan di spreadsheet tidak tertimpa), lalu dorong. */
export async function syncKas(userId: string | null): Promise<KasSyncStatus> {
  const prev = await readStatus();
  const at = new Date().toISOString();
  if (!sheetsConfigured()) {
    const s = { ...(prev ?? { rows: 0 }), ok: false, at, error: "Akun layanan Google belum diatur di server.", rows: prev?.rows ?? 0 };
    await writeStatus(s); return s;
  }
  const pulled = await pullKasFromSheet(userId);
  if (pulled.error) {
    const s = { ok: false, at, error: `Tarik data gagal: ${pulled.error}`, rows: prev?.rows ?? 0, lastOkAt: prev?.lastOkAt ?? null };
    await writeStatus(s); return s;
  }
  const pushed = await pushKasToSheet();
  const s: KasSyncStatus = pushed.error
    ? { ok: false, at, error: `Tulis ke spreadsheet gagal: ${pushed.error}`, rows: prev?.rows ?? 0, lastOkAt: prev?.lastOkAt ?? null, pulled }
    : { ok: true, at, error: null, rows: pushed.rows, lastOkAt: at, pulled };
  await writeStatus(s);
  return s;
}

/** Sinkron otomatis saat halaman dibuka bila sinkron terakhir sudah lewat `maxAgeMs`. */
export async function syncKasIfStale(userId: string, maxAgeMs = 3 * 60_000): Promise<KasSyncStatus | null> {
  if (!sheetsConfigured()) return null;
  const s = await readStatus();
  if (s?.at && Date.now() - Date.parse(s.at) < maxAgeMs) return s;
  return syncKas(userId);
}

/** Dipakai Server Action simpan/hapus: setelah tarik (sebelum menulis) dan penulisan SISDAT, dorong lalu catat status. */
export async function pushAndRecord(pulled: Awaited<ReturnType<typeof pullKasFromSheet>>): Promise<KasSyncStatus> {
  const prev = await readStatus();
  const at = new Date().toISOString();
  if (!sheetsConfigured()) { const s = { ok: false, at, error: "Akun layanan Google belum diatur di server.", rows: prev?.rows ?? 0, lastOkAt: prev?.lastOkAt ?? null }; await writeStatus(s); return s; }
  const pushed = await pushKasToSheet();
  const pullErr = pulled.error ? `Tarik data gagal: ${pulled.error}` : null;
  const s: KasSyncStatus = pushed.error
    ? { ok: false, at, error: `Tulis ke spreadsheet gagal: ${pushed.error}`, rows: prev?.rows ?? 0, lastOkAt: prev?.lastOkAt ?? null, pulled }
    // Bila tarik gagal tetapi dorong berhasil, tandai gagal agar penghapusan tidak salah menilai baris yang belum tertarik
    : { ok: !pullErr, at, error: pullErr, rows: pushed.rows, lastOkAt: pullErr ? prev?.lastOkAt ?? null : at, pulled };
  await writeStatus(s);
  return s;
}


/** Ambil ID spreadsheet dari URL atau ID mentah. */
export const spreadsheetIdOf = (v: string) => (v.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/)?.[1] ?? (/^[A-Za-z0-9_-]{20,}$/.test(v.trim()) ? v.trim() : null));

/**
 * Pulihkan tautan nota dari SALINAN spreadsheet (mis. File > Riwayat versi > versi sebelum sinkron > Buat salinan).
 * Baris dicocokkan dengan transaksi SISDAT lewat ID SISDAT (kolom K, bila ada) atau isi (tanggal, tipe, jumlah, keterangan).
 * Hanya mengisi transaksi yang belum punya tautan. Setelah itu spreadsheet utama ditulis ulang.
 */
export async function restoreKasLinks(copyRef: string): Promise<{ restored: number; withLink: number; error?: string }> {
  const id = spreadsheetIdOf(copyRef);
  if (!id) return { restored: 0, withLink: 0, error: "Tautan atau ID spreadsheet salinan tidak valid." };
  if (id === KAS_SPREADSHEET_ID) return { restored: 0, withLink: 0, error: "Itu spreadsheet utama. Gunakan SALINAN versi lama (sebelum sinkron pertama)." };
  try {
    const supabase = await createServerSupabase();
    const values = await readValues(id, range(`A${KAS_START_ROW}`, `K${MAX_ROW}`));
    const links = values.length ? await readLinkColumn(id, KAS_SHEET, NOTA_COL, KAS_START_ROW, KAS_START_ROW + values.length - 1) : [];
    const { data, error } = await supabase.from("kas_transactions").select("id, tanggal, tipe, keterangan, jumlah, nota_text, nota_url");
    if (error) throw new Error(error.message);
    const db = (data ?? []) as { id: string; tanggal: string; tipe: string; keterangan: string; jumlah: number; nota_text: string | null; nota_url: string | null }[];
    const used = new Set<string>(); let restored = 0, withLink = 0;
    for (const [i, v] of values.entries()) {
      const row = parseRow(v, links[i]);
      if (!row?.nota_url) continue;
      withLink++;
      const match = (row.id && db.find((t) => t.id === row.id && !used.has(t.id)))
        || db.find((t) => !used.has(t.id) && t.tanggal === row.tanggal && t.tipe === row.tipe && Number(t.jumlah) === row.jumlah && t.keterangan === row.keterangan);
      if (!match) continue;
      used.add(match.id);
      if (match.nota_url) continue;
      const { error: uerr } = await supabase.from("kas_transactions").update({ nota_url: row.nota_url, nota_text: match.nota_text ?? row.nota_text }).eq("id", match.id);
      if (uerr) throw new Error(uerr.message);
      restored++;
    }
    return { restored, withLink };
  } catch (e) {
    return { restored: 0, withLink: 0, error: (e instanceof Error ? e.message : String(e)).slice(0, 300) };
  }
}
