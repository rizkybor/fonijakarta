import { NextResponse } from "next/server";
import { regionScope, requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { buildIdCard, pdfResponse, safeFilename, SITE_URL } from "@/lib/idcard";
import { SDM_ROLES, type SdmRow } from "@/lib/validations/sdm";

export const dynamic = "force-dynamic";

/** PDF FIDI (FONI DKI Identity) tenaga ahli (SDM tersertifikasi). Boleh: provinsi dan cabang wilayahnya. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("sdm.manage");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "ID tidak valid" }, { status: 400 });
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("sdm_tersertifikasi").select("*").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const s = data as (SdmRow & { member_no?: string | null; photo?: string | null }) | null;
  const scope = regionScope(session);
  if (!s || (scope && s.region !== scope)) return NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
  if (!s.member_no) return NextResponse.json({ error: "Nomor anggota belum ada. Jalankan migrasi 2000 dan 2100." }, { status: 500 });

  const role = SDM_ROLES.find((r) => r.value === s.role)?.label ?? s.role;
  const year = new Date().getFullYear() + 1;
  const bytes = await buildIdCard({
    kind: "sdm", memberNo: s.member_no, name: s.name, title: `${role.replace(/\s*\(.*\)/, "")} tersertifikasi`,
    klub: s.club, region: s.region, photo: s.photo,
    details: [["Sertifikasi", role], ["Telepon", s.phone]],
    validUntil: `31 Des ${year}`, verifyUrl: `${SITE_URL}/verifikasi/${s.member_no}`,
  });
  return pdfResponse(bytes, `${s.member_no}-${safeFilename(s.name)}.pdf`);
}
