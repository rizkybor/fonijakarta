import { notFound } from "next/navigation";
import { hasPermission, requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { buildDelegasiPdf, buildDelegasiXlsx, type DelegasiEntry } from "@/lib/delegasiExport";
import type { DelegationStatus, ResultStatus } from "@/lib/validations/delegasi";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Prof = { birth_date: string | null; birth_place: string | null; phone: string | null; si_card: string | null };
type Row = {
  category_id: string; bib: string | null; result_status: ResultStatus; result_rank: number | null; result_time: string | null; notes: string | null;
  athletes: { id: string; name: string; gender: string; class: string; member_no: string | null; iof_id: string | null; klub: { name: string; region: string } | null; athlete_profiles: Prof | Prof[] | null } | null;
};

/** Unduh daftar kontingen: /admin/delegasi/<id>/ekspor?format=xlsx|pdf. Isi mengikuti RLS (Pengcab/klub: atlet di cakupannya). */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("delegasi.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const format = new URL(request.url).searchParams.get("format") === "pdf" ? "pdf" : "xlsx";
  const supabase = await createServerSupabase();
  const [{ data: d }, { data: cats }, { data: rows }] = await Promise.all([
    supabase.from("delegations").select("name, organizer, location, starts_at, ends_at, status").eq("id", id).maybeSingle(),
    supabase.from("delegation_categories").select("id, name, class, sort_order").eq("delegation_id", id).order("sort_order").order("name"),
    supabase.from("delegation_athletes")
      .select("category_id, bib, result_status, result_rank, result_time, notes, athletes(id, name, gender, class, member_no, iof_id, klub(name, region), athlete_profiles(birth_date, birth_place, phone, si_card))")
      .eq("delegation_id", id),
  ]);
  if (!d) notFound();

  const catOf = new Map((cats ?? []).map((c, i) => [c.id as string, { label: `${c.name} ${c.class}`, order: i }]));
  const entries: DelegasiEntry[] = ((rows ?? []) as unknown as Row[]).filter((r) => r.athletes).map((r) => {
    const a = r.athletes!;
    const p = (Array.isArray(a.athlete_profiles) ? a.athlete_profiles[0] : a.athlete_profiles) ?? null;
    const c = catOf.get(r.category_id);
    return {
      person: {
        athleteId: a.id, name: a.name, gender: a.gender, class: a.class, memberNo: a.member_no, iofId: a.iof_id,
        klub: a.klub?.name ?? "–", region: a.klub?.region ?? "–",
        birthDate: p?.birth_date ?? null, birthPlace: p?.birth_place ?? null, phone: p?.phone ?? null, siCard: p?.si_card ?? null,
      },
      category: c?.label ?? "–", categoryOrder: c?.order ?? 999,
      bib: r.bib, status: r.result_status, rank: r.result_rank, time: r.result_time ? r.result_time.slice(0, 8) : null, notes: r.notes,
    };
  });

  const scopeLabel = hasPermission(session, "delegasi.manage") ? null
    : session.role === "cabang" ? `Atlet wilayah ${session.region}` : session.role === "klub" ? `Atlet ${session.klubName ?? "klub"}` : null;
  const data = {
    name: d.name as string, organizer: d.organizer as string | null, location: d.location as string | null,
    startsAt: d.starts_at as string | null, endsAt: d.ends_at as string | null, status: d.status as DelegationStatus,
    entries, scopeLabel, generatedAt: new Date(),
  };
  const slug = data.name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "delegasi";
  const base = `kontingen-${slug}`;
  if (format === "pdf") {
    const bytes = await buildDelegasiPdf(data);
    return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${base}.pdf"`, "Cache-Control": "no-store" } });
  }
  const bytes = buildDelegasiXlsx(data);
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${base}.xlsx"`, "Cache-Control": "no-store" } });
}
