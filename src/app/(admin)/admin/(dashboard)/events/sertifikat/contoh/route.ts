import { requireRole } from "@/lib/auth/admin";
import { buildCertificatesPdf, certEventFrom } from "@/lib/certificates";

/** Contoh sertifikat (juara & peserta) dengan tanda tangan Ketua Umum + stempel dari pengaturan; tidak disimpan. */
export async function GET() {
  await requireRole("superadmin", "admin");
  const { ev, signers, stamp } = await certEventFrom({
    title: "Contoh Event Orienteering", date: "13 Desember 2026", starts_at: null, location: "Jakarta", certificate_top: 3, certificate_mode: "attendees",
    cert_default_signer: true, cert_stamp: true, cert_signers: [{ name: "Nama Ketua Panitia", title: "Ketua Panitia", signature: null }],
  });
  const pdf = await buildCertificatesPdf(ev, [
    { code: "CONTOH0001", name: "Nama Atlet Juara", origin: "Klub Contoh", class: "M18", rank: 1, time: "45:12" },
    { code: "CONTOH0002", name: "Nama Atlet Peserta", origin: "Klub Contoh", class: "W20", rank: 7 },
  ], signers, stamp);
  return new Response(Buffer.from(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="contoh-sertifikat.pdf"', "Cache-Control": "no-store" } });
}
