import type { Metadata } from "next";
import Link from "next/link";
import { Mail, Paperclip, Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import RowLink from "@/components/admin/RowLink";
import SheetSyncPanel from "@/components/admin/SheetSyncPanel";
import SavedNotice from "@/components/admin/SavedNotice";
import { Badge, ButtonLink, EmptyState, IndexTd, Notice, Panel, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { JENIS_SURAT, KATEGORI_KEYS, SURAT_KATEGORI, formatTanggalId, nomorSurat, type SuratKategori } from "@/lib/validations/surat";
import { cn } from "@/lib/utils";
import { serviceAccountEmail, sheetsConfigured } from "@/lib/googleSheets";
import { suratSheetUrl, syncSuratIfStale } from "@/lib/suratSync";
import { syncSuratNow } from "./actions";

export const metadata: Metadata = { title: "Surat" };

type Row = { id: string; kategori: SuratKategori; nomor: string; sifat: string; jenis: string; org: string; bulan: string; tahun: number | null; tanggal: string | null; tanggal_text: string | null; perihal: string; ditujukan: string | null; instansi: string | null; link_url: string | null; created_at: string; surat_files: { count: number }[] };
const nomorKey = (n: string) => { const x = parseInt(n, 10); return Number.isNaN(x) ? 99999 : x; };

export default async function SuratPage({ searchParams }: { searchParams: Promise<{ kategori?: string; q?: string; tahun?: string; jenis?: string; deleted?: string }> }) {
  const session = await requirePermission("surat.manage");
  await syncSuratIfStale(session.userId).catch(() => null);
  const { kategori, q, tahun, jenis, deleted } = await searchParams;
  const supabase = await createServerSupabase();
  const [{ data, error }, { data: syncRow }] = await Promise.all([
    supabase.from("surat").select("id, kategori, nomor, sifat, jenis, org, bulan, tahun, tanggal, tanggal_text, perihal, ditujukan, instansi, link_url, created_at, surat_files(count)"),
    supabase.from("site_settings").select("value").eq("key", "surat_sync").maybeSingle(),
  ]);
  const all = (data ?? []) as unknown as Row[];
  const kat = KATEGORI_KEYS.includes(kategori as SuratKategori) ? (kategori as SuratKategori) : null;
  const needle = q?.trim().toLowerCase();
  const rows = all
    .filter((r) => (!kat || r.kategori === kat) && (!tahun || String(r.tahun ?? "") === tahun) && (!jenis || r.jenis === jenis)
      && (!needle || `${nomorSurat(r)} ${r.perihal} ${r.ditujukan ?? ""} ${r.instansi ?? ""}`.toLowerCase().includes(needle)))
    .sort((a, b) => (b.tahun ?? 0) - (a.tahun ?? 0) || String(b.tanggal ?? "").localeCompare(String(a.tanggal ?? "")) || nomorKey(b.nomor) - nomorKey(a.nomor));
  const years = Array.from(new Set(all.map((r) => r.tahun).filter(Boolean))).sort().reverse() as number[];
  const jenisList = Array.from(new Set(all.map((r) => r.jenis).filter((j) => j && j !== "-"))).sort();
  const fields: FilterField[] = [
    { name: "q", label: "Cari", type: "search", placeholder: "Cari nomor, perihal, tujuan…" },
    { name: "tahun", label: "Tahun", type: "select", options: years.map((y) => ({ value: String(y), label: String(y) })) },
    { name: "jenis", label: "Jenis", type: "select", options: jenisList.map((j) => ({ value: j, label: JENIS_SURAT[j] ? `${j} · ${JENIS_SURAT[j]}` : j })) },
  ];
  const count = (k: SuratKategori | null) => all.filter((r) => !k || r.kategori === k).length;
  const tabHref = (k: SuratKategori | null) => { const u = new URLSearchParams(); if (k) u.set("kategori", k); if (q) u.set("q", q); if (tahun) u.set("tahun", tahun); if (jenis) u.set("jenis", jenis); const s = u.toString(); return `/admin/surat${s ? `?${s}` : ""}`; };
  const status = (syncRow?.value ?? { ok: null, at: null, error: null, rows: 0 }) as { ok: boolean | null; at: string | null; error: string | null; rows: number };

  return (
    <>
      <PageHeader title="Surat" description="Daftar surat FONI Pengprov DKI Jakarta: internal, eksternal, dan lainnya. Tersinkron dua arah dengan spreadsheet Surat-surat." actions={<ButtonLink href={kat ? `/admin/surat/new?kategori=${kat}` : "/admin/surat/new"}><Plus className="h-4 w-4" /> Tambah surat</ButtonLink>} />
      <SavedNotice show={Boolean(deleted)} message="Surat dihapus dan spreadsheet diperbarui." />
      {error ? <div className="mb-4"><Notice tone="danger">{/relation|exist/.test(error.message) ? "Tabel surat belum ada. Jalankan migrasi 20261207004700_surat.sql di Supabase." : `Gagal memuat: ${error.message}`}</Notice></div> : null}
      <SheetSyncPanel title="Sinkron dua arah dengan Google Sheets: Surat-surat (S. INTERNAL, S. EKSTERNAL, S. LAINNYA)" status={status} sheetUrl={suratSheetUrl} configured={sheetsConfigured()} serviceEmail={serviceAccountEmail()} unit="surat"
        note="Boleh mencatat di SISDAT maupun langsung di spreadsheet (baris baru di bawah data pada tab yang sesuai). Jangan mengubah atau menghapus kolom tersembunyi Y (ID SISDAT). Sinkron berjalan setiap kali menyimpan di SISDAT, saat halaman ini dibuka, dan lewat tombol di atas."
        syncAction={syncSuratNow} />
      <div className="mb-3 flex flex-wrap gap-1.5">
        {([null, ...KATEGORI_KEYS] as (SuratKategori | null)[]).map((k) => (
          <Link key={k ?? "semua"} href={tabHref(k)} className={cn("rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors", kat === k ? "border-foni-navy bg-foni-navy text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50")}>
            {k ? SURAT_KATEGORI[k].label : "Semua"} <span className={kat === k ? "text-white/70" : "text-slate-400"}>{count(k)}</span>
          </Link>
        ))}
      </div>
      <Panel>
        <FilterBar fields={fields} />
        <TableWrap>
          <Table>
            <thead><tr><Th align="right">No</Th><Th>Nomor surat</Th><Th>Tanggal</Th><Th>Perihal</Th><Th className="hidden lg:table-cell">Tujuan</Th><Th className="hidden md:table-cell">Kategori</Th></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6}><EmptyState icon={<Mail />} title={all.length ? "Tidak ada surat sesuai filter" : "Belum ada surat"} description={all.length ? "Ubah filter atau kata kunci." : "Surat di spreadsheet ikut tertarik saat sinkron, atau tambahkan surat baru."} action={<ButtonLink href="/admin/surat/new" size="sm">Tambah surat</ButtonLink>} /></td></tr>
              ) : rows.map((r, i) => (
                <RowLink key={r.id} href={`/admin/surat/${r.id}`} className={trClass}>
                  <IndexTd n={i + 1} />
                  <Td className="whitespace-nowrap font-mono text-[12.5px] text-foni-navy">{nomorSurat(r)}</Td>
                  <Td className="whitespace-nowrap">{r.tanggal ? formatTanggalId(r.tanggal) : r.tanggal_text || "–"}</Td>
                  <Td>
                    <div className="flex items-start gap-1.5"><span className="line-clamp-2 font-medium text-slate-900">{r.perihal}</span>{r.surat_files?.[0]?.count || r.link_url ? <Paperclip className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-label="Ada berkas" /> : null}</div>
                    {JENIS_SURAT[r.jenis] ? <div className="text-[11.5px] text-slate-400">{JENIS_SURAT[r.jenis]}</div> : null}
                  </Td>
                  <Td className="hidden lg:table-cell"><div className="line-clamp-2 text-[13px]">{[r.ditujukan, r.instansi].filter((x) => x && x !== "-").join(" · ") || "–"}</div></Td>
                  <Td className="hidden md:table-cell"><Badge tone={r.kategori === "internal" ? "info" : r.kategori === "eksternal" ? "success" : "neutral"}>{SURAT_KATEGORI[r.kategori].label.replace("Surat ", "")}</Badge></Td>
                </RowLink>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>
    </>
  );
}
