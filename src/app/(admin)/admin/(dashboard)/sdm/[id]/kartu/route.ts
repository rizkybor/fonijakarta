import { NextResponse } from "next/server";
import { regionScope, requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { buildIdCard, cardFilename, pdfResponse, sdmCard, type SdmCardRow } from "@/lib/idcard";
import { SDM_ROLES } from "@/lib/validations/sdm";

export const dynamic = "force-dynamic";

/** PDF FIDI satu tenaga ahli. Boleh: provinsi dan cabang wilayahnya. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("sdm.manage");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("sdm_tersertifikasi").select("*").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const s = data as SdmCardRow | null;
  const scope = regionScope(session);
  if (!s || (scope && s.region !== scope)) return NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
  if (!s.member_no) return NextResponse.json({ error: "Nomor anggota belum ada. Jalankan migrasi 2100." }, { status: 500 });
  const person = sdmCard(s, SDM_ROLES.find((r) => r.value === s.role)?.label ?? s.role);
  return pdfResponse(await buildIdCard(person), cardFilename(person));
}
