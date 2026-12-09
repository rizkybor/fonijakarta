import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { buildPengurusCard, pdfResponse, pengurusCardFilename, type PengurusCardRow } from "@/lib/idcard";
import { toPengurusCard } from "@/lib/pengurusCard";

export const dynamic = "force-dynamic";

/** PDF FiDi satu pengurus (bukan Pelindung, Pembina, Penasehat). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await requirePermission("pengurus.manage");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("pengurus").select("*").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const row = data as PengurusCardRow | null;
  if (!row) return NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
  if (!("member_no" in row)) return NextResponse.json({ error: "FiDi pengurus belum aktif. Jalankan migrasi 20261209006600." }, { status: 500 });
  const card = toPengurusCard(row);
  if (!card) return NextResponse.json({ error: "FiDi pengurus tidak berlaku untuk Pelindung, Pembina, dan Penasehat." }, { status: 400 });
  return pdfResponse(await buildPengurusCard(card), pengurusCardFilename(card));
}
