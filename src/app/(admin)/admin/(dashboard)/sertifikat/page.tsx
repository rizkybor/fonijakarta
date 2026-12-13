import type { Metadata } from "next";
import Link from "next/link";
import { Award, Download, ExternalLink, FileDown, History } from "lucide-react";
import PageHeader from "@/components/admin/PageHeader";
import FilterBar, { type FilterField } from "@/components/admin/FilterBar";
import { Badge, ButtonLink, EmptyState, IndexTd, Notice, Panel, Table, TableWrap, Td, Th, trClass } from "@/components/admin/ui";
import { createServerSupabase } from "@/lib/supabase/server";
import { certResultTime } from "@/lib/certTexts";
import { fmtDate, fmtDateTime } from "@/lib/datetime";
import { likePattern } from "@/lib/paging";
import { certFiltersFrom, certRowLabel, fetchCertEvents, fetchCertList, fetchDownloadStats, requireCertRegistry } from "./data";

export const metadata: Metadata = { title: "Daftar sertifikat" };

type SP = { q?: string; event?: string; status?: string; kind?: string; page?: string; tab?: string };
type DlRow = { id: number; event_id: string | null; codes: string[]; via: string; email: string | null; role: string | null; created_at: string; event: { title: string } | null };

const SIZE = 50;

