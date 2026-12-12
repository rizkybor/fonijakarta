import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, FileSpreadsheet, ListOrdered, RefreshCw } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import { EmptyState, Notice, Panel, PanelHeader, Table, TableWrap, Td, Th, buttonClass, inputClass, selectClass } from "@/components/admin/ui";
import { INTERVAL_OPTIONS, LEPAS_OPTIONS, buildStartList, parseStartListConfig, startListQuery } from "@/lib/startList";
import { fetchParticipants, fetchPesertaEvent, migrationHint, requirePeserta } from "../../data";

export const metadata: Metadata = { title: "Start list" };

type SP = Record<string, string | string[] | undefined>;

export default async function StartListPage({ params, searchParams }: { params: Promise<{ eventId: string }>; searchParams: Promise<SP> }) {
  const { eventId } = await params;
  const session = await requirePeserta("manage", eventId);
  const partial = session.role === "cabang" && !session.organizer;
  const evt = await fetchPesertaEvent(eventId);
  if (!evt) notFound();
  const { rows: all, error } = await fetchParticipants(eventId);
  const classes = [...new Set([...(evt.classes ?? []), ...all.map((p) => p.class).filter(Boolean) as string[]])];
  const config = parseStartListConfig(await searchParams, classes);
  const list = buildStartList(all, config);
  const registered = all.filter((p) => p.status !== "cancelled").length;
  const absent = registered - list.hadir;
  const qs = startListQuery(config);
  const label = "block text-[12.5px] font-medium text-slate-700 mb-1";

  return (
    <>
      <Link href={`/admin/peserta/${eventId}`} className="mb-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-slate-500 hover:text-foni-navy"><ArrowLeft className="h-3.5 w-3.5" /> Daftar peserta</Link>
      <PageHeader title="Start list (daftar waktu mulai)" description={`${evt.title} · hanya peserta yang sudah Hadir di registrasi ulang`} />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {migrationHint(error)}</Notice></div> : null}

      <Panel className="mb-4">
        <PanelHeader title="Pengaturan start" description="Ubah pengaturan, klik Terapkan untuk melihat pratinjau, lalu unduh PDF." />
        <form method="get" className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <div>
            <label htmlFor="mulai" className={label}>Jam mulai (WIB)</label>
            <input id="mulai" name="mulai" type="time" defaultValue={config.start} required className={inputClass} />
          </div>
          <div>
            <label htmlFor="jeda" className={label}>Interval</label>
            <select id="jeda" name="jeda" defaultValue={config.interval} className={selectClass}>
              {INTERVAL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="lepas" className={label}>Start bersamaan</label>
            <select id="lepas" name="lepas" defaultValue={config.lepas} className={selectClass}>
              {LEPAS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="dalam" className={label}>Urutan dalam kelas</label>
            <select id="dalam" name="dalam" defaultValue={config.within} className={selectClass}>
              <option value="bib">No. dada</option>
              <option value="nama">Nama (A–Z)</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="lintasan" className={label}>Judul lintasan <span className="font-normal text-slate-400">(opsional)</span></label>
            <input id="lintasan" name="lintasan" defaultValue={config.course} placeholder="mis. Lintasan Sprint" maxLength={60} className={inputClass} />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label htmlFor="urutan" className={label}>Urutan rotasi kelas</label>
            <input id="urutan" name="urutan" defaultValue={config.order.join(", ")} className={inputClass} />
            <p className="mt-1 text-[11.5px] text-slate-500">Kelas start bergiliran sesuai urutan ini. Contoh triple: waktu ke-1 = 3 kelas pertama, waktu ke-2 = 3 kelas berikutnya, dan seterusnya. Kelas yang habis dilewati, dan dua peserta sekelas tidak pernah start bersamaan.</p>
          </div>
          <div className="flex items-end gap-2 sm:col-span-2">
            <button type="submit" className={buttonClass("secondary", "md")}><RefreshCw className="h-4 w-4" /> Terapkan</button>
            {list.rows.length ? (
              <>
                <a href={`/admin/peserta/${eventId}/start-list/unduh?format=pdf&${qs}`} target="_blank" rel="noopener" className={buttonClass("primary", "md")}><Download className="h-4 w-4" /> Unduh PDF</a>
                <a href={`/admin/peserta/${eventId}/start-list/unduh?format=xlsx&${qs}`} className={buttonClass("secondary", "md")}><FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Unduh Excel</a>
              </>
            ) : (
              <span className={`${buttonClass("primary", "md")} pointer-events-none opacity-45`} title="Belum ada peserta Hadir"><Download className="h-4 w-4" /> Unduh</span>
            )}
          </div>
        </form>
      </Panel>

      {!list.hadir ? (
        <EmptyState icon={<ListOrdered />} title="Belum ada peserta yang Hadir"
          description="Start list bisa dicetak setelah registrasi ulang, minimal satu peserta berstatus Hadir." />
      ) : (
        <>
          <div className="mb-4 space-y-2">
            {partial ? <Notice tone="warning">Akun Pengcab hanya melihat peserta dari klub di {session.region}. Start list ini belum mencakup semua peserta; cetak start list resmi dari akun penyelenggara atau Pengprov.</Notice> : null}
            {absent > 0 ? <Notice tone="info">{absent} peserta belum atau tidak Hadir dan tidak masuk start list. Cetak ulang setelah registrasi ulang selesai.</Notice> : null}
            {list.noClass.length ? <Notice tone="warning">{list.noClass.length} peserta Hadir belum punya kelas dan tidak dijadwalkan: {list.noClass.slice(0, 6).map((p) => p.name).join(", ")}{list.noClass.length > 6 ? ", …" : ""}. Isi kelasnya lewat Sesuaikan kelas di halaman peserta.</Notice> : null}
          </div>
          <Panel>
            <PanelHeader title={`Pratinjau · ${list.rows.length} peserta`}
              description={`${list.slots} waktu mulai · ${config.start}–${list.last ?? config.start} WIB · per kelas: ${list.perClass.map((c) => `${c.class} ${c.count}`).join(", ")}`} />
            <TableWrap>
              <Table>
                <thead>
                  <tr><Th align="center">No.</Th><Th align="center">Waktu mulai</Th><Th align="center">Kategori</Th><Th align="center">No. dada</Th><Th>Nama peserta</Th><Th>Klub / asal</Th><Th>Wilayah</Th></tr>
                </thead>
                <tbody>
                  {list.rows.map((r) => (
                    <tr key={r.no} className={`border-t border-slate-100 ${r.slot % 2 === 0 ? "bg-slate-50/70" : ""}`}>
                      <Td align="center" className="tabular-nums text-slate-400">{r.no}</Td>
                      <Td align="center" className="tabular-nums font-semibold text-slate-800">{r.time}</Td>
                      <Td align="center">{r.class}</Td>
                      <Td align="center" className="tabular-nums">{r.bib}</Td>
                      <Td className="text-slate-800">{r.name}</Td>
                      <Td className="text-slate-600">{r.club}</Td>
                      <Td className="text-slate-500">{r.region}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          </Panel>
        </>
      )}
    </>
  );
}
