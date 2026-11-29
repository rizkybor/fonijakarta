import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { buildIdCard, pdfResponse, safeFilename, SITE_URL } from "@/lib/idcard";
import { fmtDate } from "@/lib/datetime";
import { recapScope, type RecapRow } from "../../data";

export const dynamic = "force-dynamic";

/** PDF FIDI (FONI DKI Identity) atlet. Boleh: provinsi, cabang wilayahnya, klub pemilik (sama dengan akses Rekap atlet). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("atlet.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("athlete_recap").select("*").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: `${error.message}. Pastikan migrasi 2000 sudah dijalankan.` }, { status: 500 });
  const a = data as RecapRow & { member_no: string | null };
  const scope = recapScope(session);
  if (!a || (scope.region && a.region !== scope.region) || (scope.klubId && a.klub_id !== scope.klubId)) return NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
  if (!a.member_no) return NextResponse.json({ error: "Nomor anggota belum ada. Jalankan migrasi 2000 dan 2100." }, { status: 500 });

  const year = new Date().getFullYear() + 1;
  const bytes = await buildIdCard({
    kind: "atlet", memberNo: a.member_no, name: a.name, title: `Atlet · Kelas ${a.class} · ${a.gender === "L" ? "Putra" : "Putri"}`,
    klub: a.klub_name, region: a.region, photo: a.photo,
    details: [
      ...(a.birth_date ? [["Tanggal lahir", `${a.birth_place ? `${a.birth_place}, ` : ""}${fmtDate(a.birth_date, "long")}`] as [string, string]] : []),
      ...(a.si_card ? [["SI card", a.si_card] as [string, string]] : []),
      ...(a.joined_at ? [["Bergabung", fmtDate(a.joined_at, "long")] as [string, string]] : []),
      ["Status", a.status === "active" ? "Aktif" : "Nonaktif"],
    ],
    validUntil: `31 Des ${year}`, verifyUrl: `${SITE_URL}/verifikasi/${a.member_no}`,
  });
  return pdfResponse(bytes, `${a.member_no}-${safeFilename(a.name)}.pdf`);
}
