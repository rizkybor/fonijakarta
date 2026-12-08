import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import QRCode from "qrcode";
import { PDFDocument, StandardFonts, rgb, setCharacterSpacing, type PDFFont, type PDFPage } from "pdf-lib";
import { SITE_URL } from "@/lib/site";

/**
 * Pemberitahuan peserta event untuk klub + tiket PDF A4 (4 tiket memanjang per halaman, dengan sobekan ber-QR).
 * Atlet yang punya kartu FIDI registrasi ulang dengan QR kartu FIDI; tiket hanya untuk peserta tanpa FIDI.
 * QR tiket hanya berisi kode tiket (tanpa data pribadi).
 */
export type TicketEvent = { title: string; when: string; location: string | null; fee?: { amount: number; info: string | null; onsite: boolean } | null };
export type TicketPerson = { name: string; gender: string; class: string | null; bib: string | null; origin: string; ticket_code: string; note: string | null; fidi: string | null;
  /** Event berbayar: tagihan & status bayar. */
  due?: number | null; pay?: "unpaid" | "paid" | "waived" | null };

/** Peserta yang perlu tiket: yang belum punya kartu FIDI (pemegang FIDI cukup menunjukkan kartunya). */
export const needsTicket = (p: Pick<TicketPerson, "fidi">) => !p.fidi;

// Palet: navy FONI sebagai warna utama, abu-abu slate untuk teks sekunder, oranye hanya aksen tipis.
const NAVY = rgb(8 / 255, 8 / 255, 89 / 255), ORANGE = rgb(250 / 255, 174 / 255, 71 / 255);
const INK = rgb(0.06, 0.09, 0.16), SLATE = rgb(0.4, 0.45, 0.53), FAINT = rgb(0.58, 0.63, 0.7);
const LINE = rgb(0.85, 0.87, 0.91), PAPER = rgb(0.973, 0.976, 0.984), WHITE = rgb(1, 1, 1);
const STUB_SOFT = rgb(0.7, 0.72, 0.86), AMBER = rgb(0.66, 0.38, 0.03);

/** Font standar PDF hanya WinAnsi: buang diakritik & karakter di luar Latin-1. */
const safe = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/[\r\n\t]+/g, " ").replace(/[\u0000-\u001f\u007f-\u009f]/g, "")
  .replace(/[^ -ÿ–—‘’“”•…]/g, "?").replace(/ {2,}/g, " ").trim();

function fit(font: PDFFont, text: string, size: number, max: number, min = 6): { text: string; size: number } {
  const t0 = safe(text);
  let s = size;
  while (s > min && font.widthOfTextAtSize(t0, s) > max) s -= 0.5;
  if (font.widthOfTextAtSize(t0, s) <= max) return { text: t0, size: s };
  let t = t0;
  while (t.length > 3 && font.widthOfTextAtSize(`${t}…`, s) > max) t = t.slice(0, -1);
  return { text: `${t}…`, size: s };
}

