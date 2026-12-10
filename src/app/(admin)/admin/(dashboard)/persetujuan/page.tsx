import type { Metadata } from "next";
import { Check, X, CheckCircle2, Inbox } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ActionButton from "@/components/admin/ActionButton";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import RequestCard from "@/components/admin/RequestCard";
import PendingRequestList from "@/components/admin/PendingRequestList";
import { EmptyState, Notice, Panel } from "@/components/admin/ui";
import { CR_TYPES, type ChangeRequestRow, type CrType } from "@/lib/validations/changeRequest";
import { fetchCurrentData } from "@/lib/changeRequestView";
import { REGIONS } from "@/lib/regions";
import { reviewRequest, reviewRequestsBulk } from "./actions";
import { fetchStatusHistory } from "@/lib/audit";

export const metadata: Metadata = { title: "Persetujuan" };

type Filters = { type?: string; klub?: string; wilayah?: string };

export default async function PersetujuanPage({ searchParams }: { searchParams: Promise<Filters> }) {
  const session = await requirePermission("persetujuan.review");
  const f = await searchParams;
  const supabase = await createServerSupabase();
  const type = f.type && f.type in CR_TYPES ? (f.type as CrType) : null;
  const region = session.role !== "cabang" && f.wilayah && (REGIONS as readonly string[]).includes(f.wilayah) ? f.wilayah : null;

  const base = (pending: boolean) => {
    let q = supabase.from("change_requests").select(region ? "*, klub!inner(name, region)" : "*, klub(name, region)");
    q = pending ? q.eq("status", "pending") : q.neq("status", "pending");
    if (type) q = q.eq("type", type);
    if (f.klub) q = q.eq("klub_id", f.klub);
    if (region) q = q.eq("klub.region", region);
    return q;
  };
  const [{ data: pendingData, error }, { data: historyData }, { data: allPending }] = await Promise.all([
    base(true).order("created_at"),
    base(false).order("reviewed_at", { ascending: false }).limit(20),
    supabase.from("change_requests").select("type, klub_id, klub(name, region)").eq("status", "pending"),
  ]);
  const pending = (pendingData ?? []) as unknown as ChangeRequestRow[];
  const history = (historyData ?? []) as unknown as ChangeRequestRow[];
  const [events, current] = await Promise.all([
    fetchStatusHistory("change_requests", [...pending, ...history].map((c) => c.id)),
    fetchCurrentData(supabase, pending),
  ]);
  const eventsOf = (id: string) => events.filter((e) => e.entity_id === id);

  // Opsi filter + jumlah dari semua pengajuan menunggu.
  const all = (allPending ?? []) as unknown as { type: CrType; klub_id: string; klub: { name: string; region: string } | null }[];
  const count = <K extends string>(keys: K[]) => keys.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<K, number>());
  const byType = count(all.map((r) => r.type));
  const klubs = new Map(all.map((r) => [r.klub_id, r.klub?.name ?? "—"]));
  const byKlub = count(all.map((r) => r.klub_id));
  const byRegion = count(all.map((r) => r.klub?.region ?? ""));
  const fields: FilterField[] = [
    { name: "type", label: "Jenis", type: "select", options: (Object.keys(CR_TYPES) as CrType[]).map((t) => ({ value: t, label: `${CR_TYPES[t]} (${byType.get(t) ?? 0})` })) },
    ...(session.role !== "cabang" ? [{ name: "wilayah", label: "Wilayah", type: "select" as const, options: REGIONS.map((r) => ({ value: r, label: `${r} (${byRegion.get(r) ?? 0})` })) }] : []),
    { name: "klub", label: "Klub", type: "select", options: [...klubs].sort((a, b) => a[1].localeCompare(b[1])).map(([id, name]) => ({ value: id, label: `${name} (${byKlub.get(id) ?? 0})` })) },
  ];
  const filtered = Boolean(type || f.klub || region);

  return (
    <>
      <PageHeader title="Persetujuan" description={session.role === "cabang" ? `Pengajuan dari klub di ${session.region}: tambah, ubah, dan hapus atlet, serta ubah profil klub.` : "Pengajuan dari seluruh akun klub: tambah, ubah, dan hapus atlet, serta ubah profil klub. Bisa ditinjau Pengcab wilayah klub atau Pengprov."} />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error.message}</Notice></div> : null}

      {all.length ? <Panel className="mb-4"><FilterBar fields={fields} /></Panel> : null}

      <h2 className="mb-3 text-[15px] font-semibold text-slate-900">Menunggu ({pending.length}{filtered ? ` dari ${all.length}` : ""})</h2>
      {pending.length === 0 ? (
        <Panel className="mb-8"><EmptyState icon={<CheckCircle2 />} title={filtered ? "Tidak ada pengajuan yang cocok" : "Tidak ada pengajuan menunggu"} description={filtered ? "Ubah atau reset filter." : "Semua pengajuan sudah ditinjau."} /></Panel>
      ) : (
        <PendingRequestList
          review={reviewRequestsBulk}
          items={pending.map((cr, i) => ({
            id: cr.id,
            label: `${CR_TYPES[cr.type]} ${current.get(cr.id)?.name ?? (cr.payload?.name as string) ?? ""}`,
            card: (
              <RequestCard
                cr={cr}
                index={i + 1}
                history={eventsOf(cr.id)}
                current={current.get(cr.id)}
                actions={
                  <>
                    <ActionButton action={reviewRequest.bind(null, cr.id, false)} title="Tolak pengajuan?" confirm="Alasan dikirim ke akun klub sebagai notifikasi." prompt="Alasan penolakan (opsional)" confirmLabel="Tolak" variant="danger"><X className="h-3.5 w-3.5" /> Tolak</ActionButton>
                    <ActionButton action={reviewRequest.bind(null, cr.id, true)} title={cr.type === "athlete_delete" ? "Setujui penghapusan atlet?" : "Setujui perubahan?"} confirm={cr.type === "athlete_delete" ? "Atlet dihapus permanen dari klub." : "Perubahan langsung diterapkan ke data atlet atau klub."} confirmLabel="Ya, setujui" variant="primary"><Check className="h-3.5 w-3.5" /> Setujui</ActionButton>
                  </>
                }
              />
            ),
          }))}
        />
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
