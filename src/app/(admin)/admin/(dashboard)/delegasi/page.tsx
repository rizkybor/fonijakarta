import type { Metadata } from "next";
import { Plus, Inbox, Users } from "lucide-react";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import RowLink from "@/components/admin/RowLink";
import { Badge, ButtonLink, EmptyState, IndexTd, Panel, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { DELEGATION_STATUS, type DelegationRow } from "@/lib/validations/delegasi";

export const metadata: Metadata = { title: "Delegasi" };

type Row = DelegationRow & { delegation_athletes: { count: number }[]; delegation_categories: { count: number }[] };

export default async function DelegasiPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const session = await requireRole("superadmin", "admin", "cabang", "klub");
  const { saved } = await searchParams;
  const canEdit = session.role === "superadmin" || session.role === "admin";
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("delegations")
    .select("id, event_id, name, organizer, location, starts_at, ends_at, status, delegation_athletes(count), delegation_categories(count)")
    .order("starts_at", { ascending: false, nullsFirst: false }).limit(100);
  const rows = (data ?? []) as unknown as Row[];
  const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "–");

  return (
    <>
      <PageHeader
        title="Delegasi FONI DKI Jakarta"
        description={canEdit ? "Kontingen yang diberangkatkan ke agenda di luar, misalnya FORNAS. Atlet dari klub mana pun berlomba atas nama FONI DKI Jakarta." : session.role === "cabang" ? `Atlet dari wilayah ${session.region} yang diberangkatkan atas nama FONI DKI Jakarta.` : "Atlet klub Anda yang diberangkatkan atas nama FONI DKI Jakarta."}
        actions={canEdit ? <ButtonLink href="/admin/delegasi/new"><Plus className="h-4 w-4" /> Buat delegasi</ButtonLink> : undefined}
      />
      <SavedNotice show={Boolean(saved)} error={error?.message} />
      <Panel>
        <TableWrap>
          <Table>
            <thead><tr><Th align="right">No</Th><Th>Agenda</Th><Th className="hidden md:table-cell">Tanggal</Th><Th align="right">Kategori</Th><Th align="right">{canEdit ? "Atlet" : "Atlet Anda"}</Th><Th>Status</Th></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6}><EmptyState icon={<Inbox />} title="Belum ada delegasi" description={canEdit ? "Buat delegasi untuk agenda seperti FORNAS, lalu daftarkan atletnya." : "Belum ada atlet dari wilayah Anda yang diberangkatkan."} action={canEdit ? <ButtonLink href="/admin/delegasi/new" size="sm">Buat delegasi</ButtonLink> : undefined} /></td></tr>
              ) : rows.map((r, i) => (
                <RowLink key={r.id} href={`/admin/delegasi/${r.id}`} className={trClass}>
                  <IndexTd n={i + 1} />
                  <Td><div className="font-medium text-slate-900">{r.name}</div><div className="text-[11.5px] leading-4 text-slate-400">{[r.organizer, r.location].filter(Boolean).join(" · ")}</div></Td>
                  <Td className="hidden md:table-cell whitespace-nowrap">{fmt(r.starts_at)}{r.ends_at && r.ends_at !== r.starts_at ? ` – ${fmt(r.ends_at)}` : ""}</Td>
                  <Td align="right" className="tabular-nums">{r.delegation_categories?.[0]?.count ?? 0}</Td>
                  <Td align="right" className="tabular-nums"><span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-slate-400" />{r.delegation_athletes?.[0]?.count ?? 0}</span></Td>
                  <Td><Badge tone={DELEGATION_STATUS[r.status].tone}>{DELEGATION_STATUS[r.status].label}</Badge></Td>
                </RowLink>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
      {!canEdit ? <p className="mt-3 text-[12px] text-slate-400">Anda menerima notifikasi saat atlet {session.role === "cabang" ? "dari wilayah Anda" : "klub Anda"} didaftarkan atau hasilnya dicatat oleh Pengurus Provinsi.</p> : null}
    </>
  );
}
