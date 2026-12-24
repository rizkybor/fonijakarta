import { createAdminSupabase } from "@/lib/supabase/admin";

/**
 * Cron harian (vercel.json 02.00 WIB; di VPS lewat crontab): hapus data kontak peserta Non FiDi tanpa data atlet
 * 30 hari setelah event selesai (RPC purge_guest_participants, migrasi 8200) beserta file bukti bayarnya.
 * Nama, jenis kelamin, tahun lahir, kelas & asal tetap disimpan untuk hasil lomba dan verifikasi sertifikat.
 * Dilindungi CRON_SECRET ("Authorization: Bearer <CRON_SECRET>").
 */
export const dynamic = "force-dynamic";

const RETENTION_DAYS = 30;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const admin = createAdminSupabase();
  const { data, error } = await admin.rpc("purge_guest_participants", { p_days: RETENTION_DAYS });
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });

  const rows = (data ?? []) as { id: string; payment_proof: string | null }[];
  const proofs = rows.map((r) => r.payment_proof).filter((p): p is string => Boolean(p && p.startsWith("pendaftaran/")));
  let removed = 0, failed = 0;
  for (let i = 0; i < proofs.length; i += 100) {
    const batch = proofs.slice(i, i + 100);
    const { error: rmErr } = await admin.storage.from("dokumen").remove(batch);
    if (rmErr) failed += batch.length; else removed += batch.length;
  }
  return Response.json({ ok: failed === 0, purged: rows.length, proofs_removed: removed, proofs_failed: failed });
}