export default async function SertifikatPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireCertRegistry();
  const sp = await searchParams;
  const tab = sp.tab === "unduhan" ? "unduhan" : "daftar";
  const p = Math.max(1, Number(sp.page) || 1);
  const events = await fetchCertEvents();
  const qs = (extra: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...extra })) if (v) u.set(k, v);
    const t = u.toString();
    return `/admin/sertifikat${t ? `?${t}` : ""}`;
  };
  const tabs = (
    <div className="mb-4 flex gap-1 border-b border-slate-200">
      {([["daftar", "Sertifikat", Award], ["unduhan", "Log unduhan", History]] as const).map(([k, l, Icon]) => (
        <Link key={k} href={k === "daftar" ? "/admin/sertifikat" : "/admin/sertifikat?tab=unduhan"}
          className={`-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-[13px] font-semibold ${tab === k ? "border-foni-navy text-foni-navy" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
          <Icon className="h-4 w-4" />{l}
        </Link>
      ))}
    </div>
  );
  const eventOptions = events.map((e) => ({ value: e.id, label: `${e.title}${e.date ? ` (${e.date})` : ""}` }));

  if (tab === "unduhan") {
    const supabase = await createServerSupabase();
    let q = supabase.from("certificate_downloads").select("*, event:events(title)", { count: "exact" }).order("id", { ascending: false }).range((p - 1) * SIZE, p * SIZE - 1);
    const term = sp.q?.trim().slice(0, 80);
    if (term) {
      const code = term.toUpperCase().replace(/[^A-Z0-9]/g, "");
      q = /^S[0-9A-F]{6,}$/.test(code) ? q.contains("codes", [code]) : q.ilike("email", likePattern(term));
    }
    if (sp.event && /^[0-9a-f-]{36}$/i.test(sp.event)) q = q.eq("event_id", sp.event);
    const { data, error, count } = await q;
    const rows = (data ?? []) as DlRow[];
    const pages = Math.max(1, Math.ceil((count ?? 0) / SIZE));
    const fields: FilterField[] = [
      { name: "q", label: "Cari email atau kode sertifikat", type: "search", placeholder: "Email atau kode sertifikat…" },
      { name: "event", label: "Event", type: "select", options: eventOptions },
    ];
    return (
      <>
        <PageHeader title="Daftar sertifikat" description={`Riwayat unduhan sertifikat: siapa, kapan, dan sertifikat apa. ${(count ?? 0).toLocaleString("id-ID")} catatan.`} />
        {tabs}
        {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {/certificate_downloads/.test(error.message) ? "jalankan migrasi 8100." : error.message}</Notice></div> : null}
        <Panel>
          <FilterBar fields={fields} />
          <TableWrap>
            <Table className="min-w-[760px]">
              <thead><tr><Th align="right">No</Th><Th>Waktu</Th><Th>Akun</Th><Th>Lewat</Th><Th>Event</Th><Th align="right">Jumlah</Th><Th>Kode</Th></tr></thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr><td colSpan={7}><EmptyState icon={<Download />} title="Belum ada unduhan" description="Setiap unduhan sertifikat (oleh pengelola atau klub) tercatat di sini." /></td></tr>
                ) : rows.map((r, i) => (
                  <tr key={r.id} className={trClass}>
                    <IndexTd n={(p - 1) * SIZE + i + 1} />
                    <Td className="whitespace-nowrap tabular-nums text-[12.5px] text-slate-500">{fmtDateTime(r.created_at, { seconds: true })}</Td>
                    <Td><span className="block max-w-[200px] truncate text-[12.5px] font-medium text-slate-800">{r.email ?? "–"}</span>{r.role ? <span className="block text-[11px] text-slate-400">{r.role}</span> : null}</Td>
                    <Td className="text-[12.5px]">{r.via === "klub" ? "Daftar event (klub)" : "Hasil & sertifikat"}</Td>
                    <Td><span className="block max-w-[260px] truncate text-[12.5px]">{r.event?.title ?? "–"}</span></Td>
                    <Td align="right" className="tabular-nums text-[12.5px]">{r.codes.length}</Td>
                    <Td><span className="block max-w-[260px] truncate font-mono text-[11.5px] text-slate-600" title={r.codes.join(", ")}>{r.codes.slice(0, 3).join(", ")}{r.codes.length > 3 ? ` +${r.codes.length - 3}` : ""}</span></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
          <Pager p={p} pages={pages} href={(n) => qs({ page: String(n) })} />
        </Panel>
      </>
    );
  }

  const f = certFiltersFrom(sp);
  const { rows, error, count } = await fetchCertList(f, (p - 1) * SIZE, p * SIZE - 1);
  const stats = await fetchDownloadStats(rows.map((r) => r.code));
  const fields: FilterField[] = [
    { name: "q", label: "Cari nama, asal, atau kode", type: "search", placeholder: "Nama, asal, atau kode…" },
    { name: "event", label: "Event", type: "select", options: eventOptions },
    { name: "kind", label: "Jenis", type: "select", options: [{ value: "winner", label: "Juara" }, { value: "participant", label: "Peserta" }] },
    { name: "status", label: "Status", type: "select", options: [{ value: "valid", label: "Sah" }, { value: "revoked", label: "Dicabut" }] },
  ];
  const exportHref = (() => { const u = new URLSearchParams(); for (const k of ["q", "event", "status", "kind"] as const) if (sp[k]) u.set(k, sp[k]!); const t = u.toString(); return `/admin/sertifikat/ekspor${t ? `?${t}` : ""}`; })();

  return (
    <>
      <PageHeader title="Daftar sertifikat" description={`Semua sertifikat yang pernah terbit, dengan isi seperti saat diterbitkan. ${count.toLocaleString("id-ID")} sertifikat.`}
        actions={<ButtonLink href={exportHref} variant="secondary"><FileDown className="h-4 w-4" /> Unduh Excel</ButtonLink>} />
      {tabs}
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {/certificate_registry/.test(error) ? "jalankan migrasi 8100." : error}</Notice></div> : null}
      <Panel>
        <FilterBar fields={fields} />
        <TableWrap>
          <Table className="min-w-[980px]">
            <thead><tr><Th align="right">No</Th><Th>Kode</Th><Th>Penerima</Th><Th>Sertifikat</Th><Th>Event</Th><Th>Terbit</Th><Th>Status</Th><Th>Diunduh</Th><Th /></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={9}><EmptyState icon={<Award />} title="Belum ada sertifikat" description="Sertifikat tercatat otomatis saat hasil event diterbitkan." /></td></tr>
              ) : rows.map((r, i) => {
                const time = certResultTime(null, r.result_time), dl = stats.get(r.code);
                return (
                  <tr key={r.code} className={trClass}>
                    <IndexTd n={(p - 1) * SIZE + i + 1} />
                    <Td><a href={`/sertifikat/${r.code}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-mono text-[12px] font-semibold text-foni-navy hover:underline">{r.code}<ExternalLink className="h-3 w-3" /></a></Td>
                    <Td><span className="block max-w-[220px] truncate text-[13px] font-medium text-slate-900">{r.name}</span><span className="block max-w-[220px] truncate text-[11.5px] text-slate-500">{r.origin ?? "–"}</span></Td>
                    <Td><span className="block whitespace-nowrap text-[12.5px] text-slate-800">{certRowLabel(r)}</span>{time ? <span className="block text-[11.5px] tabular-nums text-slate-500">Waktu {time}</span> : null}</Td>
                    <Td><span className="block max-w-[240px] truncate text-[12.5px]">{r.event_title}</span>{r.event_date ? <span className="block text-[11.5px] text-slate-400">{r.event_date}</span> : null}</Td>
                    <Td><span className="block whitespace-nowrap text-[12.5px] tabular-nums">{fmtDate(r.issued_at)}</span><span className="block max-w-[160px] truncate text-[11px] text-slate-400">{r.issued_by_email ?? "data awal"}</span></Td>
                    <Td>
                      {r.status === "valid" ? <Badge tone="success">Sah</Badge> : <Badge tone="danger">Dicabut</Badge>}
                      {r.status === "revoked" ? <span className="mt-0.5 block max-w-[200px] text-[11px] leading-snug text-slate-500">{r.revoked_at ? `${fmtDate(r.revoked_at)} · ` : ""}{r.revoked_reason ?? ""}{r.replaced_by ? <> → <a href={`/sertifikat/${r.replaced_by}`} target="_blank" rel="noopener" className="font-mono text-foni-navy hover:underline">{r.replaced_by}</a></> : null}</span> : null}
                    </Td>
                    <Td className="whitespace-nowrap text-[12.5px] text-slate-600">{dl ? <><b className="tabular-nums">{dl.n}×</b><span className="block text-[11px] text-slate-400">{fmtDateTime(dl.last)}</span></> : <span className="text-slate-400">Belum</span>}</Td>
                    <Td align="right">{r.status === "valid" && r.event_id && r.participant_id ? (
                      <a href={`/admin/peserta/${r.event_id}/sertifikat?pid=${r.participant_id}`} target="_blank" rel="noopener" title="Unduh PDF" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-foni-navy"><Download className="h-4 w-4" /></a>
                    ) : null}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
        <Pager p={p} pages={Math.max(1, Math.ceil(count / SIZE))} href={(n) => qs({ page: String(n) })} />
      </Panel>
    </>
  );
}

function Pager({ p, pages, href }: { p: number; pages: number; href: (n: number) => string }) {
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-[12.5px] text-slate-500">
      <span>Halaman {p} dari {pages}</span>
      <span className="flex gap-2">{p > 1 ? <a href={href(p - 1)} className="font-semibold text-foni-navy hover:underline">← Sebelumnya</a> : null}{p < pages ? <a href={href(p + 1)} className="font-semibold text-foni-navy hover:underline">Berikutnya →</a> : null}</span>
    </div>
  );
}
