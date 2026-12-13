import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, BadgeCheck, Calendar, MapPin, Timer, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { certResultTime, certTexts, certTitleLine } from "@/lib/certTexts";
import { fmtDate } from "@/lib/datetime";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Verifikasi sertifikat", robots: { index: false } };

/** Data dari register sertifikat (migrasi 8100): isi seperti saat diterbitkan + status. */
type Cert = {
  code: string; name: string; origin: string | null; class: string | null; rank: number | null; result_time: string | null; kind: "winner" | "participant";
  status: "valid" | "revoked"; revoked_at: string | null; revoked_reason: string | null; replaced_by: string | null; issued_at: string;
  event_id: string | null; event_title: string; event_date: string | null; event_location: string | null; published: boolean; cert_texts?: unknown;
};

/** Verifikasi keaslian sertifikat event (QR di sertifikat). Hanya data yang tercetak di sertifikat. */
export default async function SertifikatPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const clean = decodeURIComponent(code).trim().toUpperCase().slice(0, 20);
  const { data } = /^[A-Z0-9]{6,20}$/.test(clean) ? await supabase.rpc("certificate_public", { p_code: clean }) : { data: null };
  const c = (Array.isArray(data) ? data[0] : null) as Cert | null;
  const texts = certTexts(c?.cert_texts);
  const state = !c ? "missing" : c.status === "revoked" ? "revoked" : c.published ? "valid" : "review";
  const time = c ? certResultTime(null, c.result_time) : null;

  const details = c ? (
    <>
      <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-900 md:text-3xl">{c.name}</h1>
      {c.origin ? <p className="mt-1 text-sm text-slate-500">{c.origin}</p> : null}
      <p className="mt-5 text-lg font-bold text-foni-navy">{certTitleLine(texts, c.kind === "winner", c.rank, c.class)}</p>
      {c.event_id ? (
        <Link href={`/events/${c.event_id}`} className="mt-2 block text-base font-semibold text-slate-800 hover:text-foni-navy hover:underline">{c.event_title}</Link>
      ) : <p className="mt-2 text-base font-semibold text-slate-800">{c.event_title}</p>}
      <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-slate-500">
        {c.event_date ? <span className="inline-flex items-center gap-1.5"><Calendar className="h-4 w-4" />{c.event_date}</span> : null}
        {c.event_location ? <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{c.event_location}</span> : null}
        {time ? <span className="inline-flex items-center gap-1.5"><Timer className="h-4 w-4" />Waktu {time}</span> : null}
      </div>
      <p className="mt-6 font-mono text-xs text-slate-400">No. {c.code} · diterbitkan {fmtDate(c.issued_at, "long")}</p>
    </>
  ) : null;

  return (
    <div className="pt-42 pb-24 min-h-screen bg-slate-50">
      <div className="max-w-xl mx-auto px-6">
        <div className="rounded-4xl border border-slate-200 bg-white p-8 text-center shadow-sm md:p-10">
          {state === "valid" ? (
            <>
              <BadgeCheck className="mx-auto h-14 w-14 text-emerald-600" />
              <div className="mt-3 text-xs font-bold uppercase tracking-widest text-emerald-700">Sertifikat asli</div>
              {details}
            </>
          ) : state === "review" ? (
            <>
              <AlertTriangle className="mx-auto h-14 w-14 text-amber-500" />
              <div className="mt-3 text-xs font-bold uppercase tracking-widest text-amber-700">Hasil sedang ditinjau ulang</div>
              <p className="mt-2 text-sm text-slate-500">Sertifikat ini tercatat, tetapi hasil event sedang ditinjau ulang panitia. Keabsahannya dapat dipastikan setelah hasil diterbitkan kembali.</p>
              {details}
            </>
          ) : state === "revoked" && c ? (
            <>
              <XCircle className="mx-auto h-14 w-14 text-red-500" />
              <div className="mt-3 text-xs font-bold uppercase tracking-widest text-red-700">Sertifikat tidak berlaku</div>
              <p className="mt-2 text-sm text-slate-500">
                Dicabut{c.revoked_at ? ` pada ${fmtDate(c.revoked_at, "long")}` : ""}{c.revoked_reason ? `: ${c.revoked_reason}` : ""}.
                {c.replaced_by ? <> Sertifikat pengganti: <Link href={`/sertifikat/${c.replaced_by}`} className="font-mono font-semibold text-foni-navy hover:underline">{c.replaced_by}</Link>.</> : null}
              </p>
              <div className="opacity-60">{details}</div>
            </>
          ) : (
            <>
              <XCircle className="mx-auto h-14 w-14 text-red-500" />
              <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-900">Sertifikat tidak ditemukan</h1>
              <p className="mt-2 text-sm text-slate-500">Nomor <span className="font-mono">{clean || "-"}</span> tidak terdaftar sebagai sertifikat FONI DKI Jakarta.</p>
            </>
          )}
          <p className="mt-6 text-xs text-slate-400">FONI Pengprov DKI Jakarta</p>
        </div>
      </div>
    </div>
  );
}
