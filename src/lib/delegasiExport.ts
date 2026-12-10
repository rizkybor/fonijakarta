import "server-only";

import sharp from "sharp";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { buildXlsx, type XlsxCell } from "@/lib/xlsx";
import { ageOn, fmtDate } from "@/lib/datetime";
import { DELEGATION_STATUS, RESULT_STATUS, type DelegationStatus, type ResultStatus } from "@/lib/validations/delegasi";

/**
 * Ekspor daftar kontingen delegasi (Excel / PDF A4 mendatar) untuk administrasi keberangkatan.
 * Data diri mengikuti RLS pemanggil: Pengcab/klub hanya menerima atlet di cakupannya.
 */
export type DelegasiPerson = {
  athleteId: string; name: string; gender: string; class: string; memberNo: string | null; iofId: string | null;
  klub: string; region: string; birthDate: string | null; birthPlace: string | null; phone: string | null; siCard: string | null;
};
export type DelegasiEntry = { person: DelegasiPerson; category: string; categoryOrder: number; bib: string | null; status: ResultStatus; rank: number | null; time: string | null; notes: string | null };
export type DelegasiExport = {
  name: string; organizer: string | null; location: string | null; startsAt: string | null; endsAt: string | null; status: DelegationStatus;
  entries: DelegasiEntry[]; scopeLabel: string | null; generatedAt: Date;
};

const wib = (d: Date) => `${d.toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB`;
const dateRange = (d: DelegasiExport) => d.startsAt ? `${fmtDate(d.startsAt, "long")}${d.endsAt && d.endsAt !== d.startsAt ? ` – ${fmtDate(d.endsAt, "long")}` : ""}` : "";
const resultText = (e: DelegasiEntry) => e.status === "finish" ? [e.rank ? `#${e.rank}` : null, e.time].filter(Boolean).join(" · ") || "Finish" : e.status === "pending" ? "" : e.status.toUpperCase();

/** Atlet unik (satu baris per atlet) dengan daftar kategorinya, urut Pengcab → klub → nama. */
export function roster(d: DelegasiExport) {
  const map = new Map<string, { person: DelegasiPerson; categories: string[] }>();
  for (const e of [...d.entries].sort((a, b) => a.categoryOrder - b.categoryOrder)) {
    const r = map.get(e.person.athleteId) ?? { person: e.person, categories: [] };
    r.categories.push(e.category);
    map.set(e.person.athleteId, r);
  }
  return [...map.values()].sort((a, b) => a.person.region.localeCompare(b.person.region) || a.person.klub.localeCompare(b.person.klub) || a.person.name.localeCompare(b.person.name));
}
function regionRecap(rows: ReturnType<typeof roster>) {
  const m = new Map<string, { L: number; P: number }>();
  for (const { person } of rows) { const r = m.get(person.region) ?? { L: 0, P: 0 }; if (person.gender === "P") r.P++; else r.L++; m.set(person.region, r); }
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}
const ageAt = (d: DelegasiExport, p: DelegasiPerson) => (p.birthDate ? ageOn(p.birthDate, d.startsAt ?? d.generatedAt.toISOString()) : null);

