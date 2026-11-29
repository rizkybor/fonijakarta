import type { Metadata } from "next";
import { HardDrive } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import { Badge, EmptyState, IndexTd, Notice, Panel, PanelBody, PanelHeader, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";

export const metadata: Metadata = { title: "Penyimpanan" };

type Usage = { user_id: string | null; email: string | null; role: Role | null; region: string | null; klub_name: string | null; bucket: string; files: number; bytes: number };
type Largest = { bucket: string; name: string; owner_email: string | null; bytes: number; created_at: string };
const fmtB = (b: number) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(2)} GB` : b >= 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);
const LIMITS = { media: { label: "media (gambar publik)", perFile: "5 MB" }, dokumen: { label: "dokumen (lampiran privat)", perFile: "1,5 MB" } } as Record<string, { label: string; perFile: string }>;

export default async function PenyimpananPage() {
  await requirePermission("penyimpanan.view");
  const supabase = await createServerSupabase();
  const [{ data: usageData, error }, { data: largestData }] = await Promise.all([supabase.rpc("storage_usage"), supabase.rpc("storage_largest", { p_limit: 25 })]);
  const usage = (usageData ?? []) as Usage[];
  const largest = (largestData ?? []) as Largest[];
  const byUser = new Map<string, { email: string; role: Role | null; scope: string; files: number; bytes: number; buckets: Record<string, number> }>();
  const byBucket: Record<string, { files: number; bytes: number }> = {};
  for (const u of usage) {
    const key = u.user_id ?? "tanpa-pemilik";
    const cur = byUser.get(key) ?? { email: u.email ?? "(tanpa pemilik / unggahan lama)", role: u.role, scope: u.region ?? u.klub_name ?? "", files: 0, bytes: 0, buckets: {} };
    cur.files += Number(u.files); cur.bytes += Number(u.bytes); cur.buckets[u.bucket] = (cur.buckets[u.bucket] ?? 0) + Number(u.bytes);
    byUser.set(key, cur);
    byBucket[u.bucket] = { files: (byBucket[u.bucket]?.files ?? 0) + Number(u.files), bytes: (byBucket[u.bucket]?.bytes ?? 0) + Number(u.bytes) };
  }
  const users = [...byUser.values()].sort((a, b) => b.bytes - a.bytes);
  const total = users.reduce((a, u) => a + u.bytes, 0);
  const FREE_LIMIT = 1024 ** 3; // kuota paket gratis Supabase: 1 GB

  return (
    <>
      <PageHeader title="Penyimpanan" description="Pemakaian Storage Supabase per akun dan per bucket. Batas ukuran per file ditegakkan di bucket dan di aplikasi." />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error.message}. Pastikan migrasi 17 sudah dijalankan.</Notice></div> : null}

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-[12.5px] text-slate-500">Total terpakai</div>
          <div className="font-display text-[24px] text-foni-navy">{fmtB(total)}</div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-foni-orange" style={{ width: `${Math.min(100, (total / FREE_LIMIT) * 100).toFixed(1)}%` }} /></div>
          <div className="mt-1 text-[11.5px] text-slate-400">{((total / FREE_LIMIT) * 100).toFixed(1)}% dari 1 GB (paket gratis Supabase)</div>
        </div>
        {Object.entries(LIMITS).map(([b, l]) => (
          <div key={b} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-[12.5px] text-slate-500">Bucket {l.label}</div>
            <div className="font-display text-[24px] text-foni-navy">{fmtB(byBucket[b]?.bytes ?? 0)}</div>
            <div className="mt-1 text-[11.5px] text-slate-400">{byBucket[b]?.files ?? 0} file · maks {l.perFile} per file</div>
          </div>
        ))}
      </div>

      <Panel className="mb-5">
        <PanelHeader title="Per akun" description="Pemilik objek adalah akun yang mengunggah." />
        <TableWrap>
          <Table className="min-w-[640px]">
            <thead><tr><Th align="right">No</Th><Th>Akun</Th><Th>Peran</Th><Th align="right">File</Th><Th align="right">Media</Th><Th align="right">Dokumen</Th><Th align="right">Total</Th></tr></thead>
            <tbody>
              {users.length === 0 ? <tr><td colSpan={7}><EmptyState icon={<HardDrive />} title="Belum ada file tersimpan" /></td></tr> : users.map((u, i) => (
                <tr key={u.email + i} className={trClass}>
                  <IndexTd n={i + 1} />
                  <Td><span className="block font-medium text-slate-900">{u.email}</span>{u.scope ? <span className="block text-[11.5px] text-slate-400">{u.scope}</span> : null}</Td>
                  <Td>{u.role ? <Badge tone="info">{ROLE_LABELS[u.role].split(" (")[0]}</Badge> : <Badge>–</Badge>}</Td>
                  <Td align="right" className="tabular-nums">{u.files}</Td>
                  <Td align="right" className="tabular-nums">{fmtB(u.buckets.media ?? 0)}</Td>
                  <Td align="right" className="tabular-nums">{fmtB(u.buckets.dokumen ?? 0)}</Td>
                  <Td align="right" className="font-semibold tabular-nums text-slate-900">{fmtB(u.bytes)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>

      <Panel>
        <PanelHeader title="File terbesar" description="Untuk pembersihan bila kuota menipis." />
        {largest.length === 0 ? <PanelBody><p className="text-[13px] text-slate-400">Belum ada.</p></PanelBody> : (
          <TableWrap><Table className="min-w-[640px]"><thead><tr><Th align="right">No</Th><Th>Path</Th><Th>Pemilik</Th><Th align="right">Ukuran</Th></tr></thead>
            <tbody>{largest.map((f, i) => <tr key={f.bucket + f.name} className={trClass}><IndexTd n={i + 1} /><Td className="font-mono text-[12px]">{f.bucket}/{f.name}</Td><Td className="text-[12.5px]">{f.owner_email ?? "–"}</Td><Td align="right" className="tabular-nums">{fmtB(Number(f.bytes))}</Td></tr>)}</tbody></Table></TableWrap>
        )}
      </Panel>
    </>
  );
}
