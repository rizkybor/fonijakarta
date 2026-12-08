import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { proofSignedUrl } from "@/lib/registrationProof";
import { requirePeserta } from "../../../data";

/** Buka bukti bayar pendaftaran (signed URL 5 menit). Cakupan mengikuti RLS peserta. */
export async function GET(_req: Request, { params }: { params: Promise<{ eventId: string; pid: string }> }) {
  const { eventId, pid } = await params;
  await requirePeserta("manage", eventId);
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("event_participants").select("payment_proof").eq("id", pid).eq("event_id", eventId).maybeSingle();
  if (!data?.payment_proof) return new Response("Bukti bayar tidak ditemukan", { status: 404 });
  const url = await proofSignedUrl(data.payment_proof);
  if (!url) return new Response("Gagal membuka bukti bayar", { status: 500 });
  redirect(url);
}
