import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Pencil, Trash2, X, Users, CalendarDays, MapPin, Building2, Download, FileSpreadsheet, FileText, Lock, Unlock, CheckCircle2 } from "lucide-react";
import ExportMenu from "@/components/admin/ExportMenu";
import { requirePermission, hasPermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SavedNotice from "@/components/admin/SavedNotice";
import ActionButton from "@/components/admin/ActionButton";
import CategoryAdder from "@/components/admin/CategoryAdder";
import AthletePicker from "@/components/admin/AthletePicker";
import ResultEditor from "@/components/admin/ResultEditor";
import Avatar from "@/components/Avatar";
import { Badge, ButtonLink, buttonClass, EmptyState, IndexTd, Notice, Panel, PanelBody, PanelHeader, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { DELEGATION_STATUS, type CategoryRow, type DelegationAthleteRow, type DelegationRow } from "@/lib/validations/delegasi";
import { deleteCategory, deleteDelegation, removeAthlete, setDelegationStatus } from "../actions";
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
  // Draf: semua bisa diubah · Final: daftar terkunci, hasil bisa diisi · Selesai: semua terkunci (migrasi 7300).
  const canRoster = canEdit && d.status === "draft";
  const canResult = canEdit && d.status !== "completed";
  const exportBase = `/admin/delegasi/${d.id}/ekspor`;
  const byRegion = athletes.reduce<Record<string, number>>((acc, a) => { const r = a.athletes?.klub?.region ?? "–"; acc[r] = (acc[r] ?? 0) + 1; return acc; }, {});

  return (
    <>
      <PageHeader
        title={d.name}
        description={[d.organizer, d.location, d.starts_at ? `${fmt(d.starts_at)}${d.ends_at && d.ends_at !== d.starts_at ? ` – ${fmt(d.ends_at)}` : ""}` : null].filter(Boolean).join(" · ") || "Kontingen FONI DKI Jakarta"}
        actions={
          <>
            <ExportMenu label="Ekspor" icon={<Download className="h-4 w-4" />} className={buttonClass("secondary", "md")} items={[
              { href: `${exportBase}?format=xlsx`, label: "Excel (.xlsx)", hint: "Daftar kontingen, per kategori, rekap per Pengcab", icon: <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> },
              { href: `${exportBase}?format=pdf`, label: "PDF (A4)", hint: "Daftar kontingen untuk administrasi keberangkatan", icon: <FileText className="h-4 w-4 text-red-600" /> },
            ]} />
            {canEdit ? <ButtonLink href={`/admin/delegasi/${d.id}/ubah`} variant="secondary"><Pencil className="h-4 w-4" /> Ubah</ButtonLink> : null}
            {canEdit && d.status === "draft" ? <ActionButton action={deleteDelegation.bind(null, d.id)} title="Hapus delegasi?" confirm="Kategori dan daftar atlet beserta hasilnya ikut terhapus." confirmLabel="Ya, hapus" variant="danger"><Trash2 className="h-3.5 w-3.5" /> Hapus</ActionButton> : null}
          </>
        }
      />
      <SavedNotice show={Boolean(saved)} />

      <div className="mb-5 flex flex-wrap items-center gap-2 text-[13px] text-slate-600">
        <Badge tone={st.tone}>{st.label}</Badge>
        {d.events?.title ? <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5 text-slate-400" /> Event: <Link href={`/admin/events/${d.event_id}`} className="font-medium text-foni-navy hover:underline">{d.events.title}</Link></span> : null}
        {d.organizer ? <span className="inline-flex items-center gap-1"><Building2 className="h-3.5 w-3.5 text-slate-400" /> {d.organizer}</span> : null}
        {d.location ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-slate-400" /> {d.location}</span> : null}
        <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-slate-400" /> {athletes.length} atlet{Object.keys(byRegion).length ? ` · dari Pengcab: ${Object.entries(byRegion).map(([r, n]) => `${r} (${n})`).join(", ")}` : ""}</span>
      </div>
      {canEdit ? (
        <div className={`mb-5 flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3 text-[13px] ${d.status === "draft" ? "border-slate-200 bg-white" : d.status === "final" ? "border-sky-200 bg-sky-50/60" : "border-emerald-200 bg-emerald-50/60"}`}>
          {d.status === "draft" ? <Unlock className="h-4 w-4 shrink-0 text-slate-400" /> : <Lock className={`h-4 w-4 shrink-0 ${d.status === "final" ? "text-sky-600" : "text-emerald-600"}`} />}
          <span className="min-w-0 flex-1 text-slate-700">
            {d.status === "draft" ? <><b>Draf</b> · kategori dan atlet masih bisa diubah. Klik <b>Kunci daftar</b> bila kontingen sudah pasti.</>
              : d.status === "final" ? <><b>Final</b> · daftar kontingen terkunci (tidak bisa menambah/mengeluarkan atlet atau kategori). No. dada dan hasil tetap bisa diisi.</>
              : <><b>Selesai</b> · daftar dan hasil terkunci. Buka kunci hasil bila perlu koreksi.</>}
          </span>
          <span className="flex shrink-0 gap-1.5">
            {d.status === "draft" ? <ActionButton action={setDelegationStatus.bind(null, d.id, "final")} title="Kunci daftar kontingen?" confirm="Status menjadi Final. Kategori dan atlet tidak bisa ditambah atau dikeluarkan sampai status dikembalikan ke Draf. Hasil tetap bisa diisi." confirmLabel="Kunci daftar" variant="primary"><Lock className="h-3.5 w-3.5" /> Kunci daftar</ActionButton> : null}
            {d.status === "final" ? <>
              <ActionButton action={setDelegationStatus.bind(null, d.id, "draft")} title="Buka kunci daftar?" confirm="Status kembali Draf; kategori dan atlet bisa diubah lagi." confirmLabel="Buka kunci" variant="secondary"><Unlock className="h-3.5 w-3.5" /> Buka kunci</ActionButton>
              <ActionButton action={setDelegationStatus.bind(null, d.id, "completed")} title="Tandai delegasi selesai?" confirm="Status menjadi Selesai; hasil ikut terkunci." confirmLabel="Tandai selesai" variant="primary"><CheckCircle2 className="h-3.5 w-3.5" /> Tandai selesai</ActionButton>
            </> : null}
            {d.status === "completed" ? <ActionButton action={setDelegationStatus.bind(null, d.id, "final")} title="Buka kunci hasil?" confirm="Status kembali Final; hasil bisa dikoreksi, daftar atlet tetap terkunci." confirmLabel="Buka kunci hasil" variant="secondary"><Unlock className="h-3.5 w-3.5" /> Buka kunci hasil</ActionButton> : null}
          </span>
        </div>
      ) : null}
      {d.notes ? <div className="mb-5"><Notice tone="neutral"><span className="whitespace-pre-wrap">{d.notes}</span></Notice></div> : null}
      {!canEdit ? <div className="mb-5"><Notice tone="info">Anda melihat {session.role === "cabang" ? `atlet dari wilayah ${session.region}` : "atlet klub Anda"} saja. Pendaftaran dan hasil diisi Pengurus Provinsi.</Notice></div> : null}

      {canRoster ? (
        <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
          <Panel><PanelHeader title="Kategori lomba" description="Kelas yang dibuka di agenda ini, mis. Sprint M21." /><PanelBody><CategoryAdder delegationId={d.id} /></PanelBody></Panel>
          <Panel><PanelHeader title="Daftarkan atlet" description="Atlet aktif dari klub terdaftar mana pun; berlomba atas nama FONI DKI Jakarta." /><PanelBody><AthletePicker delegationId={d.id} categories={categories} taken={taken} /></PanelBody></Panel>
        </div>
      ) : null}

      {categories.length === 0 ? (
        <Panel><EmptyState icon={<Users />} title="Belum ada kategori lomba" description={canRoster ? "Tambahkan kategori di atas, lalu daftarkan atlet." : canEdit ? "Buka kunci (status Draf) untuk menambah kategori." : "Belum ada data."} /></Panel>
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
                  actions={canRoster && list.length === 0 ? <ActionButton action={deleteCategory.bind(null, d.id, c.id)} title="Hapus kategori?" confirm={`${c.name} ${c.class} dihapus.`} confirmLabel="Hapus" variant="danger"><X className="h-3.5 w-3.5" /> Hapus</ActionButton> : undefined}
                />
                <TableWrap>
                  <Table className="min-w-[720px]">
                    <thead><tr><Th align="right">No</Th><Th>Atlet</Th><Th className="hidden md:table-cell">Klub · Pengcab asal</Th><Th>BIB</Th><Th align="right">Hasil (urutan · waktu)</Th>{canRoster ? <Th /> : null}</tr></thead>
                    <tbody>
                      {list.length === 0 ? (
                        <tr><td colSpan={6}><EmptyState title="Belum ada atlet di kategori ini" /></td></tr>
                      ) : list.map((a, i) => (
                        <tr key={a.id} className={trClass}>
                          <IndexTd n={i + 1} />
                          <Td><span className="flex items-center gap-2.5"><Avatar src={a.athletes?.photo} alt="" size={30} className="rounded-lg" /><span><span className="block font-medium text-slate-900">{a.athletes?.name}</span><span className="block text-[11.5px] leading-4 text-slate-400">{a.athletes?.gender} · {a.athletes?.class}{a.notes ? ` · ${a.notes}` : ""}</span></span></span></Td>
                          <Td className="hidden md:table-cell">{a.athletes?.klub?.name}<span className="block text-[11.5px] leading-4 font-medium text-foni-navy">Pengcab {a.athletes?.klub?.region}</span></Td>
                          <Td className="tabular-nums">{a.bib ?? "–"}</Td>
                          <Td align="right"><ResultEditor delegationId={d.id} row={a} editable={canResult} /></Td>
                          {canRoster ? <Td align="right"><ActionButton action={removeAthlete.bind(null, d.id, a.id)} title="Keluarkan atlet?" confirm={`${a.athletes?.name} dikeluarkan dari ${c.name} ${c.class}.`} confirmLabel="Keluarkan" variant="danger"><X className="h-3.5 w-3.5" /></ActionButton></Td> : null}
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
