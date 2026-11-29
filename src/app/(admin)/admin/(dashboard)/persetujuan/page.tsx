import type { Metadata } from "next";
import { Check, X } from "lucide-react";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ActionButton from "@/components/admin/ActionButton";
import RequestCard from "@/components/admin/RequestCard";
import type { ChangeRequestRow } from "@/lib/validations/changeRequest";
import { reviewRequest } from "./actions";

export const metadata: Metadata = { title: "Persetujuan" };

export default async function PersetujuanPage() {
  const session = await requireRole("superadmin", "admin", "cabang");
  const supabase = await createServerSupabase();

  // RLS sudah membatasi cabang ke klub wilayahnya.
  const [{ data: pendingData, error }, { data: historyData }] = await Promise.all([
    supabase.from("change_requests").select("*, klub(name, region)").eq("status", "pending").order("created_at"),
    supabase.from("change_requests").select("*, klub(name, region)").neq("status", "pending").order("reviewed_at", { ascending: false }).limit(20),
  ]);
  const pending = (pendingData ?? []) as ChangeRequestRow[];
  const history = (historyData ?? []) as ChangeRequestRow[];

  return (
    <>
      <PageHeader
        title="Persetujuan"
        description={session.role === "cabang" ? `Pengajuan dari klub di ${session.region}.` : "Pengajuan dari seluruh akun klub."}
      />
      {error ? <p className="mb-4 text-sm text-red-600">Gagal memuat: {error.message}</p> : null}

      <section className="mb-10">
        <h2 className="text-lg font-black text-slate-900 tracking-tight mb-3">Menunggu ({pending.length})</h2>
        {pending.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Tidak ada pengajuan menunggu.</div>
        ) : (
          <div className="space-y-3">
            {pending.map((cr) => (
              <RequestCard
                key={cr.id}
                cr={cr}
                actions={
                  <>
                    <ActionButton action={(note) => reviewRequest(cr.id, false, note)} prompt="Alasan penolakan (opsional):" className="text-red-600 hover:bg-red-50">
                      <X className="w-3.5 h-3.5" /> Tolak
                    </ActionButton>
                    <ActionButton action={() => reviewRequest(cr.id, true)} confirm="Setujui dan terapkan perubahan ini?" className="bg-foni-navy text-white hover:bg-foni-stardust">
                      <Check className="w-3.5 h-3.5" /> Setujui
                    </ActionButton>
                  </>
                }
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-black text-slate-900 tracking-tight mb-3">Riwayat terakhir</h2>
        {history.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Belum ada riwayat.</div>
        ) : (
          <div className="space-y-3">{history.map((cr) => <RequestCard key={cr.id} cr={cr} />)}</div>
        )}
      </section>
    </>
  );
}
