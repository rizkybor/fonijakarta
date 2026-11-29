import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil, ExternalLink } from "lucide-react";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import SavedNotice from "@/components/admin/SavedNotice";
import { EVENT_STATUSES, type EventRow } from "@/lib/validations/events";
import { deleteEvent } from "./actions";

export const metadata: Metadata = { title: "Events" };

const STATUS_STYLE: Record<string, string> = {
  registration_open: "bg-emerald-50 text-emerald-700",
  upcoming: "bg-blue-50 text-blue-700",
  completed: "bg-slate-100 text-slate-500",
};

export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requireRole("superadmin", "admin");
  const { saved } = await searchParams;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("events")
    .select("id, title, date, starts_at, location, category, status, is_past")
    .order("starts_at", { ascending: false, nullsFirst: false })
    .limit(200);
  const rows = (data ?? []) as Pick<EventRow, "id" | "title" | "date" | "starts_at" | "location" | "category" | "status" | "is_past">[];
  const statusLabel = (v: string) => EVENT_STATUSES.find((s) => s.value === v)?.label ?? v;

  return (
    <>
      <PageHeader
        title="Events"
        description="Jadwal kegiatan, kompetisi, dan workshop."
        actions={
          <Link href="/admin/events/new" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust">
            <Plus className="w-4 h-4" /> Tambah event
          </Link>
        }
      />
      <SavedNotice show={Boolean(saved)} error={error?.message} />

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-widest text-slate-500">
            <tr>
              <th className="text-left font-bold px-4 py-3">Event</th>
              <th className="text-left font-bold px-4 py-3 hidden md:table-cell">Tanggal</th>
              <th className="text-left font-bold px-4 py-3 hidden lg:table-cell">Lokasi</th>
              <th className="text-left font-bold px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Belum ada event.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{row.title}</div>
                  <div className="text-xs text-slate-400">{row.category}{row.is_past ? " · sudah lewat" : ""}</div>
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600">{row.date}</td>
                <td className="px-4 py-3 hidden lg:table-cell text-slate-600">{row.location}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold ${STATUS_STYLE[row.status] ?? "bg-slate-100 text-slate-500"}`}>
                    {statusLabel(row.status)}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <Link href={`/events/${row.id}`} target="_blank" title="Lihat" className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"><ExternalLink className="w-4 h-4" /></Link>
                    <Link href={`/admin/events/${row.id}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-foni-navy hover:bg-slate-100"><Pencil className="w-3.5 h-3.5" /> Ubah</Link>
                    <DeleteButton label={row.title} action={deleteEvent.bind(null, row.id)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
