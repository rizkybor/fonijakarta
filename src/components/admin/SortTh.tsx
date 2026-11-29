import Link from "next/link";
import { ArrowDownAZ, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Kepala kolom yang bisa diurutkan lewat query string (?sort=key&dir=asc|desc).
 * Server component: tautan biasa, tanpa JS.
 */
export default function SortTh({
  label, sortKey, current, dir, params, pathname, align = "left", className, defaultDir = "asc",
}: {
  label: string; sortKey: string; current: string; dir: "asc" | "desc";
  params: Record<string, string | undefined>; pathname: string;
  align?: "left" | "right" | "center"; className?: string; defaultDir?: "asc" | "desc";
}) {
  const active = current === sortKey;
  const nextDir = active ? (dir === "asc" ? "desc" : "asc") : defaultDir;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v && k !== "sort" && k !== "dir") qs.set(k, v);
  qs.set("sort", sortKey); qs.set("dir", nextDir);
  return (
    <th scope="col" aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
      className={cn("whitespace-nowrap px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-foni-navy/60", align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left", className)}>
      <Link href={`${pathname}?${qs}`} scroll={false} className={cn("inline-flex items-center gap-1 hover:text-foni-navy", active && "text-foni-navy")}>
        {label}
        {active ? <ArrowDownAZ className={cn("h-3.5 w-3.5 text-foni-orange", dir === "desc" && "rotate-180")} /> : <ArrowUpDown className="h-3 w-3 opacity-40" />}
      </Link>
    </th>
  );
}
