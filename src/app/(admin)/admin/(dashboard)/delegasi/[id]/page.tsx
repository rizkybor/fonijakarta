import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pencil, Trash2, X, Users, CalendarDays, MapPin, Building2 } from "lucide-react";
import { requirePermission, hasPermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import ActionButton from "@/components/admin/ActionButton";
import CategoryAdder from "@/components/admin/CategoryAdder";
import AthletePicker from "@/components/admin/AthletePicker";
import ResultEditor from "@/components/admin/ResultEditor";
import Avatar from "@/components/Avatar";
import { Badge, ButtonLink, EmptyState, IndexTd, Notice, Panel, PanelBody, PanelHeader, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { DELEGATION_STATUS, type CategoryRow, type DelegationAthleteRow, type DelegationRow } from "@/lib/validations/delegasi";
import { deleteCategory, deleteDelegation, removeAthlete } from "../actions";
import { fmtDate } from "@/lib/datetime";
import AuditTrail from "@/components/admin/AuditTrail";

export const metadata: Metadata = { title: "Detail Delegasi" };

export default async function DelegasiDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const session = await requirePermission("delegasi.view");
  const canEdit = hasPermission(session, "delegasi.manage");
  const { id } = await params;
  const { saved } = await searchParams;
  const supabase = await createServerSupabase();
  const [{ data: dData }, { data: cData }, { data: aData }] = await Promise.all([
    supabase.from("delegations").select("*, events(title)").eq("id", id).maybeSingle(),
    supabase.from("delegation_categories").select("*").eq("delegation_id", id).order("sort_order").order("name"),
    supabase.from("delegation_athletes").select("*, athletes(id, name, gender, class, photo, klub(name, region))").eq("delegation_id", id),
  ]);
  if (!dData) notFound();
  const d = dData as unknown as DelegationRow;
  const categories = (cData ?? []) as CategoryRow[];
  const athletes = (aData ?? []) as unknown as DelegationAthleteRow[];
  const taken = new Set(athletes.map((a) => `${a.category_id}:${a.athlete_id}`));
  const fmt = (x: string | null) => (x ? fmtDate(x, "long") : null);
  const st = DELEGATION_STATUS[d.status];
  const byRegion = athletes.reduce<Record<string, number>>((acc, a) => { const r = a.athletes?.klub?.region ?? "–"; acc[r] = (acc[r] ?? 0) + 1; return acc; }, {});

  return (
    <>
      <PageHeader
        title={d.name}
        description={[d.organizer, d.location, d.starts_at ? `${fmt(d.starts_at)}${d.ends_at && d.ends_at !== d.starts_at ? ` – ${fmt(d.ends_at)}` : ""}` : null].filter(Boolean).join(" · ") || "Kontingen FONI DKI Jakarta"}
        actions={canEdit ? (
          <>
            <ButtonLink href={`/admin/delegasi/${d.id}/ubah`} variant="secondary"><Pencil className="h-4 w-4" /> Ubah</ButtonLink>
            <ActionButton action={deleteDelegation.bind(null, d.id)} title="Hapus delegasi?" confirm="Kategori dan daftar atlet beserta hasilnya ikut terhapus." confirmLabel="Ya, hapus" variant="danger"><Trash2 className="h-3.5 w-3.5" /> Hapus</ActionButton>
          </>
        ) : undefined}
      />
      <SavedNotice show={Boolean(saved)} />

      <div className="mb-5 flex flex-wrap items-center gap-2 text-[13px] text-slate-600">
        <Badge tone={st.tone}>{st.label}</Badge>
        {d.events?.title ? <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5 text-slate-400" /> Event: <Link href={`/admin/events/${d.event_id}`} className="font-medium text-foni-navy hover:underline">{d.events.title}</Link></span> : null}
        {d.organizer ? <span className="inline-flex items-center gap-1"><Building2 className="h-3.5 w-3.5 text-slate-400" /> {d.organizer}</span> : null}
        {d.location ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-slate-400" /> {d.location}</span> : null}
        <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-slate-400" /> {athletes.length} atlet{Object.keys(byRegion).length ? ` · dari Pengcab: ${Object.entries(byRegion).map(([r, n]) => `${r} (${n})`).join(", ")}` : ""}</span>
      </div>
      {d.notes ? <div className="mb-5"><Notice tone="neutral"><span className="whitespace-pre-wrap">{d.notes}</span></Notice></div> : null}
      {!canEdit ? <div className="mb-5"><Notice tone="info">Anda melihat {session.role === "cabang" ? `atlet dari wilayah ${session.region}` : "atlet klub Anda"} saja. Pendaftaran dan hasil diisi Pengurus Provinsi.</Notice></div> : null}

      {canEdit ? (
        <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
          <Panel><PanelHeader title="Kategori lomba" description="Kelas yang dibuka di agenda ini, mis. Sprint M21." /><PanelBody><CategoryAdder delegationId={d.id} /></PanelBody></Panel>
          <Panel><PanelHeader title="Daftarkan atlet" description="Dari klub terdaftar mana pun; berlomba atas nama FONI DKI Jakarta." /><PanelBody><AthletePicker delegationId={d.id} categories={categories} taken={taken} /></PanelBody></Panel>
        </div>
      ) : null}

      {categories.length === 0 ? (
        <Panel><EmptyState icon={<Users />} title="Belum ada kategori lomba" description={canEdit ? "Tambahkan kategori di atas, lalu daftarkan atlet." : "Belum ada data."} /></Panel>
      ) : (
        <div className="space-y-5">
          {categories.map((c) => {
            const list = athletes.filter((a) => a.category_id === c.id).sort((a, b) => (a.result_rank ?? 9999) - (b.result_rank ?? 9999) || (a.athletes?.name ?? "").localeCompare(b.athletes?.name ?? ""));
            if (!canEdit && list.length === 0) return null;
            return (
              <Panel key={c.id}>
                <PanelHeader
                  title={`${c.name} · ${c.class}`}
                  description={`${list.length} atlet`}
                  actions={canEdit && list.length === 0 ? <ActionButton action={deleteCategory.bind(null, d.id, c.id)} title="Hapus kategori?" confirm={`${c.name} ${c.class} dihapus.`} confirmLabel="Hapus" variant="danger"><X className="h-3.5 w-3.5" /> Hapus</ActionButton> : undefined}
                />
                <TableWrap>
                  <Table className="min-w-[720px]">
                    <thead><tr><Th align="right">No</Th><Th>Atlet</Th><Th className="hidden md:table-cell">Klub · Pengcab asal</Th><Th>BIB</Th><Th align="right">Hasil (urutan · waktu)</Th>{canEdit ? <Th /> : null}</tr></thead>
                    <tbody>
                      {list.length === 0 ? (
                        <tr><td colSpan={6}><EmptyState title="Belum ada atlet di kategori ini" /></td></tr>
                      ) : list.map((a, i) => (
                        <tr key={a.id} className={trClass}>
                          <IndexTd n={i + 1} />
                          <Td><span className="flex items-center gap-2.5"><Avatar src={a.athletes?.photo} alt="" size={30} className="rounded-lg" /><span><span className="block font-medium text-slate-900">{a.athletes?.name}</span><span className="block text-[11.5px] leading-4 text-slate-400">{a.athletes?.gender} · {a.athletes?.class}{a.notes ? ` · ${a.notes}` : ""}</span></span></span></Td>
                          <Td className="hidden md:table-cell">{a.athletes?.klub?.name}<span className="block text-[11.5px] leading-4 font-medium text-foni-navy">Pengcab {a.athletes?.klub?.region}</span></Td>
                          <Td className="tabular-nums">{a.bib ?? "–"}</Td>
                          <Td align="right"><ResultEditor delegationId={d.id} row={a} editable={canEdit} /></Td>
                          {canEdit ? <Td align="right"><ActionButton action={removeAthlete.bind(null, d.id, a.id)} title="Keluarkan atlet?" confirm={`${a.athletes?.name} dikeluarkan dari ${c.name} ${c.class}.`} confirmLabel="Keluarkan" variant="danger"><X className="h-3.5 w-3.5" /></ActionButton></Td> : null}
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              </Panel>
            );
          })}
        </div>
      )}
      <AuditTrail row={d} className="mt-5 max-w-2xl" />
    </>
  );
}
