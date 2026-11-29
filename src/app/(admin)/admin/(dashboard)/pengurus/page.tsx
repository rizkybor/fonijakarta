import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil, ExternalLink, Inbox } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import SavedNotice from "@/components/admin/SavedNotice";
import { ButtonLink, EmptyState, IndexTd, Panel, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import { groupPengurus, type PengurusRow } from "@/lib/validations/pengurus";
import { deletePengurus } from "./actions";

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
    .select("id, level, name, position, sort_order")
    .order("sort_order").order("name")
    .limit(500);
  const groups = groupPengurus((data ?? []) as Pick<PengurusRow, "id" | "level" | "name" | "position" | "sort_order">[]);
  let n = 0;

  return (
    <>
      <PageHeader
        title="Struktur pengurus"
        description="Tampil di halaman Profil, dikelompokkan per bidang sesuai urutan."
        actions={
          <>
            <ButtonLink href="/profil" target="_blank" variant="secondary"><ExternalLink className="h-4 w-4" /> Lihat</ButtonLink>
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

function GroupRows({ level, members, start }: { level: string; members: Pick<PengurusRow, "id" | "name" | "position" | "sort_order">[]; start: number }) {
  return (
    <>
      <tr className="border-t border-slate-200 bg-slate-50/60">
        <td colSpan={5} className="px-4 py-1.5 text-[12px] font-medium text-slate-500">{level}</td>
      </tr>
      {members.map((m, i) => (
        <RowLink key={m.id} href={`/admin/pengurus/${m.id}`} className={trClass}>
          <IndexTd n={start + i + 1} />
          <Td className="font-medium text-slate-900">{m.name}</Td>
          <Td className="hidden sm:table-cell">{m.position}</Td>
          <Td align="right" className="hidden md:table-cell tabular-nums text-slate-400">{m.sort_order}</Td>
          <Td align="right">
            <div className="flex items-center justify-end gap-0.5">
              <Link href={`/admin/pengurus/${m.id}`} className={buttonClass("ghost", "sm")}><Pencil className="h-3.5 w-3.5" /> Ubah</Link>
              <DeleteButton label={m.name} action={deletePengurus.bind(null, m.id)} />
            </div>
          </Td>
        </RowLink>
      ))}
    </>
  );
}
