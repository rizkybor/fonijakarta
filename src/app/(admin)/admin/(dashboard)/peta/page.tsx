import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Plus, Pencil } from "lucide-react";
import { requireRole, regionScope } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import SavedNotice from "@/components/admin/SavedNotice";
import type { PetaRow } from "@/lib/validations/peta";
import { deletePeta } from "./actions";

export const metadata: Metadata = { title: "Galeri Peta" };

export default async function AdminPetaPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const scope = regionScope(session);
  const { saved } = await searchParams;

  const supabase = await createServerSupabase();
  let query = supabase
    .from("galeripeta")
    .select("id, name, region, scale, year, status, image")
    .order("region")
    .order("name")
    .limit(300);
  if (scope) query = query.eq("region", scope);
  const { data, error } = await query;
  const rows = (data ?? []) as Pick<PetaRow, "id" | "name" | "region" | "scale" | "year" | "status" | "image">[];

  return (
    <>
      <PageHeader
        title="Galeri Peta"
        description="Koleksi peta orienteering yang tampil di halaman Maps."
        actions={
          <Link href="/admin/peta/new" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust">
            <Plus className="w-4 h-4" /> Tambah peta
          </Link>
        }
      />
      <SavedNotice show={Boolean(saved)} error={error?.message} />

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-widest text-slate-500">
            <tr>
              <th className="text-left font-bold px-4 py-3">Peta</th>
              <th className="text-left font-bold px-4 py-3 hidden md:table-cell">Wilayah</th>
              <th className="text-left font-bold px-4 py-3 hidden md:table-cell">Skala</th>
              <th className="text-left font-bold px-4 py-3 hidden lg:table-cell">Tahun</th>
              <th className="text-left font-bold px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Belum ada peta.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="relative w-14 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                      {row.image ? <Image src={row.image} alt="" fill unoptimized className="object-cover" /> : null}
                    </div>
                    <span className="font-semibold text-slate-900">{row.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600">{row.region}</td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600">{row.scale}</td>
                <td className="px-4 py-3 hidden lg:table-cell text-slate-600">{row.year}</td>
                <td className="px-4 py-3">
                  {row.status === "Active" ? (
                    <span className="inline-flex px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">Aktif</span>
                  ) : (
                    <span className="inline-flex px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold">Perlu pembaruan</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <Link href={`/admin/peta/${row.id}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-foni-navy hover:bg-slate-100"><Pencil className="w-3.5 h-3.5" /> Ubah</Link>
                    <DeleteButton label={row.name} action={deletePeta.bind(null, row.id)} />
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
