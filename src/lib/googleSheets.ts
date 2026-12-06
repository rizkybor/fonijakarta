import "server-only";

import { createSign } from "node:crypto";

/**
 * Klien Google Sheets API minimal dengan akun layanan (service account), tanpa dependensi tambahan.
 * Env:
 *  - GOOGLE_SERVICE_ACCOUNT_EMAIL        mis. sisdat-kas@proyek.iam.gserviceaccount.com
 *  - GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY  isi "private_key" dari berkas JSON (boleh dengan \n literal)
 * Spreadsheet harus dibagikan ke email akun layanan sebagai Editor.
 */
const SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const API = "https://sheets.googleapis.com/v4/spreadsheets";

export const sheetsConfigured = () => Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY);
export const serviceAccountEmail = () => process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? null;

let cached: { token: string; exp: number } | null = null;

/**
 * Normalisasi kunci privat dari env. Menerima berbagai cara tempel yang umum di Vercel/.env:
 *  - diapit kutip ganda/tunggal, dengan "\n" literal atau baris baru asli, CRLF
 *  - seluruh isi berkas JSON akun layanan (diambil field private_key)
 *  - base64 dari kunci PEM
 * Mengembalikan PEM berformat baku (header, isi per 64 karakter, footer).
 */
export function normalizePrivateKey(raw: string | undefined): string | null {
  if (!raw) return null;
  let v = raw.trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1).trim();
  if (v.startsWith("{")) { try { v = String((JSON.parse(v) as { private_key?: string }).private_key ?? ""); } catch { /* bukan JSON */ } }
  v = v.replace(/\\r/g, "").replace(/\\n/g, "\n").replace(/\r/g, "");
  if (!v.includes("-----BEGIN")) {
    try { const dec = Buffer.from(v, "base64").toString("utf8"); if (dec.includes("-----BEGIN")) v = dec; } catch { /* bukan base64 */ }
  }
  const m = v.match(/-----BEGIN ([A-Z ]*PRIVATE KEY)-----([\s\S]*?)-----END \1-----/);
  if (!m) return null;
  const body = m[2].replace(/[^A-Za-z0-9+/=]/g, "");
  return `-----BEGIN ${m[1]}-----\n${body.match(/.{1,64}/g)?.join("\n") ?? ""}\n-----END ${m[1]}-----\n`;
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

async function accessToken(): Promise<string> {
  if (cached && cached.exp - 60 > Date.now() / 1000) return cached.token;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = normalizePrivateKey(process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY);
  if (!email || !process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) throw new Error("Akun layanan Google belum diatur (GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY).");
  if (!key) throw new Error("Format GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY tidak dikenali. Tempel nilai private_key dari berkas JSON (diawali -----BEGIN PRIVATE KEY-----), atau tempel seluruh isi berkas JSON.");
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: email, scope: SCOPE, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  let sig: Buffer;
  try {
    const signer = createSign("RSA-SHA256");
    signer.update(`${head}.${claim}`);
    sig = signer.sign(key);
  } catch {
    throw new Error("Kunci privat akun layanan tidak bisa dibaca. Salin ulang nilai private_key dari berkas JSON ke GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY (atau tempel seluruh isi berkas JSON), lalu deploy ulang.");
  }
  const jwt = `${head}.${claim}.${b64url(sig)}`;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
    cache: "no-store",
  });
  const json = (await res.json()) as { access_token?: string; expires_in?: number; error_description?: string; error?: string };
  if (!res.ok || !json.access_token) throw new Error(`Gagal masuk ke Google: ${json.error_description ?? json.error ?? res.status}`);
  cached = { token: json.access_token, exp: now + (json.expires_in ?? 3600) };
  return json.access_token;
}

