import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil, ExternalLink } from "lucide-react";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import SavedNotice from "@/components/admin/SavedNotice";
import { groupPengurus, type PengurusRow } from "@/lib/validations/pengurus";
import { deletePengurus } from "./actions";

export const metadata: Metadata = { title: "Pengurus" };

export default async function AdminPengurusPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requireRole("superadmin");
  const { saved } = await searchParams;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("pengurus")
    .select("id, level, name, position, sort_order")
    .order("sort_order")
    .order("name")
    .limit(500);
  const groups = groupPengurus((data ?? []) as Pick<PengurusRow, "id" | "level" | "name" | "position" | "sort_order">[]);

  return (
    <>
      <PageHeader
        title="Struktur Pengurus"
        description="Tampil di halaman Profil, dikelompokkan per bidang sesuai urutan."
        actions={
          <>
            <Link href="/profil" target="_blank" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200">
              <ExternalLink className="w-4 h-4" /> Lihat
            </Link>
            <Link href="/admin/pengurus/new" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust">
              <Plus className="w-4 h-4" /> Tambah pengurus
            </Link>
          </>
        }
      />
      <SavedNotice show={Boolean(saved)} error={error?.message} />

      {groups.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">Belum ada data pengurus.</div>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g.level} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <h2 className="px-4 py-3 bg-slate-50 text-xs font-bold uppercase tracking-widest text-slate-500">{g.level}</h2>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-slate-100">
                  {g.members.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 w-16 text-xs text-slate-400 tabular-nums">{m.sort_order}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{m.name}</td>
                      <td className="px-4 py-3 text-slate-600 hidden sm:table-cell">{m.position}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link href={`/admin/pengurus/${m.id}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-foni-navy hover:bg-slate-100"><Pencil className="w-3.5 h-3.5" /> Ubah</Link>
                          <DeleteButton label={m.name} action={deletePengurus.bind(null, m.id)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
