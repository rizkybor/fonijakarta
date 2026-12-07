"use client";

import Image from "next/image";
import { useState } from "react";
import {
  X,
  ZoomIn,
  RefreshCw,
  PenTool,
  MapPin,
  Mail,
} from "lucide-react";
import { ORG_EMAIL, SITE_URL } from "@/lib/site";
import { fmtMapperDate, lastUpdate, mapFreshness, mappersOf, type Freshness } from "@/lib/peta";

export type AppMap = {
  id: string;
  name: string;
  region: string;
  scale: string;
  contour_interval: string;
  year: string;
  norm: string;
  area_size: string;
  status: string;
  image: string;
  software: string | null;
  notes: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  contact_instagram: string | null;
  contact_twitter: string | null;
  contact_facebook: string | null;
  /** Riwayat mapper (JSONB) dan tahun terakhir peta; ada setelah migrasi 3300. */
  mappers?: unknown;
  latest_year?: number | null;
};

/** mailto: permintaan akses peta ke email kontak peta, atau email FONI DKI bila kosong; subjek & isi sudah terisi. */
function accessMailto(m: AppMap) {
  const to = m.contact_email?.trim() || ORG_EMAIL;
  const subject = `Permintaan akses peta: ${m.name}`;
  const body = [
    `Halo ${m.contact_email?.trim() && m.contact_name ? m.contact_name : "Tim FONI DKI Jakarta"},`,
    "",
    `Saya ingin meminta akses peta orienteering "${m.name}" (${m.region}, ${m.year}).`,
    "",
    "Nama:",
    "Klub/instansi:",
    "Keperluan (latihan / lomba / lainnya):",
    "Tanggal penggunaan:",
    "",
    `Tautan peta: ${SITE_URL}/maps`,
    "",
    "Terima kasih.",
  ].join("\n");
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export default function MapCard({ mapItem, freshness }: { mapItem: AppMap; freshness?: Freshness }) {
  const [showModal, setShowModal] = useState(false);
  const mappers = mappersOf(mapItem.mappers);
  const f = freshness ?? mapFreshness(mapItem.year, mappers, mapItem.latest_year);
  const creators = mappers.filter((m) => m.kind === "pembuat");
  const updates = mappers.filter((m) => m.kind === "pembaruan");
  const last = lastUpdate(mappers);
  const creatorList = creators.flatMap((m) => m.names);

  return (
    <>
      {/* Card */}
      <article className="group flex w-[84vw] min-w-[280px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-shadow duration-300 hover:shadow-[0_18px_40px_-18px_rgba(8,8,89,0.28)] md:w-[400px]">
        {/* Gambar peta */}
        <div
          className="relative h-44 cursor-zoom-in overflow-hidden bg-slate-100 md:h-52"
          role="button"
          tabIndex={0}
          aria-label={`Perbesar peta ${mapItem.name}`}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setShowModal(true); } }}
          onClick={() => setShowModal(true)}
        >
          <Image src={mapItem.image} alt={mapItem.name} fill unoptimized className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 to-transparent" />
          <span
            className={`absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-bold shadow-sm ${f.fresh ? "bg-emerald-600 text-white" : "bg-white text-slate-700"}`}
            title={f.latestYear ? `Tahun terakhir peta: ${f.latestYear}` : undefined}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${f.fresh ? "bg-white" : "bg-slate-400"}`} />
            {f.fresh ? "Peta terbaru" : "Peta lama"}{f.latestYear ? <span className={f.fresh ? "font-medium text-white/80" : "font-medium text-slate-400"}>· {f.latestYear}</span> : null}
          </span>
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 text-[12px] font-semibold text-white"><MapPin className="h-3.5 w-3.5" />{mapItem.region}</span>
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-md bg-white/90 px-2 py-1 text-[11px] font-semibold text-slate-700 opacity-90 group-hover:opacity-100"><ZoomIn className="h-3.5 w-3.5" /> Perbesar</span>
        </div>

        <div className="flex flex-1 flex-col p-4 md:p-5">
          <p className="text-[11.5px] font-bold uppercase tracking-wider text-foni-orange">
            {mapItem.norm}{mapItem.software ? <span className="font-semibold normal-case tracking-normal text-slate-400"> · {mapItem.software}</span> : null}
          </p>
          <h3 className="mt-1 text-lg font-bold leading-snug text-slate-900 md:text-xl">{mapItem.name}</h3>

          {/* Spesifikasi teknis */}
          <dl className="mt-3 grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70 text-center">
            {[["Skala", mapItem.scale], ["Kontur", mapItem.contour_interval], ["Luas", mapItem.area_size]].map(([l, v]) => (
              <div key={l} className="px-2 py-2.5">
                <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">{l}</dt>
                <dd className="mt-0.5 truncate text-[14px] font-bold text-slate-900" title={v}>{v}</dd>
              </div>
            ))}
          </dl>

          {/* Riwayat peta: titik kontrol */}
          <ol className="relative mt-4 space-y-3">
            <span aria-hidden="true" className={`absolute left-[7px] top-4 w-px bg-[#e0399b]/50 ${last ? "bottom-4" : "hidden"}`} />
            <li className="relative flex gap-3">
              <span className="relative mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-2 border-[#e0399b] bg-white" />
              <div className="min-w-0">
                <p className="text-[13px] text-slate-500"><span className="font-semibold text-slate-900">Dibuat {mapItem.year}</span>{creators.length > 1 || (creators[0]?.names.length ?? 0) > 1 ? " · tim pemetaan" : ""}</p>
                <Names names={creatorList} fallback={mapItem.contact_name} />
              </div>
            </li>
            {last ? (
              <li className="relative flex gap-3">
                <span className="relative mt-1 flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full border-2 border-[#e0399b] bg-white"><span className="h-[5px] w-[5px] rounded-full bg-[#e0399b]" /></span>
                <div className="min-w-0">
                  <p className="text-[13px] text-slate-500"><span className="font-semibold text-slate-900">Diperbarui {fmtMapperDate(last.date)}</span>{updates.length > 1 ? ` · ${updates.length}× pembaruan` : ""}</p>
                  <Names names={last.names} />
                  {last.note ? <p className="mt-0.5 line-clamp-1 text-[12px] text-slate-400">{last.note}</p> : null}
                </div>
              </li>
            ) : (
              <li className="pl-[27px] text-[12px] text-slate-400">Belum pernah diperbarui</li>
            )}
          </ol>

          {mapItem.notes ? <p className="mt-3 line-clamp-2 border-l-2 border-slate-200 pl-3 text-[12.5px] leading-relaxed text-slate-500">{mapItem.notes}</p> : null}

          <div className="mt-auto pt-4">
            {mapItem.contact_name ? <p className="mb-2 text-[12px] text-slate-400">Kontak pemetaan: <span className="font-semibold text-slate-600">{mapItem.contact_name}</span></p> : null}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setShowModal(true)} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2.5 text-[13px] font-bold text-slate-700 hover:bg-slate-50">
                <ZoomIn className="h-4 w-4" /> Lihat peta
              </button>
              <a href={accessMailto(mapItem)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-foni-navy py-2.5 text-[13px] font-bold text-white hover:bg-foni-navy/90"
                title={`Kirim email permintaan akses ke ${mapItem.contact_email || ORG_EMAIL}`}>
                <Mail className="h-4 w-4" /> Minta akses
              </a>
            </div>
          </div>
        </div>
      </article>

      {/* Modal Preview */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setShowModal(false)}
        >
          <div
            className="relative w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl overflow-hidden shadow-2xl cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h3 className="font-black text-slate-900 text-lg">
                  {mapItem.name}
                </h3>
                <p className="text-sm text-slate-400 font-medium">
                  {mapItem.region} · {mapItem.scale} · {mapItem.year}
                </p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 rounded-full hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5 text-slate-600" />
              </button>
            </div>

            {/* Modal Image */}
            <div className={`relative w-full bg-slate-50 ${mappers.length ? "h-[45vh]" : "h-[60vh]"}`}>
              <Image
                src={mapItem.image}
                alt={mapItem.name}
                fill
                unoptimized
                className="object-contain"
              />
            </div>

            {/* Riwayat mapper */}
            {mappers.length ? (
              <div className="px-6 py-4 border-t border-slate-100 max-h-[22vh] overflow-y-auto">
                <div className="mb-2 text-[11px] font-bold uppercase tracking-widest text-slate-400">Riwayat mapper</div>
                <ol className="space-y-2">
                  {[...creators, ...updates].map((m, i) => (
                    <li key={i} className="flex items-start gap-3 text-sm">
                      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${m.kind === "pembuat" ? "bg-foni-navy text-white" : "bg-slate-100 text-slate-600"}`}>
                        {m.kind === "pembuat" ? <PenTool className="h-3 w-3" /> : <RefreshCw className="h-3 w-3" />}
                      </span>
                      <span className="min-w-0">
                        <span className="font-bold text-slate-900">{m.name}</span>
                        <span className="text-slate-500"> · {m.kind === "pembuat" ? "Pembuat" : "Pembaruan"}{m.date ? ` · ${fmtMapperDate(m.date)}` : ""}</span>
                        {m.note ? <span className="block text-xs text-slate-500">{m.note}</span> : null}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between">
              <div className="flex gap-4 text-sm text-slate-500">
                <span>
                  <span className="font-bold text-slate-900">Symbol:</span>{" "}
                  {mapItem.norm}
                </span>
                <span>
                  <span className="font-bold text-slate-900">Area:</span>{" "}
                  {mapItem.area_size}
                </span>
                {mapItem.notes && (
                  <span>
                    <span className="font-bold text-slate-900">Catatan:</span>{" "}
                    {mapItem.notes}
                  </span>
                )}
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="px-5 py-2 bg-foni-navy text-white rounded-lg font-bold text-sm hover:bg-foni-navy/90 transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Daftar nama tanpa terpotong di tengah; bila banyak, sisanya diringkas "+n lainnya". */
function Names({ names, fallback, max = 4 }: { names: string[]; fallback?: string | null; max?: number }) {
  const list = names.length ? names : fallback ? [fallback] : [];
  if (!list.length) return <p className="text-[13px] text-slate-400">Mapper belum dicatat</p>;
  const shown = list.slice(0, max);
  const rest = list.length - shown.length;
  return (
    <p className="text-[13.5px] font-medium leading-snug text-slate-800" title={list.join(", ")}>
      {shown.join(", ")}{rest > 0 ? <span className="text-slate-400"> +{rest} lainnya</span> : null}
    </p>
  );
}
