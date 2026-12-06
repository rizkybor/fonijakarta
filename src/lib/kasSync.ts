import "server-only";

import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { hideColumn, readValues, replaceValues, sheetsConfigured, writeValues } from "@/lib/googleSheets";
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

export type KasSyncStatus = { ok: boolean | null; at: string | null; error: string | null; rows: number; lastOkAt?: string | null; pulled?: { inserted: number; updated: number; deleted: number } };

async function readStatus(): Promise<KasSyncStatus | null> {
  try { const { data } = await createAdminSupabase().from("site_settings").select("value").eq("key", "kas_sync").maybeSingle(); return (data?.value as KasSyncStatus) ?? null; } catch { return null; }
}
async function writeStatus(s: KasSyncStatus) {
  try { await createAdminSupabase().from("site_settings").upsert({ key: "kas_sync", value: s }, { onConflict: "key" }); } catch { /* status opsional */ }
}

type Tx = { id: string; tanggal: string; tipe: "pemasukan" | "pengeluaran"; kategori: string; keterangan: string; jumlah: number; pic: string | null; nota_text: string | null; folder: string; created_at: string; kas_files: { id: string }[] };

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

type SheetTx = { id: string | null; tanggal: string; tipe: "pemasukan" | "pengeluaran"; kategori: string; keterangan: string; jumlah: number; pic: string | null; nota_text: string | null };
function parseRow(v: unknown[]): SheetTx | null {
  const tanggal = toIsoDate(v[1]); const debit = num(v[5]), kredit = num(v[6]); const keterangan = str(v[4]);
  if (!tanggal || (!debit && !kredit) || !keterangan) return null;
  const t = str(v[2]).toLowerCase();
  const tipe = t.startsWith("pemasukan") || (!t && debit > 0 && !kredit) ? "pemasukan" : "pengeluaran";
  const nota = str(v[8]);
  const id = str(v[ID_COL_INDEX]);
  return {
    id: UUID.test(id) ? id.toLowerCase() : null, tanggal, tipe,
    kategori: (str(v[3]) || "Lainnya").slice(0, 80), keterangan: keterangan.slice(0, 300),
    jumlah: Math.abs(tipe === "pemasukan" ? debit || kredit : kredit || debit),
    pic: str(v[9]).slice(0, 80) || null,
    // Tautan transaksi SISDAT yang kami tulis sendiri bukan "catatan nota"
    nota_text: nota && !nota.startsWith(`${SITE_URL}/admin/bendahara/`) ? nota.slice(0, 200) : null,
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
      supabase.from("kas_transactions").select("id, tanggal, tipe, kategori, keterangan, jumlah, pic, nota_text, folder, created_at, kas_files(id)"),
      readStatus(),
    ]);
    if (error) throw new Error(error.message);
    const db = new Map(((data ?? []) as unknown as Tx[]).map((t) => [t.id, t]));
    const seen = new Set<string>();
    const inserts: Record<string, unknown>[] = [];
    for (const v of values) {
      const row = parseRow(v);
      if (!row) { if (v.some((c) => str(c))) out.skipped++; continue; }
      if (row.id && db.has(row.id)) {
        seen.add(row.id);
        const cur = db.get(row.id)!;
        // nota_text: pertahankan isi SISDAT bila sel spreadsheet berisi tautan SISDAT
        const nota = row.nota_text ?? (cur.kas_files?.length ? cur.nota_text : null);
        const changed = cur.tanggal !== row.tanggal || cur.tipe !== row.tipe || cur.kategori !== row.kategori || cur.keterangan !== row.keterangan
          || Number(cur.jumlah) !== row.jumlah || (cur.pic ?? null) !== row.pic || (cur.nota_text ?? null) !== nota;
        if (changed) {
          const { error: uerr } = await supabase.from("kas_transactions").update({ tanggal: row.tanggal, tipe: row.tipe, kategori: row.kategori, keterangan: row.keterangan, jumlah: row.jumlah, pic: row.pic, nota_text: nota }).eq("id", row.id);
          if (uerr) throw new Error(uerr.message);
          out.updated++;
        }
      } else {
        // Baris tanpa ID yang isinya sama persis dengan transaksi SISDAT (mis. dorong sebelumnya gagal menulis ID) = transaksi yang sama
        const twin = [...db.values()].find((t) => !seen.has(t.id) && t.tanggal === row.tanggal && t.tipe === row.tipe && Number(t.jumlah) === row.jumlah && t.keterangan === row.keterangan);
        if (twin) { seen.add(twin.id); continue; }
        inserts.push({ tanggal: row.tanggal, tipe: row.tipe, kategori: row.kategori, keterangan: row.keterangan, jumlah: row.jumlah, pic: row.pic, nota_text: row.nota_text, created_by: userId });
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
    const { data, error } = await supabase.from("kas_transactions").select("id, tanggal, tipe, kategori, keterangan, jumlah, pic, nota_text, kas_files(id)").order("tanggal").order("created_at");
    if (error) throw new Error(error.message);
    const txs = (data ?? []) as unknown as Tx[];
    const rows = txs.map((t, i) => {
      const r = KAS_START_ROW + i;
      const masuk = t.tipe === "pemasukan";
      const bukti = t.kas_files?.length ? txLink(t.id) : t.nota_text ?? "";
      return [i + 1, t.tanggal, masuk ? "Pemasukan" : "Pengeluaran", t.kategori, t.keterangan, masuk ? Number(t.jumlah) : "", masuk ? "" : Number(t.jumlah), `=SUM(F$${KAS_START_ROW}:F${r})-SUM(G$${KAS_START_ROW}:G${r})`, bukti, t.pic ?? "", t.id];
    });
    await writeValues(KAS_SPREADSHEET_ID, range(`K${HEADER_ROW}`, `K${HEADER_ROW}`), [["ID SISDAT (jangan diubah)"]]);
    await replaceValues(KAS_SPREADSHEET_ID, range(`A${KAS_START_ROW}`, `K${MAX_ROW}`), range(`A${KAS_START_ROW}`, `K${KAS_START_ROW + Math.max(rows.length, 1) - 1}`), rows);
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
