import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil } from "lucide-react";
import { requireRole, regionScope } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import SavedNotice from "@/components/admin/SavedNotice";
import { SDM_ROLES, type SdmRow } from "@/lib/validations/sdm";
import { deleteSdm } from "./actions";

export const metadata: Metadata = { title: "SDM Tersertifikasi" };

const ROLE_STYLE: Record<string, string> = {
  mapper: "bg-blue-50 text-blue-700",
  planner: "bg-emerald-50 text-emerald-700",
  adviser: "bg-amber-50 text-amber-700",
};

export default async function AdminSdmPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const scope = regionScope(session);
  const { saved } = await searchParams;

  const supabase = await createServerSupabase();
  let query = supabase
    .from("sdm_tersertifikasi")
    .select("id, name, region, role, phone, club")
    .order("region")
    .order("role")
    .order("name")
    .limit(500);
  if (scope) query = query.eq("region", scope);
  const { data, error } = await query;
  const rows = (data ?? []) as Pick<SdmRow, "id" | "name" | "region" | "role" | "phone" | "club">[];
  const roleLabel = (v: string) => SDM_ROLES.find((r) => r.value === v)?.label ?? v;

  return (
    <>
      <PageHeader
        title="SDM Tersertifikasi"
        description="Mapper, course planner, dan event adviser bersertifikat per wilayah."
        actions={
          <Link href="/admin/sdm/new" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust">
            <Plus className="w-4 h-4" /> Tambah SDM
          </Link>
        }
      />
      <SavedNotice show={Boolean(saved)} error={error?.message} />

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-widest text-slate-500">
            <tr>
              <th className="text-left font-bold px-4 py-3">Nama</th>
              <th className="text-left font-bold px-4 py-3">Peran</th>
              <th className="text-left font-bold px-4 py-3 hidden md:table-cell">Wilayah</th>
              <th className="text-left font-bold px-4 py-3 hidden lg:table-cell">Klub</th>
              <th className="text-left font-bold px-4 py-3 hidden lg:table-cell">Telepon</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Belum ada data.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3 font-semibold text-slate-900">{row.name}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold ${ROLE_STYLE[row.role] ?? "bg-slate-100 text-slate-500"}`}>{roleLabel(row.role)}</span>
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600">{row.region}</td>
                <td className="px-4 py-3 hidden lg:table-cell text-slate-600">{row.club}</td>
                <td className="px-4 py-3 hidden lg:table-cell text-slate-600">{row.phone}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <Link href={`/admin/sdm/${row.id}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-foni-navy hover:bg-slate-100"><Pencil className="w-3.5 h-3.5" /> Ubah</Link>
                    <DeleteButton label={row.name} action={deleteSdm.bind(null, row.id)} />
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
