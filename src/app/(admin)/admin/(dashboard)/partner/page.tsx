import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Plus, Pencil, Inbox } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import SavedNotice from "@/components/admin/SavedNotice";
import { Badge, ButtonLink, EmptyState, IndexTd, Panel, PanelHeader, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import { PARTNER_KINDS, type PartnerRow } from "@/lib/validations/partner";
import { deletePartner } from "./actions";

export const metadata: Metadata = { title: "Mitra & Sponsor" };

export default async function AdminPartnerPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requirePermission("partner.manage");
  const { saved } = await searchParams;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("partners")
    .select("id, kind, name, logo, link, tier, is_active, sort_order")
    .order("kind").order("sort_order")
    .limit(200);
  const rows = (data ?? []) as Omit<PartnerRow, "created_at" | "updated_at">[];

  return (
    <>
      <PageHeader
        title="Mitra & sponsor"
        description="Logo pendukung di beranda dan daftar sponsor di sidebar berita."
        actions={<ButtonLink href="/admin/partner/new"><Plus className="h-4 w-4" /> Tambah</ButtonLink>}
      />
      <SavedNotice show={Boolean(saved)} error={error?.message} />

      <div className="space-y-6">
        {PARTNER_KINDS.map((k) => {
          const items = rows.filter((r) => r.kind === k.value);
          return (
            <Panel key={k.value}>
              <PanelHeader title={k.label} />
              <TableWrap>
                <Table className="min-w-[520px]">
                  <thead>
                    <tr>
                      <Th align="right">No</Th>
                      <Th>Logo</Th>
                      <Th>Nama</Th>
                      <Th>Status</Th>
                      <Th />
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr><td colSpan={5}><EmptyState icon={<Inbox />} title={`Belum ada ${k.label.split(" (")[0].toLowerCase()}`} action={<ButtonLink href="/admin/partner/new" size="sm">Tambah</ButtonLink>} /></td></tr>
                    ) : items.map((r, i) => (
                      <RowLink key={r.id} href={`/admin/partner/${r.id}`} className={trClass}>
                        <IndexTd n={i + 1} />
                        <Td>
                          <div className="relative h-9 w-16 overflow-hidden rounded bg-slate-100">
                            {r.logo ? <Image src={r.logo} alt="" fill unoptimized sizes="64px" className="object-contain p-1" /> : null}
                          </div>
                        </Td>
                        <Td>
                          <div className="font-medium text-slate-900">{r.name}</div>
                          <div className="text-[12px] text-slate-400">{[r.tier, r.link].filter(Boolean).join(" · ")}</div>
                        </Td>
                        <Td>{r.is_active ? <Badge tone="success">Tampil</Badge> : <Badge>Disembunyikan</Badge>}</Td>
                        <Td align="right">
                          <div className="flex items-center justify-end gap-0.5">
                            <Link href={`/admin/partner/${r.id}`} className={buttonClass("ghost", "sm", "px-2")} title="Ubah" aria-label="Ubah"><Pencil className="h-3.5 w-3.5" /></Link>
                            <DeleteButton label={r.name} action={deletePartner.bind(null, r.id)} />
                          </div>
                        </Td>
                      </RowLink>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Panel>
          );
        })}
      </div>
    </>
  );
}
