import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchActivePointSystems } from "@/lib/points";
import { buildAtletPdf, buildAtletXlsx } from "@/lib/atletExport";
import { REGIONS } from "@/lib/regions";
import { fetchRecapAll, recapScope, SORTS, type AtletFilters } from "../data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SORT_LABEL: Record<string, string> = { name: "nama", klub: "klub", region: "wilayah", class: "kelas", age: "usia", joined: "bergabung", total: "total poin", delegasi: "jumlah delegasi", rank: "peringkat terbaik", updated: "terakhir diubah" };

/** Unduh Rekap atlet: /admin/atlet/export?format=xlsx|pdf + filter yang sama dengan halaman (q, region, klub, gender, class, status, sort, dir). */
export async function GET(request: Request) {
  const session = await requirePermission("atlet.view");
  const sp = new URL(request.url).searchParams;
  const format = sp.get("format") === "pdf" ? "pdf" : "xlsx";
  const pick = (k: string) => sp.get(k)?.trim() || undefined;
  const region = pick("region"), klub = pick("klub"), sort = pick("sort");
  const filters: AtletFilters = {
    q: pick("q")?.slice(0, 80),
    region: region && (REGIONS as readonly string[]).includes(region) ? region : undefined,
    klub: klub && /^[0-9a-f-]{36}$/i.test(klub) ? klub : undefined,
    gender: ["L", "P"].includes(sp.get("gender") ?? "") ? sp.get("gender")! : undefined,
    class: pick("class")?.toUpperCase().slice(0, 10),
    status: ["active", "inactive"].includes(sp.get("status") ?? "") ? sp.get("status")! : undefined,
    sort: sort && (SORTS[sort] || /^points:[0-9a-f-]{36}$/i.test(sort)) ? sort : undefined,
    dir: sp.get("dir") === "desc" ? "desc" : undefined,
  };
  const supabase = await createServerSupabase();
  const scope = recapScope(session);
  const [{ rows, truncated }, systems, klubRes] = await Promise.all([
    fetchRecapAll(filters, session),
    fetchActivePointSystems(supabase),
    filters.klub ? supabase.from("klub").select("name").eq("id", filters.klub).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const klubName = (klubRes.data as { name: string } | null)?.name;

  const scopeLabel = scope.klubId ? (session.klubName ?? "Klub") : klubName ?? scope.region ?? filters.region ?? "Semua wilayah";
  const parts = [scope.region ?? filters.region ?? (scope.klubId ? null : "Semua wilayah"), klubName && `klub ${klubName}`,
    filters.gender && (filters.gender === "L" ? "laki-laki" : "perempuan"), filters.class && `kelas ${filters.class}`,
    filters.status && (filters.status === "active" ? "aktif" : "nonaktif"), filters.q && `pencarian "${filters.q}"`,
    `urut ${filters.sort?.startsWith("points:") ? `poin ${systems.find((s) => s.id === filters.sort!.slice(7))?.name ?? ""}` : SORT_LABEL[filters.sort ?? "name"]} ${filters.dir === "desc" ? "turun" : "naik"}`,
  ].filter(Boolean) as string[];

  const data = { rows, systems, filterText: parts.join(" · "), scopeLabel, showKlub: !scope.klubId, showRegion: !scope.region && !scope.klubId, truncated, generatedAt: new Date() };
  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const slug = scopeLabel.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "atlet";
  const base = `rekap-atlet-${slug}-${stamp}`;
  if (format === "pdf") {
    const bytes = await buildAtletPdf(data);
    return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${base}.pdf"`, "Cache-Control": "no-store" } });
  }
  const bytes = buildAtletXlsx(data);
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${base}.xlsx"`, "Cache-Control": "no-store" } });
}
