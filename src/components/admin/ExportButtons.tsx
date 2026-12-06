import { FileSpreadsheet, FileText } from "lucide-react";
import { buttonClass } from "@/components/admin/ui";

/** Tautan unduh Excel & PDF (A4) Klub & atlet, membawa filter yang sedang aktif. */
export default function ExportButtons({ params }: { params: Record<string, string | undefined> }) {
  const qs = (format: string) => {
    const u = new URLSearchParams({ format });
    for (const [k, v] of Object.entries(params)) if (v) u.set(k, v);
    return `/admin/klub/export?${u.toString()}`;
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <a href={qs("xlsx")} className={buttonClass("secondary", "sm")} title="Unduh Excel: sheet Klub dan sheet Atlet"><FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Excel</a>
      <a href={qs("pdf")} className={buttonClass("secondary", "sm")} title="Unduh PDF ukuran A4"><FileText className="h-4 w-4 text-rose-600" /> PDF</a>
    </span>
  );
}
