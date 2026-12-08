"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { AlertTriangle, Check, CloudOff, Loader2, RefreshCw, ScanLine, Search, UserPlus, Undo2, Wallet, X } from "lucide-react";
import ParticipantForm from "@/components/admin/ParticipantForm";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { memberNote, normName, originLabel, rupiah, type CheckinRow, type ParticipantStatus } from "@/lib/participants";
import CheckinPayDialog, { type PayMethod } from "@/components/admin/CheckinPayDialog";
import type { CheckinPayResult } from "@/app/(admin)/admin/(dashboard)/peserta/actions";

const QrScanner = dynamic(() => import("@/components/admin/QrScanner"), { ssr: false });

type SetResult = { error?: string; status?: ParticipantStatus; checked_in_at?: string | null; already?: boolean };
type Pending = { id: string; status: "checked_in" | "registered"; at: string };
type Tab = "semua" | "belum" | "hadir" | "bayar";
type Side = "scan" | "add" | null;
export type OnsiteForm = Omit<ComponentProps<typeof ParticipantForm>, "inline" | "defaultKlubId" | "defaultName" | "cancelHref" | "initial" | "onsite">;

/** ≥ lg (1024px): panel samping di kanan; di bawahnya pemindai layar penuh & form dari bawah. */
const DESKTOP = "(min-width: 1024px)";
const subscribeMq = (cb: () => void) => { const m = window.matchMedia(DESKTOP); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
const useDesktop = () => useSyncExternalStore(subscribeMq, () => window.matchMedia(DESKTOP).matches, () => false);

const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) : "");

/**
 * Layar registrasi ulang (HP petugas). Data peserta dimuat sekali lalu dicari di perangkat (instan),
 * disegarkan berkala agar beberapa meja saling melihat. Bila sinyal putus, tanda hadir disimpan di perangkat
 * dan dikirim otomatis saat koneksi kembali.
 */
