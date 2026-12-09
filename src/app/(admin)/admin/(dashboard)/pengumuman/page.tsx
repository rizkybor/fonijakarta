import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil, Power, Megaphone } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import DeleteButton from "@/components/admin/DeleteButton";
import ActionButton from "@/components/admin/ActionButton";
import RowLink from "@/components/admin/RowLink";
import { Badge, ButtonLink, EmptyState, IndexTd, Panel, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { ANNOUNCEMENT_KINDS, type AnnouncementRow } from "@/lib/validations/pengumuman";
import { deleteAnnouncement, toggleAnnouncement } from "./actions";
import { fmtDateTime } from "@/lib/datetime";

export const metadata: Metadata = { title: "Pengumuman" };

function nowMs() { return new Date().getTime(); }

export default async function PengumumanPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requirePermission("pengumuman.manage");
  const { saved } = await searchParams;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("announcements").select("*").order("is_active", { ascending: false }).order("sort_order").order("created_at", { ascending: false });
  const rows = (data ?? []) as AnnouncementRow[];
  const now = nowMs();
  const live = (a: AnnouncementRow) => a.is_active && (!a.starts_at || new Date(a.starts_at).getTime() <= now) && (!a.ends_at || new Date(a.ends_at).getTime() >= now);
  const fmt = (iso: string | null) => (iso ? fmtDateTime(iso, { year: false }) : null);

  return (
    <>
      <PageHeader title="Pengumuman" description="Banner yang tampil di dashboard pengguna sesuai penerima yang dipilih. Bisa dijadwalkan dan dinonaktifkan." actions={<ButtonLink href="/admin/pengumuman/new"><Plus className="h-4 w-4" /> Buat pengumuman</ButtonLink>} />
      <SavedNotice show={Boolean(saved)} error={error?.message} />
      <Panel>
        <TableWrap>
          <Table>
            <thead><tr><Th align="right">No</Th><Th>Pengumuman</Th><Th className="hidden md:table-cell">Penerima</Th><Th className="hidden lg:table-cell">Jadwal</Th><Th>Status</Th><Th /></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6}><EmptyState icon={<Megaphone />} title="Belum ada pengumuman" action={<ButtonLink href="/admin/pengumuman/new" size="sm">Buat pengumuman</ButtonLink>} /></td></tr>
              ) : rows.map((a, i) => (
                <RowLink key={a.id} href={`/admin/pengumuman/${a.id}`} className={trClass}>
                  <IndexTd n={i + 1} />
                  <Td><div className="font-medium text-slate-900">{a.title}</div><div className="text-[11.5px] leading-4 text-slate-400">{ANNOUNCEMENT_KINDS[a.kind]}{a.body ? ` · ${a.body.slice(0, 70)}${a.body.length > 70 ? "…" : ""}` : ""}</div></Td>
                  <Td className="hidden md:table-cell text-[12.5px]">{a.audience.length === 4 ? "Semua akun" : a.audience.map((r) => ROLE_LABELS[r].split(" (")[0]).join(", ")}</Td>
                  <Td className="hidden lg:table-cell text-[12.5px]">{a.starts_at || a.ends_at ? `${fmt(a.starts_at) ?? "sekarang"} → ${fmt(a.ends_at) ?? "tanpa batas"}` : "Tanpa jadwal"}</Td>
                  <Td>{live(a) ? <Badge tone="success">Tayang</Badge> : a.is_active ? <Badge tone="warning">Terjadwal / lewat</Badge> : <Badge>Nonaktif</Badge>}</Td>
                  <Td align="right">
                    <div className="flex items-center justify-end gap-0.5">
                      <ActionButton action={toggleAnnouncement.bind(null, a.id, !a.is_active)} title={a.is_active ? "Nonaktifkan?" : "Aktifkan?"} confirm={a.is_active ? "Banner disembunyikan dari semua dashboard." : "Banner tampil sesuai penerima dan jadwal."} confirmLabel={a.is_active ? "Nonaktifkan" : "Aktifkan"}><Power className="h-3.5 w-3.5" /> {a.is_active ? "Nonaktifkan" : "Aktifkan"}</ActionButton>
                      <Link href={`/admin/pengumuman/${a.id}`} className={buttonClass("ghost", "sm", "px-2")} title="Ubah" aria-label="Ubah"><Pencil className="h-3.5 w-3.5" /></Link>
                      <DeleteButton label={a.title} action={deleteAnnouncement.bind(null, a.id)} />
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
