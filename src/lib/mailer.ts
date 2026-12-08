import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

/**
 * Pengiriman email lewat akun Gmail FONI (SMTP Gmail + App Password).
 * Env (diisi di Vercel, jangan di-commit):
 *   GMAIL_USER          = fonijakarta@gmail.com
 *   GMAIL_APP_PASSWORD  = 16 karakter App Password Google (spasi boleh)
 * Batas Gmail ± 500 penerima per hari.
 */
const user = () => process.env.GMAIL_USER?.trim() ?? "";
const pass = () => (process.env.GMAIL_APP_PASSWORD ?? "").replace(/\s+/g, "");

export const mailConfigured = () => Boolean(user() && pass());

let transporter: Transporter | null = null;
function tx(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: user(), pass: pass() } });
  }
  return transporter;
}

export type MailAttachment = { filename: string; content: Buffer | Uint8Array; contentType?: string; cid?: string };

export async function sendMail(m: { to: string[]; cc?: string[]; subject: string; html: string; text: string; attachments?: MailAttachment[] }): Promise<{ error?: string }> {
  if (!mailConfigured()) return { error: "Email belum dikonfigurasi: isi GMAIL_USER dan GMAIL_APP_PASSWORD di pengaturan Vercel." };
  try {
    await tx().sendMail({
      from: { name: "FONI DKI Jakarta", address: user() },
      replyTo: user(),
      to: m.to, cc: m.cc?.length ? m.cc : undefined,
      subject: m.subject, html: m.html, text: m.text,
      attachments: m.attachments?.map((a) => ({ ...a, content: Buffer.from(a.content) })),
    });
    return {};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/Invalid login|Username and Password not accepted|535/i.test(msg)) return { error: "Login Gmail ditolak. Periksa GMAIL_USER dan App Password (bukan sandi biasa; 2-Step Verification harus aktif)." };
    if (/limit|quota|550 5\.4\.5/i.test(msg)) return { error: "Batas kirim harian Gmail tercapai. Coba lagi besok." };
    return { error: `Gagal mengirim email: ${msg}` };
  }
}