export default function CheckinBoard({ eventId, initial, loadError, loadRows, setStatus, added, payment = null, pay, header, addForm }: {
  eventId: string;
  initial: CheckinRow[];
  loadError?: string;
  loadRows: () => Promise<{ rows: CheckinRow[]; error?: string }>;
  setStatus: (pid: string, status: "checked_in" | "registered" | "no_show") => Promise<SetResult>;
  added?: string;
  /** Event berbayar: { onsite } (boleh bayar di tempat). null = gratis. */
  payment?: { onsite: boolean } | null;
  pay?: (pid: string, method: PayMethod, amount: number, checkin: boolean) => Promise<CheckinPayResult>;
  /** Judul halaman (ikut melebar saat panel samping terbuka). */
  header?: ReactNode;
  /** Daftar di tempat (hak kelola peserta); tanpa ini tombolnya disembunyikan. */
  addForm?: OnsiteForm;
}) {
  const canAdd = Boolean(addForm);
  const ask = useConfirm();
  const storeKey = `foni-checkin-queue:${eventId}`;
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("semua");
  const [queue, setQueue] = useState<Pending[]>([]);
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [flash, setFlash] = useState<{ id?: string; tone: "ok" | "warn" | "err"; text: string } | null>(added ? { tone: "ok", text: `${added} ditambahkan dan langsung tercatat hadir.` } : null);
  const [offline, setOffline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncErr, setSyncErr] = useState(loadError ?? null);
  const [side, setSide] = useState<Side>(null);
  const scanning = side === "scan";
  const desktop = useDesktop();
  const [formKey, setFormKey] = useState(0);
  const [addName, setAddName] = useState("");
  const [lastKlub, setLastKlub] = useState("");
  const [payFor, setPayFor] = useState<CheckinRow | null>(null);
  const [paying, setPaying] = useState(false);
  const isPaidEvent = Boolean(payment);
  const unpaid = (r: CheckinRow) => isPaidEvent && r.payment_status === "unpaid";
  const searchRef = useRef<HTMLInputElement>(null);
  const queueRef = useRef<Pending[]>([]);

  const saveQueue = useCallback((next: Pending[]) => {
    queueRef.current = next; setQueue(next);
    try { if (next.length) localStorage.setItem(storeKey, JSON.stringify(next)); else localStorage.removeItem(storeKey); } catch { /* penyimpanan perangkat penuh/dinonaktifkan */ }
  }, [storeKey]);

  const applyLocal = useCallback((id: string, status: ParticipantStatus, at: string | null) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status, checked_in_at: at } : r))), []);

  /** Kirim antrean tanda hadir yang tertunda (sinyal putus). */
  const flush = useCallback(async () => {
    const items = queueRef.current;
    if (!items.length) return;
    const left: Pending[] = [];
    for (const it of items) {
      try {
        const r = await setStatus(it.id, it.status);
        if (r.error) setFlash({ id: it.id, tone: "err", text: r.error });
        else if (r.status) applyLocal(it.id, r.status, r.checked_in_at ?? null);
      } catch { left.push(it); }
    }
    saveQueue(left);
    setOffline(left.length > 0);
  }, [setStatus, applyLocal, saveQueue]);

  const refresh = useCallback(async (): Promise<CheckinRow[] | null> => {
    setSyncing(true);
    try {
      const r = await loadRows();
      if (r.error) { setSyncErr(r.error); return null; }
      setSyncErr(null); setOffline(false);
      const pend = new Map(queueRef.current.map((p) => [p.id, p]));
      const next = r.rows.map((x) => { const p = pend.get(x.id); return p ? { ...x, status: p.status, checked_in_at: p.status === "checked_in" ? p.at : null } : x; });
      setRows(next);
      return next;
    } catch { setOffline(true); return null; } finally { setSyncing(false); }
  }, [loadRows]);

  // Pulihkan antrean dari perangkat, lalu sinkron berkala (15 dtk) + saat koneksi kembali.
  useEffect(() => {
    const tick = () => { void flush().then(() => refresh()); };
    // Antrean tersimpan (mis. halaman dimuat ulang saat offline): tampilkan lalu langsung coba kirim.
    const restore = setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(storeKey) ?? "[]") as Pending[];
        if (Array.isArray(saved) && saved.length) {
          queueRef.current = saved; setQueue(saved);
          for (const p of saved) applyLocal(p.id, p.status, p.status === "checked_in" ? p.at : null);
          tick();
        }
      } catch { /* abaikan */ }
    }, 0);
    const t = setInterval(tick, 15_000);
    window.addEventListener("online", tick);
    return () => { clearTimeout(restore); clearInterval(t); window.removeEventListener("online", tick); };
  }, [storeKey, flush, refresh, applyLocal]);

  const mark = async (r: CheckinRow, status: "checked_in" | "registered", fromScan = false) => {
    const at = new Date().toISOString();
    const prev = { status: r.status, at: r.checked_in_at };
    applyLocal(r.id, status, status === "checked_in" ? at : null);
    setBusy((b) => new Set(b).add(r.id));
    try {
      const res = await setStatus(r.id, status);
      if (res.error) { applyLocal(r.id, prev.status, prev.at); setFlash({ id: r.id, tone: "err", text: res.error }); }
      else {
        applyLocal(r.id, res.status ?? status, res.checked_in_at ?? null);
        setFlash(res.already
          ? { id: r.id, tone: "warn", text: `${r.name} sudah tercatat hadir pukul ${time(res.checked_in_at ?? null)} (meja lain).` }
          : status === "checked_in" ? { id: r.id, tone: "ok", text: `${r.name}${r.class ? ` · ${r.class}` : ""}${r.bib ? ` · No. ${r.bib}` : ""} hadir.` } : { id: r.id, tone: "warn", text: `Tanda hadir ${r.name} dibatalkan.` });
        if (status === "checked_in" && !fromScan) { setQ(""); searchRef.current?.focus(); }
      }
    } catch {
      // Sinyal putus: simpan di perangkat, kirim nanti.
      saveQueue([...queueRef.current.filter((p) => p.id !== r.id), { id: r.id, status, at }]);
      setOffline(true);
      setFlash({ id: r.id, tone: "warn", text: `${r.name} dicatat di perangkat (belum tersinkron). Akan dikirim otomatis saat sinyal kembali.` });
      if (status === "checked_in" && !fromScan) { setQ(""); searchRef.current?.focus(); }
    } finally {
      setBusy((b) => { const n = new Set(b); n.delete(r.id); return n; });
    }
  };

  /** Tombol Hadir / hasil scan: event berbayar & belum lunas → dialog pembayaran dulu. */
  const attend = (r: CheckinRow, fromScan = false) => {
    if (unpaid(r)) { setFlash({ id: r.id, tone: "warn", text: `${r.name} belum bayar (${rupiah(r.amount_due)}).` }); setPayFor(r); return; }
    void mark(r, "checked_in", fromScan);
  };

  const openAdd = (name = "") => {
    setAddName(name); setFormKey((k) => k + 1); setSide("add");
  };
  /** Daftar di tempat tersimpan: muat ulang daftar, sorot peserta baru, kosongkan form bila "tambah lagi". */
  const onAdded = async (name: string, again: boolean, klubId: string) => {
    setFlash({ tone: "ok", text: `${name} ditambahkan dan langsung tercatat hadir.` });
    setQ("");
    if (again) { setLastKlub(klubId); setAddName(""); setFormKey((k) => k + 1); } else setSide(null);
    const next = await refresh();
    const row = next?.filter((r) => r.name === name && r.status === "checked_in").sort((a, b) => (b.checked_in_at ?? "").localeCompare(a.checked_in_at ?? ""))[0];
    if (row) setFlash({ id: row.id, tone: "ok", text: `${name}${row.class ? ` · ${row.class}` : ""} ditambahkan dan langsung tercatat hadir.` });
  };

  const doPay = async (r: CheckinRow, method: PayMethod, amount: number) => {
    if (!pay) return;
    setPaying(true);
    try {
      const res = await pay(r.id, method, amount, true);
      if (res.error) { setFlash({ id: r.id, tone: "err", text: res.error }); return; }
      setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, status: res.status ?? x.status, checked_in_at: res.checked_in_at ?? x.checked_in_at, payment_status: res.payment_status ?? x.payment_status, paid_amount: res.paid_amount ?? x.paid_amount, payment_method: method } : x)));
      setFlash(res.already
        ? { id: r.id, tone: "warn", text: `${r.name} sudah tercatat lunas sebelumnya (meja lain); pembayaran tidak dicatat dua kali.` }
        : { id: r.id, tone: "ok", text: `${r.name} lunas ${rupiah(res.paid_amount ?? amount)} dan hadir.` });
      setPayFor(null);
      if (!scanning) { setQ(""); searchRef.current?.focus(); }
    } catch {
      setFlash({ id: r.id, tone: "err", text: "Pembayaran butuh koneksi internet. Coba lagi saat sinyal ada, atau pilih Tandai hadir, bayar menyusul." });
    } finally { setPaying(false); }
  };

  /** Hasil pindai QR tiket: cari kode tiket lalu langsung tandai hadir. */
  const onScan = (raw: string) => {
    // QR kartu FIDI berisi tautan .../verifikasi/<nomor FIDI>; QR tiket berisi kode tiket saja.
    const fidi = raw.match(/\/verifikasi\/([^/?#\s]+)/i);
    let code = raw.trim();
    try { code = decodeURIComponent(fidi ? fidi[1] : code.replace(/[?#].*$/, "").replace(/^.*[:/=]/, "")); } catch { /* biarkan apa adanya */ }
    code = code.trim().toUpperCase();
    const isFidi = Boolean(fidi) || code.startsWith("FIDI-");
    const r = rows.find((x) => (isFidi ? (x.member_no ?? "").toUpperCase() === code : x.ticket_code.toUpperCase() === code));
    const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* tidak didukung */ } };
    if (!r) {
      buzz([90, 60, 90]);
      setFlash({ tone: "err", text: isFidi ? `Pemegang kartu ${code.slice(0, 24)} tidak terdaftar sebagai peserta event ini.` : `Kode ${code.slice(0, 20)} tidak terdaftar di event ini.` });
      return;
    }
    if (r.status === "cancelled") { buzz([90, 60, 90]); setFlash({ id: r.id, tone: "err", text: `${r.name} berstatus Batal.` }); return; }
    if (r.status === "checked_in") { buzz(60); setFlash({ id: r.id, tone: "warn", text: `${r.name} sudah hadir sejak ${time(r.checked_in_at)}.` }); return; }
    buzz(unpaid(r) ? [60, 40, 60] : 120);
    attend(r, true);
  };

  const active = rows.filter((r) => r.status !== "cancelled");
  const hadir = active.filter((r) => r.status === "checked_in").length;
  const unpaidCount = isPaidEvent ? active.filter((r) => r.payment_status === "unpaid").length : 0;
  const pendingIds = useMemo(() => new Set(queue.map((p) => p.id)), [queue]);
  /** Nomor urut tetap dari urutan data (tidak berubah saat dicari/difilter). */
  const seq = useMemo(() => new Map(rows.map((r, i) => [r.id, i + 1])), [rows]);

  const shown = useMemo(() => {
    const n = normName(q);
    const list = rows.filter((r) => (tab === "semua" ? true : tab === "hadir" ? r.status === "checked_in" : tab === "bayar" ? r.status !== "cancelled" && r.payment_status === "unpaid" : r.status !== "checked_in" && r.status !== "cancelled"));
    if (!n) return list;
    const hay = (r: CheckinRow) => normName(`${r.name} ${r.bib ?? ""} ${r.klub_name ?? ""} ${r.origin_name ?? ""} ${r.ticket_code} ${r.member_no ?? ""}`);
    const exact = (r: CheckinRow) => (r.bib && r.bib.toLowerCase() === q.trim().toLowerCase()) || r.ticket_code.toLowerCase() === q.trim().toLowerCase() || (r.member_no ?? "").toLowerCase() === q.trim().toLowerCase();
    return list.filter((r) => exact(r) || hay(r).includes(n))
      .sort((a, b) => Number(exact(b)) - Number(exact(a)) || Number(normName(b.name).startsWith(n)) - Number(normName(a.name).startsWith(n)) || a.name.localeCompare(b.name, "id"));
  }, [rows, q, tab]);
  const LIMIT = 80;

  const split = desktop && side !== null;
  const onsiteForm = addForm ? (
    <ParticipantForm key={formKey} {...addForm} onsite cancelHref="#" defaultName={addName || undefined} defaultKlubId={lastKlub || undefined}
      inline={{ onSaved: (n, again, k) => void onAdded(n, again, k), onCancel: () => setSide(null) }} />
  ) : null;

  return (
    <div className={cn("mx-auto transition-[max-width] duration-200", split ? "max-w-6xl" : "max-w-3xl")}>
      {header}
      <div className={cn(split && "grid items-start gap-5", split && (scanning ? "grid-cols-[minmax(0,1fr)_minmax(420px,520px)]" : "grid-cols-[minmax(0,1fr)_minmax(360px,420px)]"))}>
      <div className="min-w-0">
      {scanning && !desktop ? <QrScanner onCode={onScan} onClose={() => setSide(null)} feedback={flash} /> : null}
      {payFor ? (
        <CheckinPayDialog row={payFor} onsite={Boolean(payment?.onsite)} busy={paying}
          onPay={(m, a) => void doPay(payFor, m, a)}
          onLater={() => { const r = payFor; setPayFor(null); if (r.status !== "checked_in") void mark(r, "checked_in", scanning); }}
          onClose={() => setPayFor(null)} />
      ) : null}
      {/* Kepala lengket: progres + pencarian */}
      <div className="sticky top-0 z-20 -mx-4 space-y-3 border-b border-slate-200 bg-slate-50/95 px-4 pb-3 pt-2 backdrop-blur sm:mx-0 sm:rounded-b-xl sm:border-x">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-display text-[26px] leading-none text-foni-navy tabular-nums">{hadir}<span className="text-[16px] text-slate-400"> / {active.length} hadir</span></div>
            {isPaidEvent ? <div className="mt-1 text-[11.5px] font-medium text-slate-500">{active.length - unpaidCount} lunas/dibebaskan · <span className={unpaidCount ? "text-red-600" : ""}>{unpaidCount} belum bayar</span></div> : null}
            <div className="mt-1.5 h-1.5 w-44 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-emerald-500 transition-[width]" style={{ width: `${active.length ? (hadir / active.length) * 100 : 0}%` }} /></div>
          </div>
          <div className="flex items-center gap-1.5">
            {offline || queue.length ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-800"><CloudOff className="h-3.5 w-3.5" />{queue.length ? `${queue.length} belum tersinkron` : "Offline"}</span>
            ) : null}
            <button type="button" onClick={() => void flush().then(() => refresh())} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-foni-navy" title="Segarkan" aria-label="Segarkan data">
              <RefreshCw className={cn("h-4 w-4", syncing && "animate-spin")} />
            </button>
            <button type="button" aria-pressed={scanning} onClick={() => { setFlash(null); setSide(scanning ? null : "scan"); }}
              className={cn("inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold text-white", scanning ? "bg-emerald-800 ring-2 ring-emerald-300" : "bg-emerald-600 hover:bg-emerald-700")}><ScanLine className="h-4 w-4" /> Scan QR</button>
            {canAdd ? (
              <button type="button" aria-pressed={side === "add"} onClick={() => (side === "add" ? setSide(null) : openAdd())}
                className={cn("inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold text-white", side === "add" ? "bg-foni-navy/80 ring-2 ring-foni-orange/60" : "bg-foni-navy hover:bg-foni-navy/90")}>
                <UserPlus className="h-4 w-4" /><span className="hidden sm:inline">Daftar di tempat</span>
              </button>
            ) : null}
          </div>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input ref={searchRef} autoFocus value={q} onChange={(e) => setQ(e.target.value)} inputMode="search" enterKeyHint="search"
            placeholder="Cari nama, nomor dada, klub, no. FIDI, atau kode tiket…" aria-label="Cari peserta"
            className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 text-[16px] text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-foni-navy focus:outline-none focus:ring-2 focus:ring-foni-navy/15" />
          {q ? <button type="button" onClick={() => { setQ(""); searchRef.current?.focus(); }} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-slate-400 hover:bg-slate-100" aria-label="Hapus pencarian"><X className="h-4 w-4" /></button> : null}
        </div>
        <div className="flex gap-1.5 overflow-x-auto" role="tablist">
          {([["semua", `Semua · ${rows.length}`], ["belum", `Belum hadir · ${active.length - hadir}`], ["hadir", `Hadir · ${hadir}`], ...(isPaidEvent ? [["bayar", `Belum bayar · ${unpaidCount}`]] : [])] as [Tab, string][]).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cn("shrink-0 rounded-full px-3 py-1.5 text-[12.5px] font-semibold", tab === k ? "bg-foni-navy text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-300")}>{l}</button>
          ))}
        </div>
        {flash ? (
          <div role="status" className={cn("flex items-start gap-2 rounded-lg px-3 py-2 text-[13px] font-medium",
            flash.tone === "ok" ? "bg-emerald-50 text-emerald-800" : flash.tone === "warn" ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700")}>
            {flash.tone === "ok" ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
            <span className="flex-1">{flash.text}</span>
            <button type="button" onClick={() => setFlash(null)} aria-label="Tutup" className="text-current/60"><X className="h-4 w-4" /></button>
          </div>
        ) : null}
        {syncErr ? <div className="rounded-lg bg-red-50 px-3 py-2 text-[12.5px] text-red-700">{syncErr}</div> : null}
      </div>

      {/* Hasil */}
      <ul className="mt-3 space-y-2 pb-10">
        {shown.length === 0 ? (
          <li className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-[13.5px] text-slate-500">
            {q ? <>Tidak ada peserta cocok dengan &quot;{q}&quot;.{canAdd ? <> Belum terdaftar? <button type="button" onClick={() => openAdd(q.trim())} className="font-semibold text-foni-navy underline">Daftar di tempat</button>.</> : null}</> : tab === "hadir" ? "Belum ada peserta yang hadir." : "Tidak ada peserta."}
          </li>
        ) : shown.slice(0, LIMIT).map((r) => {
          const note = memberNote({ klub_name: r.klub_name, has_athlete: r.has_athlete, has_fidi: r.has_fidi });
          const isIn = r.status === "checked_in", isBusy = busy.has(r.id), isPending = pendingIds.has(r.id);
          return (
            <li key={r.id} className={cn("flex items-center gap-3 rounded-xl border bg-white p-3 shadow-[0_1px_2px_rgba(8,8,89,0.04)]",
              isIn ? "border-emerald-200 bg-emerald-50/40" : r.status === "cancelled" ? "opacity-60" : "border-slate-200",
              flash?.id === r.id && "ring-2 ring-foni-orange/50")}>
              <span className="w-7 shrink-0 text-right text-[12px] font-semibold tabular-nums text-slate-400" title="Nomor urut">{seq.get(r.id)}.</span>
              <div className="grid h-12 w-14 shrink-0 place-items-center rounded-lg bg-slate-100 text-center">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">No.</span>
                <span className="-mt-1 text-[15px] font-black tabular-nums text-slate-800">{r.bib ?? "–"}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-bold text-slate-900">{r.name}</div>
                <div className="truncate text-[12.5px] text-slate-500">
                  <span className="font-semibold text-foni-navy">{r.class ?? "–"}</span> · {originLabel({ klub_name: r.klub_name, origin_type: r.origin_type, origin_name: r.origin_name })}
                </div>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  {note ? <span className={cn("rounded px-1.5 py-0.5 text-[10.5px] font-semibold", note.key === "unregistered" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600")}>{note.label}</span> : null}
                  {r.notes ? <span className="max-w-full truncate rounded bg-sky-50 px-1.5 py-0.5 text-[10.5px] font-medium text-sky-800" title={r.notes}>{r.notes}</span> : null}
                  {isPaidEvent && r.payment_status ? (
                    <span className={cn("rounded px-1.5 py-0.5 text-[10.5px] font-semibold",
                      r.payment_status === "paid" ? "bg-emerald-100 text-emerald-800" : r.payment_status === "waived" ? "bg-slate-100 text-slate-600" : "bg-red-100 text-red-700")}>
                      {r.payment_status === "paid" ? `Lunas ${rupiah(r.paid_amount)}` : r.payment_status === "waived" ? "Dibebaskan" : `Belum bayar ${rupiah(r.amount_due)}`}
                    </span>
                  ) : null}
                  {isPending ? <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800">Belum tersinkron</span> : null}
                </div>
              </div>
              {r.status === "cancelled" ? (
                <span className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-[12px] font-semibold text-slate-500">Batal</span>
              ) : isIn ? (
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-[13px] font-bold text-white"><Check className="h-4 w-4" /> {time(r.checked_in_at) || "Hadir"}</span>
                  {unpaid(r) && payment?.onsite ? (
                    <button type="button" onClick={() => setPayFor(r)} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-red-600 hover:underline"><Wallet className="h-3 w-3" /> Terima bayar</button>
                  ) : null}
                  <button type="button" disabled={isBusy} className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-400 hover:text-red-600"
                    onClick={async () => { if (await ask({ title: "Batalkan tanda hadir?", description: `${r.name} kembali berstatus belum hadir.`, confirmLabel: "Batalkan hadir" })) void mark(r, "registered"); }}>
                    <Undo2 className="h-3 w-3" /> Batalkan
                  </button>
                </div>
              ) : (
                <button type="button" disabled={isBusy} onClick={() => attend(r)}
                  className={cn("inline-flex h-12 shrink-0 items-center gap-1.5 rounded-xl px-4 text-[14px] font-bold text-white shadow-sm transition-colors active:scale-[0.98] disabled:opacity-60",
                    unpaid(r) ? "bg-foni-navy hover:bg-foni-navy/90" : "bg-emerald-600 hover:bg-emerald-700")}>
                  {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : unpaid(r) ? <Wallet className="h-5 w-5" /> : <Check className="h-5 w-5" />} {unpaid(r) ? "Bayar" : "Hadir"}
                </button>
              )}
            </li>
          );
        })}
        {shown.length > LIMIT ? <li className="py-2 text-center text-[12.5px] text-slate-400">Menampilkan {LIMIT} dari {shown.length}. Ketik nama untuk mempersempit.</li> : null}
      </ul>
      </div>

      {/* Panel kanan (desktop): pemindai QR atau daftar di tempat, daftar tetap terlihat di kiri. */}
      {split ? (
        <aside className="sticky top-[4.5rem] max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain rounded-xl">
          {scanning ? (
            <div className="space-y-2">
              <QrScanner variant="panel" onCode={onScan} onClose={() => setSide(null)} feedback={flash} />
              <p className="px-1 text-[12px] text-slate-500">Hasil pindai langsung tercatat di daftar sebelah kiri. Peserta belum bayar akan dimintai pembayaran dulu.</p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-sm">
              <PanelHead title="Daftar di tempat" onClose={() => setSide(null)} />
              {onsiteForm}
            </div>
          )}
        </aside>
      ) : null}
      </div>

      {/* HP/tablet: form daftar di tempat sebagai lembar dari bawah. */}
      {side === "add" && !desktop ? (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Daftar di tempat">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setSide(null)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[94dvh] flex-col overflow-y-auto overscroll-contain rounded-t-2xl bg-slate-50 shadow-2xl">
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur">
              <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-slate-300" aria-hidden />
              <PanelHead title="Daftar di tempat" onClose={() => setSide(null)} />
            </div>
            {onsiteForm}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PanelHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
      <div>
        <h2 className="text-[14.5px] font-semibold text-slate-900">{title}</h2>
        <p className="text-[11.5px] text-slate-500">Peserta langsung tercatat hadir setelah disimpan.</p>
      </div>
      <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100" aria-label="Tutup"><X className="h-4 w-4" /></button>
    </div>
  );
}