/* ---------------- Excel ---------------- */
export function buildDelegasiXlsx(d: DelegasiExport): Uint8Array {
  const rows = roster(d);
  const byCat = [...d.entries].sort((a, b) => a.categoryOrder - b.categoryOrder || (a.rank ?? 9999) - (b.rank ?? 9999) || a.person.name.localeCompare(b.person.name));
  const recap = regionRecap(rows);
  const info: XlsxCell[][] = [
    ["Agenda", d.name], ["Penyelenggara", d.organizer ?? ""], ["Lokasi", d.location ?? ""], ["Tanggal", dateRange(d)],
    ["Status", DELEGATION_STATUS[d.status].label], ["Jumlah atlet", rows.length], ["Jumlah entri kategori", d.entries.length],
    ...(d.scopeLabel ? [["Cakupan", d.scopeLabel] as XlsxCell[]] : []), ["Dicetak", wib(d.generatedAt)],
  ];
  return buildXlsx([
    {
      name: "Daftar kontingen",
      columns: [
        { header: "No", width: 5 }, { header: "Nama atlet", width: 30 }, { header: "L/P", width: 5 }, { header: "Kelas", width: 7 },
        { header: "Tempat lahir", width: 16 }, { header: "Tgl lahir", width: 12 }, { header: "Usia", width: 6 },
        { header: "Klub", width: 26 }, { header: "Pengcab", width: 16 }, { header: "No. FIDI", width: 18 }, { header: "IOF ID", width: 10 },
        { header: "SI card", width: 10 }, { header: "Telepon", width: 16 }, { header: "Kategori", width: 36 },
      ],
      rows: rows.map(({ person: p, categories }, i) => [
        i + 1, p.name, p.gender, p.class, p.birthPlace ?? "", p.birthDate ?? "", ageAt(d, p), p.klub, p.region, p.memberNo ?? "", p.iofId ?? "", p.siCard ?? "", p.phone ?? "", categories.join(", "),
      ]),
    },
    {
      name: "Per kategori",
      columns: [
        { header: "Kategori", width: 22 }, { header: "No", width: 5 }, { header: "Nama atlet", width: 30 }, { header: "L/P", width: 5 }, { header: "Klub", width: 26 },
        { header: "Pengcab", width: 16 }, { header: "BIB", width: 8 }, { header: "Status hasil", width: 18 }, { header: "Peringkat", width: 9 }, { header: "Waktu", width: 10 }, { header: "Catatan", width: 24 },
      ],
      rows: (() => { const n = new Map<string, number>(); return byCat.map((e) => { const k = (n.get(e.category) ?? 0) + 1; n.set(e.category, k); return [e.category, k, e.person.name, e.person.gender, e.person.klub, e.person.region, e.bib ?? "", RESULT_STATUS[e.status], e.rank, e.time ?? "", e.notes ?? ""]; }); })(),
    },
    {
      name: "Rekap Pengcab",
      columns: [{ header: "Pengcab", width: 20 }, { header: "Putra", width: 8 }, { header: "Putri", width: 8 }, { header: "Total", width: 8 }],
      rows: [...recap.map(([r, c]) => [r, c.L, c.P, c.L + c.P]), ["Jumlah", recap.reduce((n, [, c]) => n + c.L, 0), recap.reduce((n, [, c]) => n + c.P, 0), rows.length]],
    },
    { name: "Info", columns: [{ header: "Data", width: 22 }, { header: "Isi", width: 60 }], rows: info },
  ]);
}

/* ---------------- PDF A4 mendatar ---------------- */
const PAGE: [number, number] = [841.89, 595.28];
const M = { top: 40, bottom: 46, left: 34, right: 34 };
const NAVY = rgb(8 / 255, 8 / 255, 89 / 255), ORANGE = rgb(250 / 255, 174 / 255, 71 / 255), INK = rgb(0.12, 0.16, 0.23), MUTED = rgb(0.39, 0.45, 0.55), LINE = rgb(0.89, 0.91, 0.94), ZEBRA = rgb(0.973, 0.98, 0.988), WHITE = rgb(1, 1, 1);
const safe = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f-\u009f]/g, "")
  .replace(/[^ -ÿ–—‘’“”•…€]/g, "?").replace(/ {2,}/g, " ").trim();

type Col<T> = { header: string; width: number; align?: "left" | "right" | "center"; get: (r: T, i: number) => string };