async function call<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken();
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) }, cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string; status?: string } };
  if (!res.ok) {
    const msg = json.error?.message ?? String(res.status);
    if (res.status === 403) throw new Error(`Akses ditolak Google Sheets. Pastikan spreadsheet dibagikan ke ${serviceAccountEmail() ?? "akun layanan"} sebagai Editor. (${msg})`);
    if (res.status === 404) throw new Error("Spreadsheet atau tab tidak ditemukan. Periksa ID spreadsheet dan nama tab.");
    throw new Error(`Google Sheets: ${msg}`);
  }
  return json;
}

const enc = (range: string) => encodeURIComponent(range);

/** Baca nilai sel (tanpa format; tanggal sebagai nomor seri bila sel berformat tanggal). */
export async function readValues(spreadsheetId: string, range: string, render: "UNFORMATTED_VALUE" | "FORMATTED_VALUE" = "UNFORMATTED_VALUE"): Promise<unknown[][]> {
  const r = await call<{ values?: unknown[][] }>(`${API}/${spreadsheetId}/values/${enc(range)}?valueRenderOption=${render}&dateTimeRenderOption=SERIAL_NUMBER`);
  return r.values ?? [];
}

/** Kosongkan rentang lalu tulis baris baru (USER_ENTERED: tanggal & rumus diproses seperti diketik). */
export async function replaceValues(spreadsheetId: string, clearRange: string, writeRange: string, rows: (string | number)[][], input: "USER_ENTERED" | "RAW" = "USER_ENTERED") {
  await call(`${API}/${spreadsheetId}/values:batchClear`, { method: "POST", body: JSON.stringify({ ranges: [clearRange] }) });
  if (!rows.length) return;
  await call(`${API}/${spreadsheetId}/values/${enc(writeRange)}?valueInputOption=${input}`, { method: "PUT", body: JSON.stringify({ range: writeRange, majorDimension: "ROWS", values: rows }) });
}

/** Tulis nilai ke rentang tertentu (tanpa mengosongkan). */
export async function writeValues(spreadsheetId: string, range: string, rows: (string | number)[][]) {
  await call(`${API}/${spreadsheetId}/values/${enc(range)}?valueInputOption=USER_ENTERED`, { method: "PUT", body: JSON.stringify({ range, majorDimension: "ROWS", values: rows }) });
}

const sheetIds = new Map<string, number>();
/** Sembunyikan satu kolom (indeks 0 = A) pada tab bernama `sheetTitle`. */
export async function hideColumn(spreadsheetId: string, sheetTitle: string, columnIndex: number) {
  const k = `${spreadsheetId}:${sheetTitle}`;
  if (!sheetIds.has(k)) {
    const meta = await call<{ sheets?: { properties: { sheetId: number; title: string } }[] }>(`${API}/${spreadsheetId}?fields=sheets.properties(sheetId,title)`);
    const sh = meta.sheets?.find((s) => s.properties.title === sheetTitle);
    if (!sh) throw new Error(`Tab "${sheetTitle}" tidak ditemukan.`);
    sheetIds.set(k, sh.properties.sheetId);
  }
  await call(`${API}/${spreadsheetId}:batchUpdate`, { method: "POST", body: JSON.stringify({ requests: [{ updateDimensionProperties: { range: { sheetId: sheetIds.get(k), dimension: "COLUMNS", startIndex: columnIndex, endIndex: columnIndex + 1 }, properties: { hiddenByUser: true }, fields: "hiddenByUser" } }] }) });
}

export type LinkCell = { text: string; url: string | null };
type CellData = { formattedValue?: string; hyperlink?: string; textFormatRuns?: { startIndex?: number; format?: { link?: { uri?: string } } }[]; chipRuns?: { chip?: { richLinkProperties?: { uri?: string } } }[] };

