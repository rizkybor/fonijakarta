import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil, Power, Inbox } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import DeleteButton from "@/components/admin/DeleteButton";
import ActionButton from "@/components/admin/ActionButton";
import RowLink from "@/components/admin/RowLink";
import { Badge, ButtonLink, EmptyState, IndexTd, Panel, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import type { PointSystem } from "@/lib/points";
import { deletePointSystem, togglePointSystem } from "./actions";

export const metadata: Metadata = { title: "Sistem Poin" };

type Row = PointSystem & { athlete_points: { count: number }[] };

export default async function SistemPoinPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requirePermission("sistem_poin.manage");
  const { saved } = await searchParams;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("point_systems")
    .select("id, code, name, description, is_active, sort_order, athlete_points(count)")
    .order("sort_order").order("name");
  const rows = (data ?? []) as Row[];

  return (
    <>
      <PageHeader
        title="Sistem poin"
        description="Kolom poin atlet (NRE, WRE, atau sistem lain). Nonaktifkan untuk menyembunyikan dari situs dan form tanpa menghapus datanya."
        actions={<ButtonLink href="/admin/sistem-poin/new"><Plus className="h-4 w-4" /> Tambah sistem</ButtonLink>}
      />
      <SavedNotice show={Boolean(saved)} error={error?.message} />

      <Panel>
        <TableWrap>
          <Table className="min-w-[560px]">
            <thead>
              <tr>
                <Th align="right">No</Th>
                <Th>Sistem</Th>
                <Th className="hidden md:table-cell">Kode</Th>
                <Th align="right">Atlet berpoin</Th>
                <Th>Status</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6}><EmptyState icon={<Inbox />} title="Belum ada sistem poin" action={<ButtonLink href="/admin/sistem-poin/new" size="sm">Tambah sistem</ButtonLink>} /></td></tr>
              ) : rows.map((r, i) => (
                <RowLink key={r.id} href={`/admin/sistem-poin/${r.id}`} className={trClass}>
                  <IndexTd n={i + 1} />
                  <Td>
                    <div className="font-medium text-slate-900">{r.name}</div>
                    {r.description ? <div className="text-[11.5px] leading-4 text-slate-400">{r.description}</div> : null}
                  </Td>
                  <Td className="hidden md:table-cell font-mono text-[12.5px]">{r.code}</Td>
                  <Td align="right" className="tabular-nums">{r.athlete_points?.[0]?.count ?? 0}</Td>
                  <Td>{r.is_active ? <Badge tone="success">Aktif</Badge> : <Badge>Nonaktif</Badge>}</Td>
                  <Td align="right">
                    <div className="flex items-center justify-end gap-0.5">
                      <ActionButton action={togglePointSystem.bind(null, r.id, !r.is_active)} title={r.is_active ? `Nonaktifkan ${r.name}?` : `Aktifkan ${r.name}?`} confirm={r.is_active ? "Kolomnya disembunyikan dari situs dan form. Data poin tetap tersimpan." : "Kolom akan tampil kembali di situs dan form atlet."} confirmLabel={r.is_active ? "Nonaktifkan" : "Aktifkan"}>
                        <Power className="h-3.5 w-3.5" /> {r.is_active ? "Nonaktifkan" : "Aktifkan"}
                      </ActionButton>
                      <Link href={`/admin/sistem-poin/${r.id}`} className={buttonClass("ghost", "sm", "px-2")} title="Ubah" aria-label="Ubah"><Pencil className="h-3.5 w-3.5" /></Link>
                      <DeleteButton label={`${r.name} beserta semua nilai poinnya`} action={deletePointSystem.bind(null, r.id)} />
                    </div>
                  </Td>
                </RowLink>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
