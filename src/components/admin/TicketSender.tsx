"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Download, Loader2, Mail, XCircle } from "lucide-react";
import { Button, Notice, Table, TableWrap, Td, Th, buttonClass } from "@/components/admin/ui";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import type { SendTicketResult } from "@/app/(admin)/admin/(dashboard)/peserta/ticketActions";

export type TicketRowView = {
  key: string; klub_id: string | null; name: string; region: string | null; emails: string[];
  total: number; tickets: number; sent: number; lastSent: string | null; lastTo: string | null; unreg: number;
};
type RowState = { state: "sending" } | { state: "ok"; text: string } | { state: "err"; text: string };

const fmt = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

export default function TicketSender({ eventId, rows, configured, send }: {
  eventId: string;
  rows: TicketRowView[];
  configured: boolean;
  send: (klubId: string, onlyUnsent: boolean) => Promise<SendTicketResult>;
}) {
  const router = useRouter();
  const ask = useConfirm();
  const sendable = rows.filter((r) => r.klub_id && r.emails.length);
  const [onlyUnsent, setOnlyUnsent] = useState(true);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(sendable.filter((r) => r.sent < r.total).map((r) => r.key)));
  const [status, setStatus] = useState<Record<string, RowState>>({});
  const [running, setRunning] = useState(false);

  const toggle = (k: string) => setPicked((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const targets = sendable.filter((r) => picked.has(r.key) && (!onlyUnsent || r.sent < r.total));
  const people = targets.reduce((n, r) => n + (onlyUnsent ? r.total - r.sent : r.total), 0);

  const run = async () => {
    if (!targets.length) return;
    const ok = await ask({
      title: `Kirim email ke ${targets.length} klub?`,
      description: `Daftar ${people} peserta dikirim lewat email FONI DKI Jakarta ke email klub masing-masing. Peserta tanpa kartu FIDI mendapat tiket ber-QR (PDF terlampir).`,
      confirmLabel: "Kirim sekarang",
    });
    if (!ok) return;
    setRunning(true);
    for (const r of targets) {
      setStatus((s) => ({ ...s, [r.key]: { state: "sending" } }));
      let res: SendTicketResult;
      try { res = await send(r.klub_id!, onlyUnsent); } catch { res = { error: "Koneksi terputus." }; }
      setStatus((s) => ({
        ...s,
        [r.key]: res.error ? { state: "err", text: res.error } : res.skipped ? { state: "ok", text: res.skipped } : { state: "ok", text: `${res.sent} tiket terkirim ke ${res.to?.join(", ")}` },
      }));
    }
    setRunning(false);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {!configured ? (
        <Notice tone="warning">
          Pengiriman email belum aktif. Tambahkan <b>GMAIL_USER</b> (fonijakarta@gmail.com) dan <b>GMAIL_APP_PASSWORD</b> (App Password Google) di Vercel → Settings → Environment Variables, lalu deploy ulang.
          Sementara itu tiket tetap bisa diunduh sebagai PDF dan dikirim manual.
        </Notice>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-4 text-[13px]">
          <label className="inline-flex items-center gap-2"><input type="radio" checked={onlyUnsent} onChange={() => setOnlyUnsent(true)} /> Hanya peserta yang belum dikirimi</label>
          <label className="inline-flex items-center gap-2"><input type="radio" checked={!onlyUnsent} onChange={() => setOnlyUnsent(false)} /> Kirim ulang semua peserta</label>
        </div>
        <div className="flex items-center gap-2">
          <a href={`/admin/peserta/${eventId}/tiket/pdf?g=semua`} className={buttonClass("secondary", "md")}><Download className="h-4 w-4" /> PDF semua tiket (tanpa FIDI)</a>
          <Button type="button" disabled={!configured || running || !targets.length} onClick={() => void run()}>
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Kirim ke {targets.length} klub ({people} peserta)
          </Button>
        </div>
      </div>

      <TableWrap>
        <Table className="min-w-[820px]">
          <thead>
            <tr>
              <Th className="w-8">
                <input type="checkbox" aria-label="Pilih semua" checked={sendable.length > 0 && sendable.every((r) => picked.has(r.key))}
                  onChange={(e) => setPicked(e.target.checked ? new Set(sendable.map((r) => r.key)) : new Set())} />
              </Th>
              <Th>Klub / asal</Th>
              <Th>Email tujuan</Th>
              <Th align="right">Peserta</Th>
              <Th>Registrasi ulang</Th>
              <Th>Terkirim</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const st = status[r.key];
              const can = Boolean(r.klub_id && r.emails.length);
              return (
                <tr key={r.key} className="border-t border-slate-100 align-top">
                  <Td>{can ? <input type="checkbox" checked={picked.has(r.key)} onChange={() => toggle(r.key)} aria-label={`Pilih ${r.name}`} /> : null}</Td>
                  <Td>
                    <div className="font-medium text-slate-900">{r.name}</div>
                    <div className="text-[11.5px] text-slate-400">{r.region ?? "Sekolah, instansi, komunitas, perorangan"}{r.unreg ? <span className="text-amber-700"> · {r.unreg} belum terdaftar atlet</span> : null}</div>
                    {st ? (
                      <div className={`mt-1 flex items-start gap-1 text-[12px] ${st.state === "err" ? "text-red-600" : st.state === "ok" ? "text-emerald-700" : "text-slate-500"}`}>
                        {st.state === "sending" ? <Loader2 className="mt-0.5 h-3.5 w-3.5 animate-spin" /> : st.state === "ok" ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5" /> : <XCircle className="mt-0.5 h-3.5 w-3.5" />}
                        <span>{st.state === "sending" ? "Mengirim…" : st.text}</span>
                      </div>
                    ) : null}
                  </Td>
                  <Td className="text-[12.5px]">
                    {r.klub_id
                      ? r.emails.length ? r.emails.map((e) => <div key={e} className="text-slate-700">{e}</div>) : <span className="text-amber-700">Belum ada email klub / akun klub</span>
                      : <span className="text-slate-400">Tanpa email: unduh PDF lalu kirim manual</span>}
                  </Td>
                  <Td align="right" className="tabular-nums">{r.total}</Td>
                  <Td className="whitespace-nowrap text-[12.5px]">
                    {r.total - r.tickets ? <div className="text-slate-700">{r.total - r.tickets} kartu FIDI</div> : null}
                    {r.tickets ? <div className="font-medium text-foni-navy">{r.tickets} tiket</div> : null}
                  </Td>
                  <Td className="text-[12.5px]">
                    {r.sent ? (
                      <>
                        <div className={r.sent < r.total ? "text-amber-700" : "text-emerald-700"}>{r.sent}/{r.total} peserta</div>
                        {r.lastSent ? <div className="text-[11px] text-slate-400">{fmt(r.lastSent)}{r.lastTo ? ` · ${r.lastTo}` : ""}</div> : null}
                      </>
                    ) : <span className="text-slate-400">Belum</span>}
                  </Td>
                  <Td align="right">
                    {r.tickets ? <a href={`/admin/peserta/${eventId}/tiket/pdf?g=${encodeURIComponent(r.key)}`} className={buttonClass("ghost", "sm")}><Download className="h-3.5 w-3.5" /> Tiket</a> : null}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </TableWrap>
    </div>
  );
}
