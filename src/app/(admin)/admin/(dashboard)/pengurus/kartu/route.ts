import { NextResponse } from "next/server";
import { zipSync } from "fflate";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { buildPengurusCard, mergeCards, pdfResponse, pengurusCardFilename, zipResponse, type PengurusCardRow } from "@/lib/idcard";
import { toPengurusCard } from "@/lib/pengurusCard";
import { todayJakartaIso } from "@/lib/datetime";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Unduh FiDi semua pengurus yang berhak: mode=zip (PDF per orang) | pdf (satu PDF untuk dicetak). */
export async function GET(req: Request) {
  await requirePermission("pengurus.manage");
  const mode = new URL(req.url).searchParams.get("mode") === "pdf" ? "pdf" : "zip";
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("pengurus").select("*").order("sort_order").order("name").limit(500);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const cards = ((data ?? []) as PengurusCardRow[]).map(toPengurusCard).filter((c) => c !== null);
  if (cards.length === 0) return NextResponse.json({ error: "Belum ada pengurus bernomor FiDi. Jalankan migrasi 20261209006600." }, { status: 404 });

  const pdfs: Uint8Array[] = [];
  for (const c of cards) pdfs.push(await buildPengurusCard(c));
  const stamp = todayJakartaIso().replace(/-/g, "");
  if (mode === "pdf") return pdfResponse(await mergeCards(pdfs, "FiDi Pengurus FONI DKI Jakarta"), `FIDI-Pengurus-${stamp}.pdf`);
  const files: Record<string, Uint8Array> = {};
  cards.forEach((c, i) => { files[pengurusCardFilename(c)] = pdfs[i]; });
  return zipResponse(zipSync(files, { level: 0 }), `FIDI-Pengurus-${stamp}.zip`);
}
