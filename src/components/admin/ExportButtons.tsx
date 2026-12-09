import { FileSpreadsheet, FileText } from "lucide-react";
import { buttonClass } from "@/components/admin/ui";

/** Tautan unduh Excel & PDF (A4), membawa filter yang sedang aktif. Bawaan: Klub & atlet. */
export default function ExportButtons({ params, base = "/admin/klub/export", xlsxTitle = "Unduh Excel: sheet Klub dan sheet Atlet" }: { params: Record<string, string | undefined>; base?: string; xlsxTitle?: string }) {
  const qs = (format: string) => {
    const u = new URLSearchParams({ format });
    for (const [k, v] of Object.entries(params)) if (v) u.set(k, v);
    return `${base}?${u.toString()}`;
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <a href={qs("xlsx")} className={buttonClass("secondary", "sm")} title={xlsxTitle}><FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel</a>
      <a href={qs("pdf")} className={buttonClass("secondary", "sm")} title="Unduh PDF ukuran A4"><FileText className="h-4 w-4 text-rose-600" /> PDF</a>
    </span>
  );
}
