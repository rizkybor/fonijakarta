import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil, ExternalLink } from "lucide-react";
import { requireRole, regionScope } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import SavedNotice from "@/components/admin/SavedNotice";
import { deleteKlub } from "./actions";

export const metadata: Metadata = { title: "Klub & Atlet" };

type Row = { id: string; name: string; region: string; registered: boolean; athletes: { count: number }[] };

export default async function AdminKlubPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const scope = regionScope(session);
  const { saved } = await searchParams;

  const supabase = await createServerSupabase();
  let query = supabase
    .from("klub")
    .select("id, name, region, registered, athletes(count)")
    .order("region")
    .order("name")
    .limit(300);
  if (scope) query = query.eq("region", scope);
  const { data, error } = await query;
  const rows = (data ?? []) as Row[];

  return (
    <>
      <PageHeader
        title="Klub & Atlet"
        description="Klub anggota dan daftar atletnya. Klik Ubah untuk mengelola atlet."
        actions={
          <Link href="/admin/klub/new" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust">
            <Plus className="w-4 h-4" /> Tambah klub
          </Link>
        }
      />
      <SavedNotice show={Boolean(saved)} error={error?.message} />

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-widest text-slate-500">
            <tr>
              <th className="text-left font-bold px-4 py-3">Klub</th>
              <th className="text-left font-bold px-4 py-3 hidden md:table-cell">Wilayah</th>
              <th className="text-left font-bold px-4 py-3">Atlet</th>
              <th className="text-left font-bold px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Belum ada klub.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3 font-semibold text-slate-900">{row.name}</td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600">{row.region}</td>
                <td className="px-4 py-3 text-slate-600">{row.athletes?.[0]?.count ?? 0}</td>
                <td className="px-4 py-3">
                  {row.registered ? (
                    <span className="inline-flex px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">Terdaftar</span>
                  ) : (
                    <span className="inline-flex px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-bold">Belum</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <Link href={`/keanggotaan/${row.id}`} target="_blank" title="Lihat" className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"><ExternalLink className="w-4 h-4" /></Link>
                    <Link href={`/admin/klub/${row.id}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-foni-navy hover:bg-slate-100"><Pencil className="w-3.5 h-3.5" /> Ubah</Link>
                    <DeleteButton label={`${row.name} beserta semua atletnya`} action={deleteKlub.bind(null, row.id)} />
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
