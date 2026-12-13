import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Calendar, MapPin, Timer, XCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { certResultTime, certTexts, certTitleLine, isWinnerCert } from "@/lib/certTexts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Verifikasi sertifikat", robots: { index: false } };

type Cert = { code: string; name: string; origin: string | null; class: string | null; rank: number | null; result_time: string | null;
  certificate_mode: string; certificate_top: number; event_id: string; event_title: string; event_date: string | null; event_location: string | null; cert_texts?: unknown };

/** Verifikasi keaslian sertifikat event (QR di sertifikat). Hanya data yang tercetak di sertifikat. */
export default async function SertifikatPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const clean = decodeURIComponent(code).trim().toUpperCase().slice(0, 20);
  const { data } = /^[A-Z0-9]{6,20}$/.test(clean) ? await supabase.rpc("certificate_public", { p_code: clean }) : { data: null };
  const c = (Array.isArray(data) ? data[0] : null) as Cert | null;
  // Sebelum migrasi 8000 fungsi publik belum mengembalikan cert_texts → teks bawaan.
  const winner = c ? isWinnerCert(c.certificate_mode, c.certificate_top, c.rank) : false;
  const texts = certTexts(c?.cert_texts);

  return (
    <div className="pt-42 pb-24 min-h-screen bg-slate-50">
      <div className="max-w-xl mx-auto px-6">
        <div className="rounded-4xl border border-slate-200 bg-white p-8 text-center shadow-sm md:p-10">
          {c ? (
            <>
              <BadgeCheck className="mx-auto h-14 w-14 text-emerald-600" />
              <div className="mt-3 text-xs font-bold uppercase tracking-widest text-emerald-700">Sertifikat asli</div>
              <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-900 md:text-3xl">{c.name}</h1>
              {c.origin ? <p className="mt-1 text-sm text-slate-500">{c.origin}</p> : null}
              <p className="mt-5 text-lg font-bold text-foni-navy">{certTitleLine(texts, winner, c.rank, c.class)}</p>
              <Link href={`/events/${c.event_id}`} className="mt-2 block text-base font-semibold text-slate-800 hover:text-foni-navy hover:underline">{c.event_title}</Link>
              <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-slate-500">
                {c.event_date ? <span className="inline-flex items-center gap-1.5"><Calendar className="h-4 w-4" />{c.event_date}</span> : null}
                {c.event_location ? <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{c.event_location}</span> : null}
                {certResultTime(null, c.result_time) ? <span className="inline-flex items-center gap-1.5"><Timer className="h-4 w-4" />Waktu {certResultTime(null, c.result_time)}</span> : null}
              </div>
              <p className="mt-6 font-mono text-xs text-slate-400">No. {c.code}</p>
            </>
          ) : (
            <>
              <XCircle className="mx-auto h-14 w-14 text-red-500" />
              <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-900">Sertifikat tidak ditemukan</h1>
              <p className="mt-2 text-sm text-slate-500">Nomor <span className="font-mono">{clean || "-"}</span> tidak terdaftar, atau hasil event belum/tidak lagi diterbitkan panitia.</p>
            </>
          )}
          <p className="mt-6 text-xs text-slate-400">FONI Pengprov DKI Jakarta</p>
        </div>
      </div>
    </div>
  );
}
