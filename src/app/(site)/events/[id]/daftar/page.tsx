import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, MapPin } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { openClasses } from "@/lib/eventClasses";
import { PROOF_ACCEPT_ATTR } from "@/lib/registrationProof";
import PublicRegisterForm from "./PublicRegisterForm";
import FidiRegisterForm from "./FidiRegisterForm";
import RegisterLanes from "./RegisterLanes";
import { checkFidi, fidiRegister, publicRegister } from "./actions";
import { publicClosed, type PublicEvt as Evt } from "./closed";
import { yaapEventUrl } from "@/lib/yaap";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Formulir pendaftaran event", robots: { index: false } };

export default async function DaftarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabase.from("events").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const evt = data as Evt;
  const closed = publicClosed(evt);
  // Event yang ditautkan ke YAAP: pendaftaran & pembayaran dilakukan di YAAP (migrasi 8300).
  const yaapUrl = yaapEventUrl((data as { yaap_event_id?: string | null }).yaap_event_id);

  return (
    <div className="pt-42 pb-24 min-h-screen bg-slate-50">
      <div className="max-w-2xl mx-auto px-6">
        <Link href={`/events/${evt.id}`} className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-foni-navy"><ArrowLeft className="w-4 h-4" /> Kembali ke event</Link>
        <div className="rounded-4xl border border-slate-200 bg-white p-8 shadow-sm md:p-10">
          <div className="text-xs font-bold uppercase tracking-widest text-foni-orange">Formulir pendaftaran</div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900 md:text-3xl">{evt.title}</h1>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1.5"><Calendar className="h-4 w-4" />{evt.date ?? evt.starts_at}</span>
            {evt.location ? <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{evt.location}</span> : null}
          </div>
          {evt.is_paid && !yaapUrl ? (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <b className="text-foni-navy">Biaya pendaftaran Rp{(evt.fee_amount ?? 0).toLocaleString("id-ID")}</b>
              {evt.payment_info ? <p className="mt-1 whitespace-pre-line">{evt.payment_info}</p> : null}
              {evt.onsite_payment !== false ? <p className="mt-1 text-slate-500">Bisa juga dibayar saat registrasi ulang di lokasi.</p> : null}
            </div>
          ) : null}
          <div className="mt-6">
            {closed ? (
              <p className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-medium text-amber-800">{closed}</p>
            ) : yaapUrl ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">
                <p className="font-bold text-slate-900">Pendaftaran &amp; pembayaran lewat YAAP</p>
                <p className="mt-1">Pilih kategori, isi data, lalu bayar dengan Virtual Account atau QRIS. Atlet dengan FiDi aktif FONI DKI Jakarta cukup memasukkan nomor FiDi &amp; tanggal lahir di formulir YAAP.</p>
                <a href={yaapUrl} target="_blank" rel="noopener" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-foni-navy px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-slate-800">Daftar di YAAP</a>
              </div>
            ) : (
              <RegisterLanes
                fidi={<FidiRegisterForm check={checkFidi.bind(null, evt.id)} action={fidiRegister.bind(null, evt.id)} paid={Boolean(evt.is_paid)} proofAccept={PROOF_ACCEPT_ATTR} />}
                nonFidi={<PublicRegisterForm action={publicRegister.bind(null, evt.id)} paid={Boolean(evt.is_paid)} proofAccept={PROOF_ACCEPT_ATTR} classes={openClasses(evt.classes)} />}
              />
            )}
          </div>
          {!closed && !yaapUrl ? <p className="mt-6 text-xs text-slate-400">Pendaftaran dikonfirmasi panitia. Jalur FiDi untuk atlet dengan FiDi aktif FONI DKI Jakarta; selain itu gunakan jalur Non FiDi. Data kontak peserta Non FiDi dihapus 30 hari setelah event selesai.</p> : null}
        </div>
      </div>
    </div>
  );
}
