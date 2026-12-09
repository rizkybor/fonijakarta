import { requirePermission, regionScope } from "@/lib/auth/admin";
import { buildKlubPdf, buildKlubXlsx, fetchExportData, filterSummary, type ExportFilters } from "@/lib/klubExport";
import { REGIONS } from "@/lib/regions";

/** Unduh Klub & atlet: /admin/klub/export?format=xlsx|pdf&q=&region=&registered=&account=&legal=&klub=<id> */
export async function GET(request: Request) {
  const session = await requirePermission("klub.manage");
  const sp = new URL(request.url).searchParams;
  const format = sp.get("format") === "pdf" ? "pdf" : "xlsx";
  const pick = (k: string) => sp.get(k)?.trim() || undefined;
  const region = pick("region");
  const klub = pick("klub");
  const filters: ExportFilters = {
    q: pick("q")?.slice(0, 80),
    region: region && (REGIONS as readonly string[]).includes(region) ? region : undefined,
    registered: ["0", "1"].includes(sp.get("registered") ?? "") ? sp.get("registered")! : undefined,
    account: ["0", "1"].includes(sp.get("account") ?? "") ? sp.get("account")! : undefined,
    legal: ["0", "1"].includes(sp.get("legal") ?? "") ? sp.get("legal")! : undefined,
    klub: klub && /^[0-9a-f-]{36}$/i.test(klub) ? klub : undefined,
  };
  const scope = regionScope(session);
  const data = await fetchExportData(filters, scope);
  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const slug = data.scopeLabel.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "klub";
  const base = `klub-atlet-${slug}-${stamp}`;
  if (format === "pdf") {
    const bytes = await buildKlubPdf(data, filters.klub ? data.scopeLabel : filterSummary(filters, scope));
    return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${base}.pdf"`, "Cache-Control": "no-store" } });
  }
  const bytes = buildKlubXlsx(data);
  return new Response(Buffer.from(bytes), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${base}.xlsx"`, "Cache-Control": "no-store" } });
}
