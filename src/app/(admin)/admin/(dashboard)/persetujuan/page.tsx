import type { Metadata } from "next";
import { Check, X, CheckCircle2, Inbox } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ActionButton from "@/components/admin/ActionButton";
import RequestCard from "@/components/admin/RequestCard";
import { EmptyState, Notice, Panel } from "@/components/admin/ui";
import type { ChangeRequestRow } from "@/lib/validations/changeRequest";
import { reviewRequest } from "./actions";
import { fetchStatusHistory } from "@/lib/audit";

export const metadata: Metadata = { title: "Persetujuan" };

export default async function PersetujuanPage() {
  const session = await requirePermission("persetujuan.review");
  const supabase = await createServerSupabase();

  const [{ data: pendingData, error }, { data: historyData }] = await Promise.all([
    supabase.from("change_requests").select("*, klub(name, region)").eq("status", "pending").order("created_at"),
    supabase.from("change_requests").select("*, klub(name, region)").neq("status", "pending").order("reviewed_at", { ascending: false }).limit(20),
  ]);
  const pending = (pendingData ?? []) as ChangeRequestRow[];
  const history = (historyData ?? []) as ChangeRequestRow[];
  const events = await fetchStatusHistory("change_requests", [...pending, ...history].map((c) => c.id));
  const eventsOf = (id: string) => events.filter((e) => e.entity_id === id);

  return (
    <>
      <PageHeader title="Persetujuan" description={session.role === "cabang" ? `Pengajuan dari klub di ${session.region}.` : "Pengajuan dari seluruh akun klub."} />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error.message}</Notice></div> : null}

      <h2 className="mb-3 text-[15px] font-semibold text-slate-900">Menunggu ({pending.length})</h2>
      {pending.length === 0 ? (
        <Panel className="mb-8"><EmptyState icon={<CheckCircle2 />} title="Tidak ada pengajuan menunggu" description="Semua pengajuan sudah ditinjau." /></Panel>
      ) : (
        <div className="mb-8 space-y-3">
          {pending.map((cr, i) => (
            <RequestCard
              key={cr.id}
              cr={cr}
              index={i + 1}
              history={eventsOf(cr.id)}
              actions={
                <>
                  <ActionButton action={(note) => reviewRequest(cr.id, false, note)} title="Tolak pengajuan?" confirm="Alasan dikirim ke akun klub sebagai notifikasi." prompt="Alasan penolakan (opsional)" confirmLabel="Tolak" variant="danger"><X className="h-3.5 w-3.5" /> Tolak</ActionButton>
                  <ActionButton action={() => reviewRequest(cr.id, true)} title="Setujui perubahan?" confirm="Perubahan langsung diterapkan ke data atlet atau klub." confirmLabel="Ya, setujui" variant="primary"><Check className="h-3.5 w-3.5" /> Setujui</ActionButton>
                </>
              }
            />
          ))}
        </div>
      )}

      <h2 className="mb-3 text-[15px] font-semibold text-slate-900">Riwayat terakhir</h2>
      {history.length === 0 ? (
        <Panel><EmptyState icon={<Inbox />} title="Belum ada riwayat" description="Pengajuan yang sudah disetujui atau ditolak tampil di sini." /></Panel>
      ) : (
        <div className="space-y-3">{history.map((cr, i) => <RequestCard key={cr.id} cr={cr} index={i + 1} history={eventsOf(cr.id)} />)}</div>
      )}
    </>
  );
}
