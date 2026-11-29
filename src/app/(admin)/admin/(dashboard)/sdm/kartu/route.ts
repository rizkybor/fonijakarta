import { NextResponse } from "next/server";
import { regionScope, requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { batchFilename, BATCH_LIMIT, buildMany, mergeCards, pdfResponse, sdmCard, zipCards, zipResponse, type SdmCardRow } from "@/lib/idcard";
import { SDM_ROLES } from "@/lib/validations/sdm";
import { REGIONS } from "@/lib/regions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Unduh FIDI tenaga ahli massal: ids=... (pilihan) atau region=<wilayah> (semua di wilayah); mode=zip|pdf. */
export async function GET(req: Request) {
  const session = await requirePermission("sdm.manage");
  const url = new URL(req.url);
  const ids = url.searchParams.getAll("ids").flatMap((v) => v.split(",")).map((v) => v.trim()).filter((v) => /^[0-9a-f-]{36}$/i.test(v));
  const region = url.searchParams.get("region");
  const mode = url.searchParams.get("mode") === "pdf" ? "pdf" : "zip";
  if (ids.length === 0 && !(region && (REGIONS as readonly string[]).includes(region))) return NextResponse.json({ error: "Pilih minimal satu tenaga ahli." }, { status: 400 });
  if (ids.length > BATCH_LIMIT) return NextResponse.json({ error: `Maksimal ${BATCH_LIMIT} kartu per unduhan.` }, { status: 400 });

  const supabase = await createServerSupabase();
  const scope = regionScope(session);
  let q = supabase.from("sdm_tersertifikasi").select("*").order("region").order("name").limit(BATCH_LIMIT);
  if (ids.length) q = q.in("id", ids); else q = q.eq("region", region!);
  if (scope) q = q.eq("region", scope);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = ((data ?? []) as SdmCardRow[]).filter((s) => s.member_no);
  if (rows.length === 0) return NextResponse.json({ error: "Tidak ada tenaga ahli yang bisa diunduh." }, { status: 404 });

  const people = rows.map((s) => sdmCard(s, SDM_ROLES.find((r) => r.value === s.role)?.label ?? s.role));
  const pdfs = await buildMany(people);
  const scopeName = new Set(rows.map((r) => r.region)).size === 1 ? rows[0].region : "Pilihan";
  if (mode === "pdf") return pdfResponse(await mergeCards(pdfs, `FIDI Tenaga Ahli · ${scopeName}`), batchFilename("sdm", scopeName, "pdf"));
  return zipResponse(zipCards(people, pdfs), batchFilename("sdm", scopeName, "zip"));
}
