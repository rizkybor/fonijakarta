import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { athleteCard, batchFilename, BATCH_LIMIT, buildMany, mergeCards, pdfResponse, zipCards, zipResponse, type AthleteCardRow } from "@/lib/idcard";
import { recapScope } from "../data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Unduh FIDI massal. Query: ids=<uuid>&ids=... (pilihan) atau klub=<uuid> (semua atlet klub),
 * mode=zip (PDF per orang dalam folder wilayah/klub) | pdf (satu PDF gabungan). Cakupan sama dengan Rekap atlet.
 */
export async function GET(req: Request) {
  const session = await requirePermission("atlet.view");
  const url = new URL(req.url);
  const ids = url.searchParams.getAll("ids").flatMap((v) => v.split(",")).map((v) => v.trim()).filter((v) => /^[0-9a-f-]{36}$/i.test(v));
  const klub = url.searchParams.get("klub");
  const mode = url.searchParams.get("mode") === "pdf" ? "pdf" : "zip";
  if (ids.length === 0 && !(klub && /^[0-9a-f-]{36}$/i.test(klub))) return NextResponse.json({ error: "Pilih minimal satu atlet." }, { status: 400 });
  if (ids.length > BATCH_LIMIT) return NextResponse.json({ error: `Maksimal ${BATCH_LIMIT} kartu per unduhan.` }, { status: 400 });

  const supabase = await createServerSupabase();
  const scope = recapScope(session);
  let q = supabase.from("athlete_recap").select("*").order("klub_name").order("name").limit(BATCH_LIMIT);
  if (ids.length) q = q.in("id", ids); else q = q.eq("klub_id", klub!);
  if (scope.region) q = q.eq("region", scope.region);
  if (scope.klubId) q = q.eq("klub_id", scope.klubId);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = ((data ?? []) as AthleteCardRow[]).filter((a) => a.member_no);
  if (rows.length === 0) return NextResponse.json({ error: "Tidak ada atlet yang bisa diunduh." }, { status: 404 });

  const people = rows.map(athleteCard);
  const pdfs = await buildMany(people);
  const scopeName = new Set(rows.map((r) => r.klub_name)).size === 1 ? rows[0].klub_name : new Set(rows.map((r) => r.region)).size === 1 ? rows[0].region : "Pilihan";
  if (mode === "pdf") return pdfResponse(await mergeCards(pdfs, `FIDI Atlet · ${scopeName}`), batchFilename("atlet", scopeName, "pdf"));
  return zipResponse(zipCards(people, pdfs), batchFilename("atlet", scopeName, "zip"));
}
