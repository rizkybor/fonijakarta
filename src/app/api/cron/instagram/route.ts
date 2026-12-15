import { revalidatePath, revalidateTag } from "next/cache";
import { getInstagramToken, IG_TAG, isFacebookToken, markInstagramError, refreshInstagramToken, saveInstagramToken } from "@/lib/instagram";

/**
 * Cron Vercel (lihat vercel.json, tiap Senin 03.00 WIB): perpanjang token Instagram 60 hari
 * dan segarkan cache data beranda. Dilindungi CRON_SECRET (Vercel mengirim "Authorization: Bearer <CRON_SECRET>").
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const row = await getInstagramToken();
  if (!row) return Response.json({ ok: true, skipped: "Instagram belum terhubung" });
  if (isFacebookToken(row.access_token)) {
    // Token EAA… (Business Login) tidak bisa diperpanjang via ig_refresh_token; cukup segarkan cache.
    revalidateTag(IG_TAG, "max");
    revalidatePath("/");
    return Response.json({ ok: true, skipped: "token EAA… tidak diperpanjang", revalidated: true });
  }

  // Token harus berumur ≥ 24 jam untuk bisa diperpanjang.
  if (Date.now() - new Date(row.refreshed_at).getTime() < 24 * 3600 * 1000) {
    return Response.json({ ok: true, skipped: "token baru diperbarui < 24 jam" });
  }
  try {
    const r = await refreshInstagramToken(row.access_token);
    await saveInstagramToken({ access_token: r.access_token, account_id: row.account_id ?? "", username: row.username ?? "", expires_in: r.expires_in });
    revalidateTag(IG_TAG, "max");
    revalidatePath("/");
    return Response.json({ ok: true, refreshed: true, expires_in_days: Math.round(r.expires_in / 86400) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "gagal";
    await markInstagramError(msg);
    return Response.json({ ok: false, error: msg }, { status: 502 });
  }
}
