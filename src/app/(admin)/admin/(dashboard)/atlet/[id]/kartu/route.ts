import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { athleteCard, buildIdCard, cardFilename, pdfResponse, type AthleteCardRow } from "@/lib/idcard";
import { recapScope } from "../../data";
import { fidiBlockedResponse, fidiMissing } from "@/lib/fidi";

export const dynamic = "force-dynamic";

/** PDF FIDI (FONI DKI Identity) satu atlet. Boleh: provinsi, cabang wilayahnya, klub pemilik. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("atlet.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("athlete_recap").select("*").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: `${error.message}. Pastikan migrasi 2000 dan 2100 sudah dijalankan.` }, { status: 500 });
  const a = data as AthleteCardRow | null;
  const scope = recapScope(session);
  if (!a || (scope.region && a.region !== scope.region) || (scope.klubId && (a as unknown as { klub_id: string }).klub_id !== scope.klubId)) return NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
  if (!a.member_no) return NextResponse.json({ error: "Nomor anggota belum ada. Jalankan migrasi 2100." }, { status: 500 });
  const missing = fidiMissing(a);
  if (missing.length) return fidiBlockedResponse({ title: `FiDi ${a.name} belum bisa diunduh`, rows: [{ name: a.name, missing, href: `/admin/atlet/${a.id}` }] });
  const person = athleteCard(a);
  return pdfResponse(await buildIdCard(person), cardFilename(person));
}
