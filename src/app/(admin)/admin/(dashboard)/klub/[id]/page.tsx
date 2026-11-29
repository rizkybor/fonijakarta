import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Plus, Pencil } from "lucide-react";
import { requireRole, regionScope, assertRegion } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import DeleteButton from "@/components/admin/DeleteButton";
import KlubForm from "@/components/admin/KlubForm";
import type { AthleteRow, KlubRow } from "@/lib/validations/klub";
import { deleteAthlete, updateKlub } from "../actions";

export const metadata: Metadata = { title: "Ubah Klub" };

export default async function EditKlubPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const scope = regionScope(session);
  const { id } = await params;
  const { saved } = await searchParams;

  const supabase = await createServerSupabase();
  const [{ data: klubData }, { data: athletesData }] = await Promise.all([
    supabase.from("klub").select("*").eq("id", id).maybeSingle(),
    supabase.from("athletes").select("*").eq("klub_id", id).order("name"),
  ]);
  if (!klubData) notFound();
  const klub = klubData as KlubRow;
  assertRegion(session, klub.region);
  const athletes = (athletesData ?? []) as AthleteRow[];

  return (
    <>
      <PageHeader title="Ubah klub" description={klub.name} />
      <SavedNotice show={Boolean(saved)} />

      <KlubForm action={updateKlub.bind(null, klub.id)} lockedRegion={scope} initial={klub} />

      <section className="mt-10 max-w-4xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-black text-slate-900 tracking-tight">Atlet ({athletes.length})</h2>
          <Link href={`/admin/klub/${klub.id}/atlet/new`} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust">
            <Plus className="w-4 h-4" /> Tambah atlet
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-widest text-slate-500">
              <tr>
                <th className="text-left font-bold px-4 py-3">Nama</th>
                <th className="text-left font-bold px-4 py-3">L/P</th>
                <th className="text-left font-bold px-4 py-3">Kelas</th>
                <th className="text-right font-bold px-4 py-3 hidden sm:table-cell">NRE</th>
                <th className="text-right font-bold px-4 py-3 hidden sm:table-cell">WRE</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {athletes.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Belum ada atlet di klub ini.</td></tr>
              ) : athletes.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-semibold text-slate-900">{a.name}</td>
                  <td className="px-4 py-3 text-slate-600">{a.gender}</td>
                  <td className="px-4 py-3 text-slate-600">{a.class}</td>
                  <td className="px-4 py-3 text-right text-slate-600 hidden sm:table-cell">{a.nre || "-"}</td>
                  <td className="px-4 py-3 text-right text-slate-600 hidden sm:table-cell">{a.wre || "-"}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link href={`/admin/klub/${klub.id}/atlet/${a.id}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-foni-navy hover:bg-slate-100"><Pencil className="w-3.5 h-3.5" /> Ubah</Link>
                      <DeleteButton label={a.name} action={deleteAthlete.bind(null, klub.id, a.id)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
