import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Pencil, CalendarRange } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import RowLink from "@/components/admin/RowLink";
import SavedNotice from "@/components/admin/SavedNotice";
import KalenderSettingsForm from "@/components/admin/KalenderSettingsForm";
import { Badge, ButtonLink, EmptyState, IndexTd, Panel, PanelBody, PanelHeader, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import { fetchKalenderSettings } from "@/lib/siteSettings";
import { kalenderKind, timeLabel, type KalenderRow } from "@/lib/kalender";
import { fmtDate } from "@/lib/datetime";
import { todayJakarta } from "@/lib/events";
import { deleteKalender, saveKalenderSettings } from "./actions";

export const metadata: Metadata = { title: "Kalender Kegiatan" };

export default async function AdminKalenderPage({ searchParams }: { searchParams: Promise<{ saved?: string; lalu?: string }> }) {
  await requirePermission("events.manage");
  const { saved, lalu } = await searchParams;
  const supabase = await createServerSupabase();
  const today = todayJakarta();
  let q = supabase.from("kalender_kegiatan").select("*").limit(300);
  q = lalu ? q.lt("starts_on", today).order("starts_on", { ascending: false }) : q.or(`starts_on.gte.${today},ends_on.gte.${today}`).order("starts_on");
  const [settings, { data, error }] = await Promise.all([fetchKalenderSettings(supabase), q]);
  const rows = (data ?? []) as KalenderRow[];

  return (
    <>
      <PageHeader title="Kalender kegiatan" description="Agenda di Kalender Kegiatan halaman Events. Event dari menu Events bisa ikut tampil otomatis."
        actions={<ButtonLink href="/admin/kalender/new"><Plus className="h-4 w-4" /> Tambah agenda</ButtonLink>} />
      <SavedNotice show={Boolean(saved)} error={error ? `${error.message}. Pastikan migrasi 20261201003700_kalender.sql sudah dijalankan.` : undefined} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <Panel>
            <PanelHeader title={lalu ? "Agenda lalu" : "Agenda mendatang"} description={lalu ? "Agenda sebelum hari ini." : "Agenda hari ini dan seterusnya."}
              actions={<Link href={lalu ? "/admin/kalender" : "/admin/kalender?lalu=1"} className={buttonClass("ghost", "sm")}>{lalu ? "Lihat mendatang" : "Lihat agenda lalu"}</Link>} />
            <TableWrap>
              <Table className="min-w-[560px]">
                <thead><tr><Th align="right">No</Th><Th>Agenda</Th><Th>Tanggal</Th><Th>Status</Th><Th /></tr></thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr><td colSpan={5}><EmptyState icon={<CalendarRange />} title="Belum ada agenda" description="Tambahkan latihan, rapat, pendaftaran, libur, atau agenda lain." action={<ButtonLink href="/admin/kalender/new" size="sm">Tambah agenda</ButtonLink>} /></td></tr>
                  ) : rows.map((r, i) => {
                    const k = kalenderKind(r.kind);
                    const t = timeLabel(r.start_time, r.end_time);
                    return (
                      <RowLink key={r.id} href={`/admin/kalender/${r.id}`} className={trClass}>
                        <IndexTd n={i + 1} />
                        <Td>
                          <div className="flex items-center gap-2"><span className={`h-2.5 w-2.5 shrink-0 rounded-full ${k.dot}`} /><span className="font-medium text-slate-900">{r.title}</span></div>
                          <div className="pl-[18px] text-[12px] text-slate-400">{[k.label, r.location, r.event_id ? "terkait event" : null].filter(Boolean).join(" · ")}</div>
                        </Td>
                        <Td className="whitespace-nowrap text-[12.5px]">{fmtDate(r.starts_on)}{r.ends_on && r.ends_on !== r.starts_on ? ` – ${fmtDate(r.ends_on)}` : ""}{t ? <span className="block text-slate-400">{t}</span> : null}</Td>
                        <Td>{r.is_published ? <Badge tone="success">Tampil</Badge> : <Badge>Draf</Badge>}</Td>
                        <Td align="right">
                          <div className="flex items-center justify-end gap-0.5">
                            <Link href={`/admin/kalender/${r.id}`} className={buttonClass("ghost", "sm", "px-2")} title="Ubah" aria-label="Ubah"><Pencil className="h-3.5 w-3.5" /></Link>
                            <DeleteButton label={r.title} action={deleteKalender.bind(null, r.id)} />
                          </div>
                        </Td>
                      </RowLink>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrap>
          </Panel>
        </div>
        <div className="xl:col-span-2">
          <Panel>
            <PanelHeader title="Pengaturan tampilan" description="Berlaku untuk bagian Kalender Kegiatan di /events." />
            <PanelBody><KalenderSettingsForm action={saveKalenderSettings} initial={settings} /></PanelBody>
          </Panel>
        </div>
      </div>
    </>
  );
}