let logoCache: Buffer | null = null;
async function logoPng(): Promise<Buffer> {
  if (!logoCache) {
    const src = await readFile(path.join(process.cwd(), "public/logo/logofonidki.png"));
    logoCache = await sharp(src).trim().resize({ height: 160, withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer();
  }
  return logoCache;
}

// Tata letak: 4 tiket memanjang per halaman A4.
const A4: [number, number] = [595.28, 841.89];
const PM = 30, ROWS = 4, TW = A4[0] - 2 * PM, TH = 176;
const VGAP = (A4[1] - 2 * PM - ROWS * TH) / (ROWS - 1);
const STUB = 148, R = 10, NOTCH = 8; // lebar sobekan, radius sudut, radius lekukan
const PX = TW - STUB; // posisi garis sobek dari kiri tiket

type Fonts = { bold: PDFFont; reg: PDFFont; mono: PDFFont };
type Img = Awaited<ReturnType<PDFDocument["embedPng"]>>;

/** Teks berspasi huruf (label kapital kecil). */
function spaced(page: PDFPage, text: string, x: number, y: number, size: number, font: PDFFont, color: ReturnType<typeof rgb>, track = 1.1, alignRight = false) {
  const t = safe(text);
  const w = font.widthOfTextAtSize(t, size) + track * Math.max(t.length - 1, 0);
  page.pushOperators(setCharacterSpacing(track));
  page.drawText(t, { x: alignRight ? x - w : x, y, size, font, color });
  page.pushOperators(setCharacterSpacing(0));
  return w;
}

function drawTicket(page: PDFPage, x: number, y: number, ev: TicketEvent, p: TicketPerson, qr: Img, logo: Img, f: Fonts) {
  const top = y + TH; // drawSvgPath memakai titik kiri-atas
  // Badan tiket: sudut membulat + lekukan setengah lingkaran di atas/bawah garis sobek.
  const body = `M ${R} 0 H ${PX - NOTCH} A ${NOTCH} ${NOTCH} 0 0 0 ${PX + NOTCH} 0 H ${TW - R} A ${R} ${R} 0 0 1 ${TW} ${R} V ${TH - R} A ${R} ${R} 0 0 1 ${TW - R} ${TH} H ${PX + NOTCH} A ${NOTCH} ${NOTCH} 0 0 0 ${PX - NOTCH} ${TH} H ${R} A ${R} ${R} 0 0 1 0 ${TH - R} V ${R} A ${R} ${R} 0 0 1 ${R} 0 Z`;
  page.drawSvgPath(body, { x, y: top, color: WHITE, borderColor: LINE, borderWidth: 0.9 });
  // Sobekan kanan (navy).
  const stub = `M ${PX + NOTCH} 0 H ${TW - R} A ${R} ${R} 0 0 1 ${TW} ${R} V ${TH - R} A ${R} ${R} 0 0 1 ${TW - R} ${TH} H ${PX + NOTCH} A ${NOTCH} ${NOTCH} 0 0 0 ${PX} ${TH - NOTCH} V ${NOTCH} A ${NOTCH} ${NOTCH} 0 0 0 ${PX + NOTCH} 0 Z`;
  page.drawSvgPath(stub, { x, y: top, color: NAVY });
  // Garis sobek putus-putus.
  page.drawLine({ start: { x: x + PX - 6, y: y + NOTCH + 4 }, end: { x: x + PX - 6, y: top - NOTCH - 4 }, thickness: 0.8, color: LINE, dashArray: [3, 3] });

  // ---------- Badan ----------
  const L = x + 22, RX = x + PX - 22, W = RX - L;
  // Kepala: logo + nama organisasi, label tiket di kanan.
  const lh = 22, ls = logo.scale(lh / logo.height);
  page.drawImage(logo, { x: L, y: top - 16 - lh, width: ls.width, height: lh });
  const tx = L + ls.width + 8;
  page.drawText("FONI DKI JAKARTA", { x: tx, y: top - 26, size: 8.5, font: f.bold, color: NAVY });
  page.drawText("Federasi Orienteering Nasional Indonesia", { x: tx, y: top - 35.5, size: 6.3, font: f.reg, color: SLATE });
  spaced(page, "TIKET PESERTA", RX, top - 26, 7, f.bold, NAVY, 1.4, true);
  page.drawRectangle({ x: RX - 22, y: top - 33, width: 22, height: 1.6, color: ORANGE });
  page.drawLine({ start: { x: L, y: top - 46 }, end: { x: RX, y: top - 46 }, thickness: 0.6, color: LINE });

  // Event
  const t = fit(f.bold, ev.title, 13, W, 9);
  page.drawText(t.text, { x: L, y: top - 64, size: t.size, font: f.bold, color: INK });
  const when = fit(f.reg, [ev.when, ev.location].filter(Boolean).join("   ·   "), 8, W);
  page.drawText(when.text, { x: L, y: top - 76, size: when.size, font: f.reg, color: SLATE });

  // Nama peserta (baris sendiri, besar)
  spaced(page, "NAMA PESERTA", L, top - 93, 5.6, f.bold, FAINT, 0.8);
  const nm = fit(f.bold, p.name, 15, W, 9);
  page.drawText(nm.text, { x: L, y: top - 109, size: nm.size, font: f.bold, color: NAVY });

  // Panel kelas / nomor dada / klub
  const py = y + 24, ph = 32;
  page.drawSvgPath(`M 6 0 H ${W - 6} A 6 6 0 0 1 ${W} 6 V ${ph - 6} A 6 6 0 0 1 ${W - 6} ${ph} H 6 A 6 6 0 0 1 0 ${ph - 6} V 6 A 6 6 0 0 1 6 0 Z`, { x: L, y: py + ph, color: PAPER });
  const cols = [
    { k: "KELAS", v: p.class ?? "–", w: W * 0.15 },
    { k: "NO. DADA", v: p.bib ?? "–", w: W * 0.17 },
    { k: "KLUB / ASAL", v: p.origin, w: W * 0.68 },
  ];
  let cx = L + 12;
  for (const c of cols) {
    spaced(page, c.k, cx, py + 21, 5.4, f.bold, FAINT, 0.8);
    const v = fit(f.bold, c.v, 9.5, c.w - 16, 7);
    page.drawText(v.text, { x: cx, y: py + 8, size: v.size, font: f.bold, color: INK });
    cx += c.w;
  }
  for (const dx of [cols[0].w, cols[0].w + cols[1].w]) page.drawLine({ start: { x: L + dx, y: py + 7 }, end: { x: L + dx, y: py + ph - 7 }, thickness: 0.5, color: LINE });

  // Kaki
  const foot = p.note ? `${p.note}  ·  ` : "";
  if (p.note) page.drawText(safe(`${p.note}`), { x: L, y: y + 10, size: 6.5, font: f.bold, color: AMBER });
  const msg = "Tunjukkan QR pada petugas saat registrasi ulang. Tiket berlaku untuk satu peserta.";
  const mx = p.note ? L + f.bold.widthOfTextAtSize(safe(foot), 6.5) : L;
  page.drawText(fit(f.reg, msg, 6.5, RX - mx).text, { x: mx, y: y + 10, size: 6.5, font: f.reg, color: SLATE });

  // ---------- Sobekan ----------
  const sx = x + PX + 6, sw = STUB - 6, cxm = sx + sw / 2;
  const lbl = "REGISTRASI ULANG";
  const lw = f.bold.widthOfTextAtSize(lbl, 6.2) + 1.3 * (lbl.length - 1);
  spaced(page, lbl, cxm - lw / 2, top - 22, 6.2, f.bold, STUB_SOFT, 1.3);
  const card = 96, qs = 92, qx = cxm - card / 2, qy = top - 32 - card;
  page.drawSvgPath(`M 8 0 H ${card - 8} A 8 8 0 0 1 ${card} 8 V ${card - 8} A 8 8 0 0 1 ${card - 8} ${card} H 8 A 8 8 0 0 1 0 ${card - 8} V 8 A 8 8 0 0 1 8 0 Z`, { x: qx, y: qy + card, color: WHITE });
  page.drawImage(qr, { x: cxm - qs / 2, y: qy + (card - qs) / 2, width: qs, height: qs });
  const code = p.ticket_code;
  const cw = f.mono.widthOfTextAtSize(code, 10) + 1.5 * (code.length - 1);
  spaced(page, code, cxm - cw / 2, qy - 15, 10, f.mono, WHITE, 1.5);
  page.drawRectangle({ x: cxm - 11, y: qy - 24, width: 22, height: 1.4, color: ORANGE });
  const sub = fit(f.reg, [p.class, p.bib ? `No. ${p.bib}` : null].filter(Boolean).join("  ·  "), 7.5, sw - 16);
  page.drawText(sub.text, { x: cxm - f.reg.widthOfTextAtSize(sub.text, sub.size) / 2, y: y + 13, size: sub.size, font: f.reg, color: STUB_SOFT });
}

export async function buildTicketsPdf(ev: TicketEvent, people: TicketPerson[], subtitle: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(safe(`Tiket ${ev.title} - ${subtitle}`)); pdf.setAuthor("FONI DKI Jakarta"); pdf.setCreator("SISDAT FONI DKI Jakarta"); pdf.setProducer(SITE_URL);
  const fonts: Fonts = {
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
    reg: await pdf.embedFont(StandardFonts.Helvetica),
    mono: await pdf.embedFont(StandardFonts.CourierBold),
  };
  const logo = await pdf.embedPng(await logoPng());
  let page: PDFPage | null = null;
  for (let i = 0; i < people.length; i++) {
    if (i % ROWS === 0) page = pdf.addPage(A4);
    const r = i % ROWS;
    const y = A4[1] - PM - (r + 1) * TH - r * VGAP;
    const qr = await pdf.embedPng(await QRCode.toBuffer(people[i].ticket_code, { type: "png", errorCorrectionLevel: "M", margin: 2, scale: 6, color: { dark: "#080859", light: "#ffffff" } }));
    drawTicket(page!, PM, y, ev, people[i], qr, logo, fonts);
  }
  if (!people.length) pdf.addPage(A4);
  return pdf.save();
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Isi email tiket untuk satu klub. */
export function ticketEmail(ev: TicketEvent, klubName: string, people: TicketPerson[]): { subject: string; html: string; text: string } {
  const unreg = people.filter((p) => p.note).length;
  const withTicket = people.filter(needsTicket).length, withFidi = people.length - withTicket;
  const subject = `${withTicket ? "Tiket" : "Daftar"} peserta ${ev.title} – ${klubName}`;
  const entry = (p: TicketPerson) => (p.fidi ? `Kartu FIDI ${p.fidi}` : `Tiket ${p.ticket_code}`);
  const rp = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
  const fee = ev.fee ?? null;
  const payLabel = (p: TicketPerson) => (p.pay === "paid" ? "Lunas" : p.pay === "waived" ? "Dibebaskan" : `${rp(p.due ?? 0)} (belum bayar)`);
  const totalDue = fee ? people.filter((p) => p.pay !== "waived").reduce((n, p) => n + (p.due ?? 0), 0) : 0;
  const unpaidDue = fee ? people.filter((p) => p.pay === "unpaid").reduce((n, p) => n + (p.due ?? 0), 0) : 0;
  const unpaidN = fee ? people.filter((p) => p.pay === "unpaid").length : 0;
  const where = [ev.when, ev.location].filter(Boolean).join(" · ");
  const rows = people.map((p, i) => `<tr>
    <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;color:#64748b">${i + 1}</td>
    <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-weight:600;color:#0f172a">${esc(p.name)}${p.note ? `<div style="font-weight:400;font-size:11px;color:#b45309">${esc(p.note)}</div>` : ""}</td>
    <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0">${esc(p.class ?? "–")}</td>
    <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0">${esc(p.bib ?? "–")}</td>
    <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;font-family:monospace;font-size:12px">${esc(entry(p))}</td>${fee ? `
    <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;white-space:nowrap;color:${p.pay === "paid" ? "#047857" : p.pay === "waived" ? "#64748b" : "#b91c1c"}">${esc(payLabel(p))}</td>` : ""}</tr>`).join("");
  const feeBox = fee ? `<div style="margin:0 0 14px;padding:12px 14px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc">
      <div style="font-weight:700;color:#080859;margin-bottom:6px">Biaya pendaftaran: ${rp(fee.amount)} per peserta</div>
      <div style="font-size:13px">Total tagihan klub: <b>${rp(totalDue)}</b>${unpaidN ? ` · belum dibayar: <b style="color:#b91c1c">${rp(unpaidDue)}</b> (${unpaidN} peserta)` : ` · <b style="color:#047857">semua lunas</b>`}</div>
      ${fee.info ? `<div style="font-size:13px;margin-top:8px;white-space:pre-line">${esc(fee.info)}</div>` : ""}
      ${unpaidN && fee.onsite ? `<div style="font-size:12px;margin-top:8px;color:#475569">Pembayaran juga bisa dilakukan di meja registrasi ulang (tunai/QRIS).</div>` : ""}
    </div>` : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b">
<div style="max-width:640px;margin:0 auto;padding:24px 16px">
  <div style="background:#080859;color:#fff;border-radius:10px 10px 0 0;padding:18px 22px;border-bottom:3px solid #faae47">
    <div style="font-size:11px;letter-spacing:1px;color:#faae47;font-weight:700">PESERTA EVENT · FONI DKI JAKARTA</div>
    <div style="font-size:19px;font-weight:700;margin-top:4px">${esc(ev.title)}</div>
    ${where ? `<div style="font-size:13px;opacity:.85;margin-top:4px">${esc(where)}</div>` : ""}
  </div>
  <div style="background:#fff;border-radius:0 0 10px 10px;padding:20px 22px">
    <p style="margin:0 0 12px">Yth. Pengurus ${esc(klubName)},</p>
    <p style="margin:0 0 12px">Berikut daftar <b>${people.length} peserta</b> dari klub Anda. Saat <b>registrasi ulang</b>, petugas memindai QR:</p>
    <ul style="margin:0 0 12px;padding-left:20px">
      ${withFidi ? `<li style="margin-bottom:4px"><b>${withFidi} atlet pemegang kartu FIDI</b>: cukup tunjukkan <b>kartu FIDI</b> (cetak atau PDF di HP). Tidak perlu tiket.</li>` : ""}
      ${withTicket ? `<li><b>${withTicket} peserta tanpa kartu FIDI</b>: tunjukkan <b>tiket ber-QR</b> dari PDF terlampir (cetak atau dari layar HP). Silakan teruskan ke masing-masing peserta.</li>` : ""}
    </ul>
    ${feeBox}
    ${unreg ? `<p style="margin:0 0 12px;padding:10px 12px;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;color:#92400e">${unreg} peserta <b>belum terdaftar sebagai atlet</b> di FONI DKI Jakarta. Mereka tetap boleh ikut; mohon segera didaftarkan melalui akun klub.</p>` : ""}
    <table style="width:100%;border-collapse:collapse;font-size:13px">
      <thead><tr style="background:#f8fafc;text-align:left;color:#475569;font-size:11px;text-transform:uppercase">
        <th style="padding:6px 8px">No</th><th style="padding:6px 8px">Nama</th><th style="padding:6px 8px">Kelas</th><th style="padding:6px 8px">No. dada</th><th style="padding:6px 8px">Registrasi ulang dengan</th>${fee ? `<th style="padding:6px 8px">Biaya</th>` : ""}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p style="margin:16px 0 0;font-size:12px;color:#64748b">Bila ada data yang keliru (nama, kelas, atau peserta yang batal), balas email ini sebelum hari pelaksanaan.</p>
  </div>
  <p style="text-align:center;font-size:11px;color:#94a3b8;margin-top:14px">FONI Pengprov DKI Jakarta · ${esc(SITE_URL.replace(/^https?:\/\//, ""))}</p>
</div></body></html>`;
  const text = [
    `Tiket peserta ${ev.title}`, where, "", `Yth. Pengurus ${klubName},`, "",
    `Berikut daftar ${people.length} peserta dari klub Anda. Saat registrasi ulang, pemegang kartu FIDI cukup menunjukkan kartu FIDI; peserta tanpa FIDI menunjukkan tiket ber-QR dari PDF terlampir.`,
    unreg ? `${unreg} peserta belum terdaftar sebagai atlet; mohon segera didaftarkan melalui akun klub.` : "",
    fee ? `Biaya ${rp(fee.amount)}/peserta. Total tagihan ${rp(totalDue)}${unpaidN ? `, belum dibayar ${rp(unpaidDue)} (${unpaidN} peserta)` : ", semua lunas"}.` : "",
    fee?.info ?? "", "",
    ...people.map((p, i) => `${i + 1}. ${p.name} · ${p.class ?? "-"} · No. dada ${p.bib ?? "-"} · ${entry(p)}${fee ? ` · ${payLabel(p)}` : ""}${p.note ? ` (${p.note})` : ""}`),
    "", "Bila ada data yang keliru, balas email ini sebelum hari pelaksanaan.", "", "FONI Pengprov DKI Jakarta",
  ].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
  return { subject, html, text };
}

export const ticketFileName = (title: string, who: string) =>
  `tiket-${`${title}-${who}`.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "peserta"}.pdf`;

/** Email untuk pendaftar formulir publik: diterima sistem (menunggu konfirmasi), dikonfirmasi (+ tiket), atau ditolak. */
export function registrationEmail(ev: TicketEvent, name: string, kind: "received" | "accepted" | "rejected", opts: { code?: string; note?: string | null } = {}): { subject: string; html: string; text: string } {
  const where = [ev.when, ev.location].filter(Boolean).join(" · ");
  const rp = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
  const subject = kind === "received" ? `Pendaftaran diterima: ${ev.title}` : kind === "accepted" ? `Pendaftaran dikonfirmasi: ${ev.title}` : `Pendaftaran tidak dapat diterima: ${ev.title}`;
  const lines: string[] = kind === "received"
    ? [`Terima kasih, pendaftaran Anda sudah kami terima dan <b>menunggu konfirmasi panitia</b>. Kami akan mengirim email lagi setelah dikonfirmasi.`,
       ...(opts.code ? [`Kode pendaftaran: <b style="font-family:monospace">${esc(opts.code)}</b>`] : [])]
    : kind === "accepted"
      ? [`Pendaftaran Anda <b>sudah dikonfirmasi</b>. Tiket ber-QR terlampir; tunjukkan (cetak atau dari layar HP) saat <b>registrasi ulang</b> di lokasi.`]
      : [`Mohon maaf, pendaftaran Anda <b>belum dapat kami terima</b>.`, ...(opts.note ? [`Alasan: ${esc(opts.note)}`] : []), `Silakan hubungi panitia bila ada pertanyaan.`];
  const fee = kind !== "rejected" && ev.fee ? `<div style="margin:12px 0 0;padding:12px 14px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;font-size:13px">
      <b style="color:#080859">Biaya pendaftaran ${rp(ev.fee.amount)}</b>${ev.fee.info ? `<div style="margin-top:6px;white-space:pre-line">${esc(ev.fee.info)}</div>` : ""}
      ${ev.fee.onsite ? `<div style="margin-top:6px;color:#475569">Pembayaran juga bisa dilakukan di meja registrasi ulang.</div>` : ""}</div>` : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b">
<div style="max-width:600px;margin:0 auto;padding:24px 16px">
  <div style="background:#080859;color:#fff;border-radius:10px 10px 0 0;padding:18px 22px;border-bottom:3px solid #faae47">
    <div style="font-size:11px;letter-spacing:1px;color:#faae47;font-weight:700">PENDAFTARAN EVENT · FONI DKI JAKARTA</div>
    <div style="font-size:19px;font-weight:700;margin-top:4px">${esc(ev.title)}</div>
    ${where ? `<div style="font-size:13px;opacity:.85;margin-top:4px">${esc(where)}</div>` : ""}
  </div>
  <div style="background:#fff;border-radius:0 0 10px 10px;padding:20px 22px;font-size:14px;line-height:1.55">
    <p style="margin:0 0 12px">Halo ${esc(name)},</p>
    ${lines.map((l) => `<p style="margin:0 0 10px">${l}</p>`).join("")}
    ${fee}
  </div>
  <p style="text-align:center;font-size:11px;color:#94a3b8;margin-top:14px">FONI Pengprov DKI Jakarta · ${esc(SITE_URL.replace(/^https?:\/\//, ""))}</p>
</div></body></html>`;
  const text = [subject, where, "", `Halo ${name},`, "", ...lines.map((l) => l.replace(/<[^>]+>/g, "")),
    ...(kind !== "rejected" && ev.fee ? ["", `Biaya pendaftaran ${rp(ev.fee.amount)}`, ev.fee.info ?? ""] : []), "", "FONI Pengprov DKI Jakarta"].join("\n");
  return { subject, html, text };
}
