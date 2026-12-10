import "server-only";

import EventThumb from "@/components/admin/EventThumb";
import Link from "next/link";
import { Pencil, ExternalLink, ClipboardList, Eye } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import { PAGE_SIZE, pageRangePlusOne, splitPage, likePattern } from "@/lib/paging";
import { todayJakarta } from "@/lib/events";
import type { AdminSession } from "@/lib/auth/admin";
import { Badge, IndexTd, Td, buttonClass, trClass } from "@/components/admin/ui";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import { APPROVAL_STATUSES, EVENT_STATUSES, type ApprovalStatus, type EventRow } from "@/lib/validations/events";
import { canEditEvent, canReviewEvent, eventAccess, ownsEvent } from "./access";
import { deleteEvent } from "./actions";

export type EventFilters = { q?: string; status?: string; category?: string; time?: string; approval?: string; owner?: string };
type Row = Pick<EventRow, "id" | "title" | "date" | "starts_at" | "location" | "category" | "status" | "is_past" | "show_in_calendar" | "owner_level" | "owner_region" | "owner_klub_id" | "approval_status" | "image">
  & { owner_klub?: { name: string } | null };

/**
 * Daftar event sesuai cakupan:
 *  Pengprov (events.manage) semua event; reviewer Pengprov tanpa events.manage: event cabang & klub;
 *  Pengcab: event miliknya + event klub di wilayahnya; Pengurus Klub: event klubnya.
 */
export async function fetchEvents(session: AdminSession, filters: EventFilters, page: number) {
  const supabase = await createServerSupabase();
  const access = eventAccess(session);
  const [from, to] = pageRangePlusOne(page);
  const today = todayJakarta();
  let q = supabase
    .from("events")
    .select("*, owner_klub:owner_klub_id(name)")
    .order("starts_at", { ascending: filters.time === "upcoming", nullsFirst: false })
    .range(from, to);
  if (session.role === "klub") q = q.eq("owner_level", "klub").eq("owner_klub_id", session.klubId ?? "-");
  else if (session.role === "cabang") q = q.in("owner_level", ["cabang", "klub"]).eq("owner_region", session.region ?? "-");
  else if (!access.full) q = q.in("owner_level", ["cabang", "klub"]);
  if (filters.q) q = q.ilike("title", likePattern(filters.q));
  if (filters.status) q = q.eq("status", filters.status);
  if (filters.category) q = q.eq("category", filters.category);
  if (filters.approval && filters.approval in APPROVAL_STATUSES) q = q.eq("approval_status", filters.approval);
  if (filters.owner === "provinsi" || filters.owner === "cabang" || filters.owner === "klub") q = q.eq("owner_level", filters.owner);
  if (filters.time === "upcoming") q = q.gte("starts_at", today);
  if (filters.time === "past") q = q.lt("starts_at", today);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return splitPage((data ?? []) as Row[]);
}

/** Jumlah event menunggu persetujuan saya (untuk pemberitahuan di daftar). */
export async function countPendingReview(session: AdminSession) {
  if (!eventAccess(session).review) return 0;
  const supabase = await createServerSupabase();
  let q = supabase.from("events").select("id", { count: "exact", head: true }).eq("approval_status", "pending");
  q = session.role === "cabang" ? q.eq("owner_level", "klub").eq("owner_region", session.region ?? "-") : q.in("owner_level", ["cabang", "klub"]);
  const { count } = await q;
  return count ?? 0;
}

const TONE: Record<string, "success" | "info" | "neutral" | "warning"> = { registration_open: "success", upcoming: "info", ongoing: "warning", completed: "neutral" };

export function ownerLabel(row: Pick<Row, "owner_level" | "owner_region" | "owner_klub">) {
  if (row.owner_level === "klub") return row.owner_klub?.name ?? "Klub";
  if (row.owner_level === "cabang") return `Pengcab ${row.owner_region ?? ""}`.trim();
  return "Pengprov";
}

export function ApprovalBadge({ status }: { status: ApprovalStatus | null | undefined }) {
  const a = APPROVAL_STATUSES[status ?? "approved"] ?? APPROVAL_STATUSES.approved;
  return <Badge tone={a.tone}>{a.label}</Badge>;
}

export function renderEventRows(session: AdminSession, rows: Row[], page: number, showPeserta = false) {
  const offset = (page - 1) * PAGE_SIZE;
  const label = (v: string) => EVENT_STATUSES.find((s) => s.value === v)?.label ?? v;
  const full = eventAccess(session).full;
  return rows.map((row, i) => {
    const approval = row.approval_status ?? "approved";
    const editable = canEditEvent(session, row);
    const canDelete = full || (ownsEvent(session, row) && approval !== "approved");
    const reviewNow = approval === "pending" && canReviewEvent(session, row);
    return (
      <RowLink key={row.id} href={`/admin/events/${row.id}`} className={trClass}>
        <IndexTd n={offset + i + 1} />
        <Td>
          <div className="flex items-center gap-3">
            <EventThumb src={row.image} alt={`Poster ${row.title}`} width={36} />
            <div className="min-w-0">
              <div className="font-medium text-slate-900">{row.title}</div>
              <div className="text-[11.5px] leading-4 text-slate-400">{row.category}{row.is_past ? " · sudah lewat" : ""}{row.show_in_calendar === false ? " · tidak di kalender" : ""}</div>
            </div>
          </div>
        </Td>
        <Td className="hidden md:table-cell whitespace-nowrap">{row.date}</Td>
        <Td className="hidden lg:table-cell">{ownerLabel(row)}</Td>
        <Td>
          <div className="flex flex-col gap-0.5">
            <Badge tone={TONE[row.status] ?? "neutral"}>{label(row.status)}</Badge>
            {approval !== "approved" ? <ApprovalBadge status={approval} /> : null}
          </div>
        </Td>
        <Td align="right">
          <div className="flex items-center justify-end gap-0.5">
            {approval === "approved" ? <Link href={`/events/${row.id}`} target="_blank" title="Lihat di situs" className={buttonClass("ghost", "sm", "px-2")}><ExternalLink className="h-3.5 w-3.5" /></Link> : null}
            {showPeserta || ownsEvent(session, row) ? <Link href={`/admin/peserta/${row.id}`} title="Peserta & registrasi ulang" className={buttonClass("ghost", "sm", "px-2")}><ClipboardList className="h-3.5 w-3.5" /></Link> : null}
            {editable
              ? <Link href={`/admin/events/${row.id}`} className={buttonClass("ghost", "sm", "px-2")} title="Ubah" aria-label="Ubah"><Pencil className="h-3.5 w-3.5" /></Link>
              : <Link href={`/admin/events/${row.id}`} className={buttonClass(reviewNow ? "secondary" : "ghost", "sm")}><Eye className="h-3.5 w-3.5" /> {reviewNow ? "Tinjau" : "Lihat"}</Link>}
            {canDelete ? <DeleteButton label={row.title} action={deleteEvent.bind(null, row.id)} /> : null}
          </div>
        </Td>
      </RowLink>
    );
  });
}
