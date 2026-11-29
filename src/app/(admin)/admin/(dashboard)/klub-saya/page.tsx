import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil, ExternalLink, Trash2, X } from "lucide-react";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ActionButton from "@/components/admin/ActionButton";
import RequestCard from "@/components/admin/RequestCard";
import type { AthleteRow, KlubRow } from "@/lib/validations/klub";
import type { ChangeRequestRow } from "@/lib/validations/changeRequest";
import { cancelRequest, submitAthleteDelete } from "./actions";

export const metadata: Metadata = { title: "Klub Saya" };

export default async function KlubSayaPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string }>;
}) {
  const session = await requireRole("klub");
  const { submitted } = await searchParams;
  const klubId = session.klubId!;

  const supabase = await createServerSupabase();
  const [{ data: klubData }, { data: athletesData }, { data: requestsData }] = await Promise.all([
    supabase.from("klub").select("*").eq("id", klubId).maybeSingle(),
    supabase.from("athletes").select("*").eq("klub_id", klubId).order("name"),
    supabase.from("change_requests").select("*").eq("klub_id", klubId).order("created_at", { ascending: false }).limit(30),
  ]);
  const klub = klubData as KlubRow | null;
  const athletes = (athletesData ?? []) as AthleteRow[];
  const requests = (requestsData ?? []) as ChangeRequestRow[];
  const pending = requests.filter((r) => r.status === "pending");
  const pendingTargets = new Set(pending.map((r) => r.target_id).filter(Boolean));

  if (!klub) {
    return <PageHeader title="Klub Saya" description="Akun ini belum terhubung ke klub. Hubungi pengurus cabang." />;
  }

  return (
    <>
      <PageHeader
        title={klub.name}
        description={`${klub.region} · ${klub.registered ? "Terdaftar resmi" : "Belum terdaftar"}. Setiap perubahan ditinjau pengurus cabang sebelum tampil.`}
        actions={
          <>
            <Link href={`/keanggotaan/${klub.id}`} target="_blank" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200"><ExternalLink className="w-4 h-4" /> Lihat</Link>
            <Link href="/admin/klub-saya/ubah" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200"><Pencil className="w-4 h-4" /> Ubah nama klub</Link>
            <Link href="/admin/klub-saya/atlet/new" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust"><Plus className="w-4 h-4" /> Ajukan atlet baru</Link>
          </>
        }
      />

      {submitted ? (
        <p className="mb-4 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3">
          Pengajuan terkirim dan menunggu persetujuan pengurus cabang.
        </p>
      ) : null}

      <section className="mb-10">
        <h2 className="text-lg font-black text-slate-900 tracking-tight mb-3">Atlet ({athletes.length})</h2>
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
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Belum ada atlet.</td></tr>
              ) : athletes.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {a.name}
                    {pendingTargets.has(a.id) ? <span className="ml-2 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">ada pengajuan</span> : null}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{a.gender}</td>
                  <td className="px-4 py-3 text-slate-600">{a.class}</td>
                  <td className="px-4 py-3 text-right text-slate-600 hidden sm:table-cell">{a.nre || "-"}</td>
                  <td className="px-4 py-3 text-right text-slate-600 hidden sm:table-cell">{a.wre || "-"}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link href={`/admin/klub-saya/atlet/${a.id}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-foni-navy hover:bg-slate-100"><Pencil className="w-3.5 h-3.5" /> Ajukan ubah</Link>
                      <ActionButton action={submitAthleteDelete.bind(null, a.id)} confirm={`Ajukan penghapusan "${a.name}"?`} className="text-red-600 hover:bg-red-50">
                        <Trash2 className="w-3.5 h-3.5" /> Ajukan hapus
                      </ActionButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-black text-slate-900 tracking-tight mb-3">Riwayat pengajuan</h2>
        {requests.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Belum ada pengajuan.</div>
        ) : (
          <div className="space-y-3">
            {requests.map((cr) => (
              <RequestCard
                key={cr.id}
                cr={cr}
                actions={cr.status === "pending" ? (
                  <ActionButton action={cancelRequest.bind(null, cr.id)} confirm="Batalkan pengajuan ini?" className="text-slate-600 hover:bg-slate-100">
                    <X className="w-3.5 h-3.5" /> Batalkan
                  </ActionButton>
                ) : null}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
