import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Paperclip, Plus, Wallet } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import RowLink from "@/components/admin/RowLink";
import KasSyncPanel from "@/components/admin/KasSyncPanel";
import SavedNotice from "@/components/admin/SavedNotice";
import { Badge, ButtonLink, EmptyState, IndexTd, Notice, Panel, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { formatRupiah } from "@/lib/validations/kas";
import { fmtDate } from "@/lib/datetime";
import { todayJakarta } from "@/lib/events";
import { kasSheetUrl, syncKasIfStale } from "@/lib/kasSync";
import { serviceAccountEmail, sheetsConfigured } from "@/lib/googleSheets";

export const metadata: Metadata = { title: "Kas Pengprov" };

type Tx = { id: string; tanggal: string; tipe: "pemasukan" | "pengeluaran"; kategori: string; keterangan: string; jumlah: number; pic: string | null; nota_url: string | null; kas_files: { count: number }[] };

export default async function BendaharaPage({ searchParams }: { searchParams: Promise<{ q?: string; year?: string; tipe?: string; kategori?: string; bukti?: string; deleted?: string }> }) {
  const session = await requirePermission("kas.manage");
  // Tarik perubahan dari spreadsheet bila sinkron terakhir sudah lewat 3 menit
  await syncKasIfStale(session.userId).catch(() => null);
  const { q, year, tipe, kategori, bukti, deleted } = await searchParams;
  const supabase = await createServerSupabase();
  const [{ data, error }, { data: syncRow }] = await Promise.all([
    supabase.from("kas_transactions").select("id, tanggal, tipe, kategori, keterangan, jumlah, pic, nota_url, kas_files(count)").order("tanggal").order("created_at"),
    supabase.from("site_settings").select("value").eq("key", "kas_sync").maybeSingle(),
  ]);
  const all = (data ?? []) as unknown as Tx[];
  // Saldo kumulatif dihitung dari seluruh transaksi (urut tanggal), sama seperti kolom Saldo di spreadsheet
  const withSaldo = all.reduce<(Tx & { saldo: number })[]>((acc, t) => {
    const prev = acc.length ? acc[acc.length - 1].saldo : 0;
    acc.push({ ...t, saldo: prev + (t.tipe === "pemasukan" ? Number(t.jumlah) : -Number(t.jumlah)) });
    return acc;
  }, []);
  const saldoAkhir = withSaldo.length ? withSaldo[withSaldo.length - 1].saldo : 0;
  const thisYear = todayJakarta().slice(0, 4);
  const y = year === "semua" ? null : year && /^\d{4}$/.test(year) ? year : thisYear;
  const needle = q?.trim().toLowerCase();
  const hasProof = (t: Tx) => Boolean(t.kas_files?.[0]?.count || t.nota_url);
  const noProof = all.filter((t) => t.tipe === "pengeluaran" && !hasProof(t));
  const month = todayJakarta().slice(0, 7);
  const inMonth = all.filter((t) => t.tanggal.startsWith(month));
  const monthIn = inMonth.filter((t) => t.tipe === "pemasukan").reduce((n, t) => n + Number(t.jumlah), 0);
  const monthOut = inMonth.filter((t) => t.tipe === "pengeluaran").reduce((n, t) => n + Number(t.jumlah), 0);
  const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const rows = withSaldo.filter((t) => (!y || t.tanggal.startsWith(y)) && (!tipe || t.tipe === tipe) && (!kategori || t.kategori === kategori)
    && (bukti !== "0" || (t.tipe === "pengeluaran" && !hasProof(t))) && (bukti !== "1" || hasProof(t))
    && (!needle || `${t.keterangan} ${t.kategori} ${t.pic ?? ""}`.toLowerCase().includes(needle)));
  const masuk = rows.filter((t) => t.tipe === "pemasukan").reduce((n, t) => n + Number(t.jumlah), 0);
  const keluar = rows.filter((t) => t.tipe === "pengeluaran").reduce((n, t) => n + Number(t.jumlah), 0);
  const years = Array.from(new Set([thisYear, ...all.map((t) => t.tanggal.slice(0, 4))])).sort().reverse();
  const cats = Array.from(new Set(all.map((t) => t.kategori))).sort((a, b) => a.localeCompare(b, "id"));
  const fields: FilterField[] = [
    { name: "q", label: "Cari", type: "search", placeholder: "Cari keterangan, kategori, PIC…" },
    { name: "year", label: "Tahun", type: "select", options: [{ value: "semua", label: "Semua tahun" }, ...years.map((v) => ({ value: v, label: v }))] },
    { name: "tipe", label: "Tipe", type: "select", options: [{ value: "pemasukan", label: "Pemasukan" }, { value: "pengeluaran", label: "Pengeluaran" }] },
    { name: "kategori", label: "Kategori", type: "select", options: cats.map((c) => ({ value: c, label: c })) },
    { name: "bukti", label: "Bukti", type: "select", options: [{ value: "1", label: "Ada bukti/nota" }, { value: "0", label: "Pengeluaran tanpa bukti" }] },
  ];
  const status = (syncRow?.value ?? { ok: null, at: null, error: null, rows: 0 }) as { ok: boolean | null; at: string | null; error: string | null; rows: number };
  const card = (label: string, value: number, tone: string, Icon: typeof Wallet, hint: string) => (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tone}`}><Icon className="h-5 w-5" /></span>
      <div className="min-w-0"><div className="text-[12.5px] text-slate-500">{label}</div><div className="font-display text-[21px] tabular-nums leading-tight text-foni-navy">{formatRupiah(value)}</div><div className="text-[11.5px] text-slate-400">{hint}</div></div>
    </div>
  );

  return (
    <>
      <PageHeader title="Kas Pengprov" description="Buku kas FONI Pengprov DKI Jakarta: pemasukan, pengeluaran, dan bukti. Tersinkron ke spreadsheet Buku Kas." actions={<ButtonLink href="/admin/bendahara/new"><Plus className="h-4 w-4" /> Catat transaksi</ButtonLink>} />
      <SavedNotice show={Boolean(deleted)} message="Transaksi dihapus dan spreadsheet diperbarui." />
      {error ? <div className="mb-4"><Notice tone="danger">{/kas_transactions/.test(error.message) ? "Tabel buku kas belum ada. Jalankan migrasi 20261207004300_bendahara.sql di Supabase." : `Gagal memuat: ${error.message}`}</Notice></div> : null}
      <KasSyncPanel status={status} sheetUrl={kasSheetUrl} configured={sheetsConfigured()} serviceEmail={serviceAccountEmail()} />
      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-[13px] text-slate-600">
        <span className="font-semibold text-slate-800">Bulan ini ({monthLabel})</span>
        <span>Masuk <b className="tabular-nums text-emerald-700">{formatRupiah(monthIn)}</b></span>
        <span>Keluar <b className="tabular-nums text-rose-600">{formatRupiah(monthOut)}</b></span>
        <span>{inMonth.length} transaksi</span>
        {noProof.length ? <Link href="/admin/bendahara?year=semua&bukti=0" className="ml-auto inline-flex items-center gap-1 font-medium text-amber-700 hover:underline"><Paperclip className="h-3.5 w-3.5" /> {noProof.length} pengeluaran belum ada bukti/nota</Link> : <span className="ml-auto text-emerald-700">Semua pengeluaran sudah ada bukti</span>}
      </div>
      <div className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-3">
        {card("Saldo kas saat ini", saldoAkhir, saldoAkhir < 0 ? "bg-rose-50 text-rose-600" : "bg-foni-navy text-foni-orange", Wallet, "seluruh transaksi")}
        {card("Pemasukan", masuk, "bg-emerald-50 text-emerald-600", ArrowDownLeft, y ? `tahun ${y}${tipe || kategori || needle ? " · sesuai filter" : ""}` : "semua tahun")}
        {card("Pengeluaran", keluar, "bg-rose-50 text-rose-600", ArrowUpRight, y ? `tahun ${y}${tipe || kategori || needle ? " · sesuai filter" : ""}` : "semua tahun")}
      </div>
      <Panel>
        <FilterBar fields={fields} />
        <TableWrap>
          <Table>
            <thead><tr><Th align="right">No</Th><Th>Tanggal</Th><Th>Keterangan</Th><Th className="hidden lg:table-cell">PIC</Th><Th align="right">Debit (masuk)</Th><Th align="right">Kredit (keluar)</Th><Th align="right" className="hidden md:table-cell">Saldo</Th></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7}><EmptyState icon={<Wallet />} title={all.length ? "Tidak ada transaksi sesuai filter" : "Belum ada transaksi"} description={all.length ? "Ubah filter tahun atau kata kunci." : "Catat transaksi pertama di sini atau di spreadsheet. Transaksi yang sudah ada di spreadsheet ikut tertarik saat sinkron."} action={<ButtonLink href="/admin/bendahara/new" size="sm">Catat transaksi</ButtonLink>} /></td></tr>
              ) : rows.map((t, i) => (
                <RowLink key={t.id} href={`/admin/bendahara/${t.id}`} className={trClass}>
                  <IndexTd n={i + 1} />
                  <Td className="whitespace-nowrap">{fmtDate(t.tanggal)}</Td>
                  <Td>
                    <div className="flex items-center gap-1.5 font-medium text-slate-900"><span className="truncate">{t.keterangan}</span>{t.kas_files?.[0]?.count || t.nota_url ? <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-label="Ada bukti/nota" /> : null}</div>
                    <div className="mt-0.5"><Badge tone={t.tipe === "pemasukan" ? "success" : "neutral"}>{t.kategori}</Badge></div>
                  </Td>
                  <Td className="hidden lg:table-cell">{t.pic || "–"}</Td>
                  <Td align="right" className="whitespace-nowrap tabular-nums text-emerald-700">{t.tipe === "pemasukan" ? formatRupiah(Number(t.jumlah)) : ""}</Td>
                  <Td align="right" className="whitespace-nowrap tabular-nums text-rose-700">{t.tipe === "pengeluaran" ? formatRupiah(Number(t.jumlah)) : ""}</Td>
                  <Td align="right" className={`hidden whitespace-nowrap tabular-nums md:table-cell ${t.saldo < 0 ? "text-rose-600" : "text-slate-700"}`}>{formatRupiah(t.saldo)}</Td>
                </RowLink>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
