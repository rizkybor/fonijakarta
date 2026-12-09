import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Plus, Pencil, Images, Trophy } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import SavedNotice from "@/components/admin/SavedNotice";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import { Badge, ButtonLink, EmptyState, IndexTd, Panel, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import { GALERI_KINDS, coverOf, kindLabel, photosOf, type GaleriAlbum } from "@/lib/galeri";
import { likePattern } from "@/lib/paging";
import { fmtDate } from "@/lib/datetime";
import { deleteGaleri } from "./actions";

export const metadata: Metadata = { title: "Galeri Kegiatan" };

export default async function AdminGaleriPage({ searchParams }: { searchParams: Promise<{ saved?: string; q?: string; kind?: string; prestasi?: string }> }) {
  await requirePermission("galeri.manage");
  const { saved, q, kind, prestasi } = await searchParams;
  const supabase = await createServerSupabase();
  let query = supabase.from("galeri_kegiatan").select("*").order("event_date", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false }).limit(300);
  if (q) query = query.ilike("title", likePattern(q));
  if (kind) query = query.eq("kind", kind);
  if (prestasi === "ya") query = query.eq("is_prestasi", true);
  if (prestasi === "tidak") query = query.eq("is_prestasi", false);
  const { data, error } = await query;
  const rows = (data ?? []) as GaleriAlbum[];
  const fields: FilterField[] = [
    { name: "q", label: "Cari judul", type: "search", placeholder: "Cari judul kegiatan…" },
    { name: "kind", label: "Jenis", type: "select", options: GALERI_KINDS.map((k) => ({ value: k.value, label: k.label })) },
    { name: "prestasi", label: "Prestasi", type: "select", options: [{ value: "ya", label: "Prestasi" }, { value: "tidak", label: "Bukan prestasi" }] },
  ];

  return (
    <>
      <PageHeader
        title="Galeri kegiatan"
        description="Album foto per kegiatan di halaman Galeri situs: kejuaraan, latihan, workshop, mini event, dan lainnya."
        actions={<ButtonLink href="/admin/galeri/new"><Plus className="h-4 w-4" /> Tambah kegiatan</ButtonLink>}
      />
      <SavedNotice show={Boolean(saved)} error={error?.message} />
      <Panel>
        <FilterBar fields={fields} />
        <TableWrap>
          <Table className="min-w-[680px]">
            <thead><tr><Th align="right">No</Th><Th>Kegiatan</Th><Th>Jenis</Th><Th className="hidden md:table-cell">Tanggal</Th><Th>Foto</Th><Th>Status</Th><Th /></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7}><EmptyState icon={<Images />} title={q || kind || prestasi ? "Tidak ada yang cocok" : "Belum ada kegiatan"} description="Buat album untuk setiap kegiatan, lalu unggah fotonya." action={<ButtonLink href="/admin/galeri/new" size="sm">Tambah kegiatan</ButtonLink>} /></td></tr>
              ) : rows.map((r, i) => {
                const cover = coverOf(r);
                return (
                  <RowLink key={r.id} href={`/admin/galeri/${r.id}`} className={trClass}>
                    <IndexTd n={i + 1} />
                    <Td>
                      <div className="flex items-center gap-3">
                        <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded bg-slate-100">{cover ? <Image src={cover} alt="" fill unoptimized sizes="56px" className="object-cover" /> : null}</div>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-slate-900">{r.title}</div>
                          {r.is_prestasi ? <div className="flex items-center gap-1 text-[12px] text-amber-700"><Trophy className="h-3 w-3" /> {r.achievement}</div> : r.location ? <div className="truncate text-[12px] text-slate-400">{r.location}</div> : null}
                        </div>
                      </div>
                    </Td>
                    <Td><Badge tone="info">{kindLabel(r.kind)}</Badge></Td>
                    <Td className="hidden whitespace-nowrap md:table-cell">{r.event_date ? fmtDate(r.event_date) : "–"}</Td>
                    <Td className="tabular-nums">{photosOf(r.photos).length}</Td>
                    <Td>{r.is_published ? <Badge tone="success">Tampil</Badge> : <Badge>Draf</Badge>}</Td>
                    <Td align="right">
                      <div className="flex items-center justify-end gap-0.5">
                        <Link href={`/admin/galeri/${r.id}`} className={buttonClass("ghost", "sm", "px-2")} title="Ubah" aria-label="Ubah"><Pencil className="h-3.5 w-3.5" /></Link>
                        <DeleteButton label={r.title} action={deleteGaleri.bind(null, r.id)} />
                      </div>
                    </Td>
                  </RowLink>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