/** Baca teks + tautan (hyperlink, tautan dalam teks, atau chip berkas Drive) satu kolom. rows = jumlah baris mulai startRow (1-based). */
export async function readLinkColumn(spreadsheetId: string, sheetTitle: string, column: string, startRow: number, endRow: number): Promise<LinkCell[]> {
  const rng = encodeURIComponent(`'${sheetTitle}'!${column}${startRow}:${column}${endRow}`);
  const fields = encodeURIComponent("sheets.data.rowData.values(formattedValue,hyperlink,textFormatRuns,chipRuns)");
  const r = await call<{ sheets?: { data?: { rowData?: { values?: CellData[] }[] }[] }[] }>(`${API}/${spreadsheetId}?ranges=${rng}&includeGridData=true&fields=${fields}`);
  const rows = r.sheets?.[0]?.data?.[0]?.rowData ?? [];
  return rows.map((row) => {
    const c = row.values?.[0] ?? {};
    const url = c.hyperlink
      ?? c.chipRuns?.map((x) => x.chip?.richLinkProperties?.uri).find(Boolean)
      ?? c.textFormatRuns?.map((x) => x.format?.link?.uri).find(Boolean)
      ?? null;
    return { text: (c.formattedValue ?? "").trim(), url: url || null };
  });
}

export type RichPart = { text: string; url?: string | null };
/**
 * Tulis kolom berisi teks bertautan (tanpa rumus, tidak bergantung pemisah argumen lokal) dan format kolom lain.
 * cells[i] = bagian-bagian teks untuk baris startRowIndex+i (0-based). Juga set format tanggal & rupiah.
 */
export async function writeLinkColumnAndFormats(spreadsheetId: string, sheetTitle: string, startRowIndex: number, linkColIndex: number, cells: RichPart[][], formats?: { dateCol: number; moneyCols: [number, number] }) {
  const k = `${spreadsheetId}:${sheetTitle}`;
  if (!sheetIds.has(k)) {
    const meta = await call<{ sheets?: { properties: { sheetId: number; title: string } }[] }>(`${API}/${spreadsheetId}?fields=sheets.properties(sheetId,title)`);
    const sh = meta.sheets?.find((s) => s.properties.title === sheetTitle);
    if (!sh) throw new Error(`Tab "${sheetTitle}" tidak ditemukan.`);
    sheetIds.set(k, sh.properties.sheetId);
  }
  const sheetId = sheetIds.get(k)!;
  const n = cells.length;
  const requests: unknown[] = [];
  if (n) {
    requests.push({
      updateCells: {
        start: { sheetId, rowIndex: startRowIndex, columnIndex: linkColIndex },
        fields: "userEnteredValue,textFormatRuns",
        rows: cells.map((parts) => {
          const text = parts.map((p) => p.text).join("");
          if (!text) return { values: [{ userEnteredValue: { stringValue: "" } }] };
          const runs: unknown[] = []; let pos = 0;
          for (const p of parts) {
            if (p.text) runs.push({ startIndex: pos, format: p.url ? { link: { uri: p.url } } : {} });
            pos += p.text.length;
          }
          return { values: [{ userEnteredValue: { stringValue: text }, textFormatRuns: runs }] };
        }),
      },
    });
    if (formats) {
      requests.push({ repeatCell: { range: { sheetId, startRowIndex, endRowIndex: startRowIndex + n, startColumnIndex: formats.dateCol, endColumnIndex: formats.dateCol + 1 }, cell: { userEnteredFormat: { numberFormat: { type: "DATE", pattern: "dd/mm/yyyy" } } }, fields: "userEnteredFormat.numberFormat" } });
      requests.push({ repeatCell: { range: { sheetId, startRowIndex, endRowIndex: startRowIndex + n, startColumnIndex: formats.moneyCols[0], endColumnIndex: formats.moneyCols[1] + 1 }, cell: { userEnteredFormat: { numberFormat: { type: "CURRENCY", pattern: "\"Rp\"#,##0;-\"Rp\"#,##0" } } }, fields: "userEnteredFormat.numberFormat" } });
    }
  }
  if (requests.length) await call(`${API}/${spreadsheetId}:batchUpdate`, { method: "POST", body: JSON.stringify({ requests }) });
}
