import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil, ExternalLink, Inbox, IdCard } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import SavedNotice from "@/components/admin/SavedNotice";
import { ButtonLink, EmptyState, IndexTd, Panel, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import { groupPengurus, type PengurusRow } from "@/lib/validations/pengurus";
import { deletePengurus } from "./actions";
import { pengurusFidiEligible } from "@/lib/fidiPengurus";

export const metadata: Metadata = { title: "Pengurus" };

export default async function AdminPengurusPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requirePermission("pengurus.manage");
  const { saved } = await searchParams;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("pengurus")
    .select("*")
    .order("sort_order").order("name")
    .limit(500);
  const rows = (data ?? []) as Row[];
  const groups = groupPengurus(rows);
  const fidiCount = rows.filter((r) => r.member_no && pengurusFidiEligible(r.level)).length;
  let n = 0;

  return (
    <>
      <PageHeader
        title="Struktur pengurus"
        description="Tampil di halaman Profil, dikelompokkan per bidang sesuai urutan."
        actions={
          <>
            <ButtonLink href="/profil" target="_blank" variant="secondary"><ExternalLink className="h-4 w-4" /> Lihat</ButtonLink>
            {fidiCount ? <ButtonLink href="/admin/pengurus/kartu?mode=zip" target="_blank" variant="secondary" title="ZIP berisi PDF FiDi per pengurus"><IdCard className="h-4 w-4" /> FiDi semua ({fidiCount})</ButtonLink> : null}
            {fidiCount ? <ButtonLink href="/admin/pengurus/kartu?mode=pdf" target="_blank" variant="ghost" title="Satu PDF gabungan untuk dicetak">Cetak 1 PDF</ButtonLink> : null}
            <ButtonLink href="/admin/pengurus/new"><Plus className="h-4 w-4" /> Tambah pengurus</ButtonLink>
          </>
        }
      />
      <SavedNotice show={Boolean(saved)} error={error?.message} />

      <Panel>
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th align="right">No</Th>
                <Th>Nama</Th>
                <Th className="hidden sm:table-cell">Jabatan</Th>
                <Th align="right" className="hidden md:table-cell">Urutan</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {groups.length === 0 ? (
                <tr><td colSpan={5}><EmptyState icon={<Inbox />} title="Belum ada data pengurus" description="Struktur kepengurusan akan tampil di halaman Profil." action={<ButtonLink href="/admin/pengurus/new" size="sm">Tambah pengurus</ButtonLink>} /></td></tr>
              ) : groups.map((g) => (
                <GroupRows key={g.level} level={g.level} members={g.members} start={(() => { const s = n; n += g.members.length; return s; })()} />
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}

type Row = Pick<PengurusRow, "id" | "level" | "name" | "position" | "sort_order"> & { member_no?: string | null };

function GroupRows({ level, members, start }: { level: string; members: Row[]; start: number }) {
  const eligible = pengurusFidiEligible(level);
  return (
    <>
      <tr className="border-t border-slate-200 bg-slate-50/60">
        <td colSpan={5} className="px-4 py-1.5 text-[12px] font-medium text-slate-500">{level}</td>
      </tr>
      {members.map((m, i) => (
        <RowLink key={m.id} href={`/admin/pengurus/${m.id}`} className={trClass}>
          <IndexTd n={start + i + 1} />
          <Td><span className="block font-medium text-slate-900">{m.name}</span>{m.member_no && eligible ? <span className="block text-[11.5px] tabular-nums text-slate-400">{m.member_no}</span> : null}</Td>
          <Td className="hidden sm:table-cell">{m.position}</Td>
          <Td align="right" className="hidden md:table-cell tabular-nums text-slate-400">{m.sort_order}</Td>
          <Td align="right">
            <div className="flex items-center justify-end gap-0.5">
              {m.member_no && eligible ? <a href={`/admin/pengurus/${m.id}/kartu`} target="_blank" rel="noopener" className={buttonClass("ghost", "sm")} title="Unduh FiDi pengurus (PDF)"><IdCard className="h-3.5 w-3.5" /> FiDi</a> : null}
              <Link href={`/admin/pengurus/${m.id}`} className={buttonClass("ghost", "sm", "px-2")} title="Ubah" aria-label="Ubah"><Pencil className="h-3.5 w-3.5" /></Link>
              <DeleteButton label={m.name} action={deletePengurus.bind(null, m.id)} />
            </div>
          </Td>
        </RowLink>
      ))}
    </>
  );
}
