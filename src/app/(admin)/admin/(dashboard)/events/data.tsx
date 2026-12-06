import "server-only";

import Link from "next/link";
import { Pencil, ExternalLink } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { PAGE_SIZE, pageRangePlusOne, splitPage, likePattern } from "@/lib/paging";
import { todayJakarta } from "@/lib/events";
import { Badge, IndexTd, Td, buttonClass, trClass } from "@/components/admin/ui";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import { EVENT_STATUSES, type EventRow } from "@/lib/validations/events";
import { deleteEvent } from "./actions";

export type EventFilters = { q?: string; status?: string; category?: string; time?: string };
type Row = Pick<EventRow, "id" | "title" | "date" | "starts_at" | "location" | "category" | "status" | "is_past" | "show_in_calendar">;

export async function fetchEvents(filters: EventFilters, page: number) {
  const supabase = await createServerSupabase();
  const [from, to] = pageRangePlusOne(page);
  const today = todayJakarta();
  let q = supabase
    .from("events")
    .select("*") // "*" agar tetap jalan sebelum migrasi 5000 (show_in_calendar) dijalankan
    .order("starts_at", { ascending: filters.time === "upcoming", nullsFirst: false })
    .range(from, to);
  if (filters.q) q = q.ilike("title", likePattern(filters.q));
  if (filters.status) q = q.eq("status", filters.status);
  if (filters.category) q = q.eq("category", filters.category);
  if (filters.time === "upcoming") q = q.gte("starts_at", today);
  if (filters.time === "past") q = q.lt("starts_at", today);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return splitPage((data ?? []) as Row[]);
}

const TONE: Record<string, "success" | "info" | "neutral" | "warning"> = { registration_open: "success", upcoming: "info", ongoing: "warning", completed: "neutral" };

export function renderEventRows(rows: Row[], page: number) {
  const offset = (page - 1) * PAGE_SIZE;
  const label = (v: string) => EVENT_STATUSES.find((s) => s.value === v)?.label ?? v;
  return rows.map((row, i) => (
    <RowLink key={row.id} href={`/admin/events/${row.id}`} className={trClass}>
      <IndexTd n={offset + i + 1} />
      <Td>
        <div className="font-medium text-slate-900">{row.title}</div>
        <div className="text-[11.5px] leading-4 text-slate-400">{row.category}{row.is_past ? " · sudah lewat" : ""}{row.show_in_calendar === false ? " · tidak di kalender" : ""}</div>
      </Td>
      <Td className="hidden md:table-cell whitespace-nowrap">{row.date}</Td>
      <Td className="hidden lg:table-cell">{row.location}</Td>
      <Td><Badge tone={TONE[row.status] ?? "neutral"}>{label(row.status)}</Badge></Td>
      <Td align="right">
        <div className="flex items-center justify-end gap-0.5">
          <Link href={`/events/${row.id}`} target="_blank" title="Lihat di situs" className={buttonClass("ghost", "sm", "px-2")}><ExternalLink className="h-3.5 w-3.5" /></Link>
          <Link href={`/admin/events/${row.id}`} className={buttonClass("ghost", "sm")}><Pencil className="h-3.5 w-3.5" /> Ubah</Link>
          <DeleteButton label={row.title} action={deleteEvent.bind(null, row.id)} />
        </div>
      </Td>
    </RowLink>
  ));
}
