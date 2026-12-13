import type { NextConfig } from "next";

const securityHeaders = [
  // Paksa HTTPS selama 2 tahun termasuk subdomain (Vercel sudah HTTPS).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Cegah clickjacking & sniffing tipe konten.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  // Matikan API browser yang tidak dipakai.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
  // CSP dasar tanpa membatasi skrip Next (butuh nonce); fokus ke vektor yang paling berbahaya.
  {
    key: "Content-Security-Policy",
    value: [
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "upgrade-insecure-requests",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  experimental: {
    // Halaman yang baru dibuka disimpan 30 detik di cache router klien: kembali ke menu sebelumnya terasa instan.
    // Server action yang memanggil revalidatePath tetap mengosongkan cache ini, jadi data hasil aksi selalu terbaru.
    staleTimes: { dynamic: 30, static: 180 },
    // Bukti bayar pendaftaran event (maks 1,5 MB) & gambar stempel/tanda tangan sertifikat (maks 3 MB)
    // dikirim lewat Server Action; bawaan Next hanya 1 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // Matikan streaming metadata: tag <title>/og:* selalu dikirim di <head> untuk semua user agent.
  // Tanpa ini, UA mirip browser (WhatsApp Web/Desktop, iMessage, Telegram, LINE) menerima meta di akhir <body>
  // sehingga pratinjau tautan kosong (hanya nama domain, tanpa gambar).
  htmlLimitedBots: /.*/,
  serverExternalPackages: ["sharp", "pdf-lib", "@pdf-lib/fontkit", "qrcode", "nodemailer"],
  poweredByHeader: false,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "pmvajmcmcvxvmrjedcki.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      // Layar registrasi ulang memindai QR tiket dengan kamera HP petugas (hanya dari situs sendiri).
      {
        source: "/admin/peserta/:eventId/registrasi-ulang",
        headers: [{ key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" }],
      },
    ];
  },
};

export default nextConfig;