export async function buildDelegasiPdf(d: DelegasiExport): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Daftar Kontingen - ${d.name}`); pdf.setAuthor("SISDAT FONI DKI Jakarta"); pdf.setCreator("SISDAT FONI DKI Jakarta");
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let logo: Awaited<ReturnType<PDFDocument["embedPng"]>> | null = null;
  try {
    const buf = await sharp(await readFile(path.join(process.cwd(), "public/logo/logofonidki.png"))).extract({ left: 80, top: 630, width: 1840, height: 800 }).resize(460).png().toBuffer();
    logo = await pdf.embedPng(buf);
  } catch { /* tanpa logo */ }

  const W = PAGE[0] - M.left - M.right;
  let page: PDFPage = pdf.addPage(PAGE);
  let y = PAGE[1] - M.top;
  const fit = (s: string, f: PDFFont, size: number, w: number) => {
    let t = safe(s ?? "");
    if (f.widthOfTextAtSize(t, size) <= w) return t;
    while (t.length > 1 && f.widthOfTextAtSize(`${t}…`, size) > w) t = t.slice(0, -1);
    return `${t}…`;
  };
  const text = (s: string, x: number, yy: number, size = 9, f: PDFFont = font, color = INK) => page.drawText(fit(s, f, size, PAGE[0] - M.right - x), { x, y: yy, size, font: f, color });
  const newPage = () => { page = pdf.addPage(PAGE); y = PAGE[1] - M.top; };

  // Kepala dokumen
  if (logo) { const h = 32, w = (logo.width / logo.height) * h; page.drawImage(logo, { x: M.left, y: y - h, width: w, height: h }); }
  text("DAFTAR KONTINGEN", M.left + 104, y - 13, 15, bold, NAVY);
  text(`FONI Pengurus Provinsi DKI Jakarta · ${d.name}`, M.left + 104, y - 27, 9.5, font, MUTED);
  y -= 42;
  page.drawRectangle({ x: M.left, y, width: 46, height: 3, color: ORANGE });
  page.drawLine({ start: { x: M.left + 46, y: y + 1.5 }, end: { x: M.left + W, y: y + 1.5 }, thickness: 0.6, color: LINE });
  y -= 15;

  const rows = roster(d);
  const recap = regionRecap(rows);
  const nL = rows.filter((r) => r.person.gender !== "P").length, nP = rows.length - nL;
  text([d.organizer && `Penyelenggara: ${d.organizer}`, d.location && `Lokasi: ${d.location}`, dateRange(d) && `Tanggal: ${dateRange(d)}`].filter(Boolean).join(" · ") || "—", M.left, y, 9, font, INK); y -= 12;
  text(`${rows.length} atlet (putra ${nL}, putri ${nP}) · ${d.entries.length} entri kategori · Status ${DELEGATION_STATUS[d.status].label}${d.scopeLabel ? ` · ${d.scopeLabel}` : ""}`, M.left, y, 8.5, font, MUTED); y -= 11;
  text(`Per Pengcab: ${recap.map(([r, c]) => `${r} ${c.L + c.P}`).join(", ") || "–"} · Dicetak ${wib(d.generatedAt)}`, M.left, y, 8.5, font, MUTED); y -= 16;

  const size = 8, rowH = size + 8;
  function table<T>(title: string, cols: Col<T>[], data: T[]) {
    const flex = cols.findIndex((c) => c.width === 0);
    if (flex >= 0) cols[flex].width = Math.max(100, W - cols.reduce((n, c) => n + c.width, 0));
    if (y - 18 - rowH * 2 < M.bottom) newPage();
    text(title, M.left, y - 10, 10.5, bold, NAVY); y -= 16;
    const header = () => {
      page.drawRectangle({ x: M.left, y: y - rowH, width: W, height: rowH, color: NAVY });
      let x = M.left;
      for (const c of cols) { const t = fit(c.header, bold, size, c.width - 8); const tw = bold.widthOfTextAtSize(t, size); page.drawText(t, { x: c.align === "right" ? x + c.width - 4 - tw : c.align === "center" ? x + (c.width - tw) / 2 : x + 4, y: y - rowH + 5, size, font: bold, color: WHITE }); x += c.width; }
      y -= rowH;
    };
    header();
    data.forEach((r, ri) => {
      if (y - rowH < M.bottom) { newPage(); header(); }
      if (ri % 2 === 1) page.drawRectangle({ x: M.left, y: y - rowH, width: W, height: rowH, color: ZEBRA });
      let x = M.left;
      for (const c of cols) {
        const t = fit(c.get(r, ri), font, size, c.width - 8); const tw = font.widthOfTextAtSize(t, size);
        page.drawText(t, { x: c.align === "right" ? x + c.width - 4 - tw : c.align === "center" ? x + (c.width - tw) / 2 : x + 4, y: y - rowH + 5, size, font, color: INK });
        x += c.width;
      }
      page.drawLine({ start: { x: M.left, y: y - rowH }, end: { x: M.left + W, y: y - rowH }, thickness: 0.4, color: LINE });
      y -= rowH;
    });
    if (!data.length) { y -= 12; text("Belum ada data.", M.left, y, 9, font, MUTED); }
    y -= 14;
  }

  type R = (typeof rows)[number];
  table<R>("Daftar atlet", [
    { header: "No", width: 24, align: "right", get: (_r, i) => String(i + 1) },
    { header: "Nama atlet", width: 0, get: (r) => r.person.name },
    { header: "L/P", width: 24, align: "center", get: (r) => r.person.gender },
    { header: "Kelas", width: 34, align: "center", get: (r) => r.person.class },
    { header: "Tempat, tgl lahir", width: 118, get: (r) => [r.person.birthPlace, r.person.birthDate ? fmtDate(r.person.birthDate) : null].filter(Boolean).join(", ") || "–" },
    { header: "Usia", width: 28, align: "center", get: (r) => { const a = ageAt(d, r.person); return a === null ? "–" : String(a); } },
    { header: "Klub", width: 112, get: (r) => r.person.klub },
    { header: "Pengcab", width: 74, get: (r) => r.person.region },
    { header: "No. FIDI", width: 82, get: (r) => r.person.memberNo ?? "–" },
    { header: "IOF ID", width: 44, get: (r) => r.person.iofId ?? "–" },
    { header: "Kategori", width: 118, get: (r) => r.categories.join(", ") },
  ], rows);

  const byCat = [...d.entries].sort((a, b) => a.categoryOrder - b.categoryOrder || (a.rank ?? 9999) - (b.rank ?? 9999) || a.person.name.localeCompare(b.person.name));
  const hasResults = d.entries.some((e) => e.status !== "pending" || e.bib);
  if (hasResults) {
    table<DelegasiEntry>("Per kategori & hasil", [
      { header: "Kategori", width: 120, get: (e) => e.category },
      { header: "Nama atlet", width: 0, get: (e) => e.person.name },
      { header: "Klub", width: 130, get: (e) => e.person.klub },
      { header: "Pengcab", width: 80, get: (e) => e.person.region },
      { header: "BIB", width: 44, get: (e) => e.bib ?? "–" },
      { header: "Hasil", width: 96, get: (e) => resultText(e) || "–" },
      { header: "Catatan", width: 110, get: (e) => e.notes ?? "" },
    ], byCat);
  }

  const pages = pdf.getPages();
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: M.left, y: 30 }, end: { x: PAGE[0] - M.right, y: 30 }, thickness: 0.5, color: LINE });
    p.drawText(fit(`SISDAT FONI DKI Jakarta · Daftar Kontingen · ${d.name} · dokumen internal`, font, 7.5, W - 90), { x: M.left, y: 18, size: 7.5, font, color: MUTED });
    const lbl = `Halaman ${i + 1} dari ${pages.length}`;
    p.drawText(lbl, { x: PAGE[0] - M.right - font.widthOfTextAtSize(lbl, 7.5), y: 18, size: 7.5, font, color: MUTED });
  });
  return pdf.save();
}
