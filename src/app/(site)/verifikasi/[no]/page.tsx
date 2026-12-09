import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, ShieldAlert } from "lucide-react";
import { createServerSupabase } from "@/lib/supabase/server";
import Avatar from "@/components/Avatar";
import FidiWordmark from "@/components/FidiWordmark";
import { SDM_ROLES } from "@/lib/validations/sdm";
import { PENGCAB_LEVEL, regionInPosition } from "@/lib/pengcab";
import { PENGURUS_NO_RE, pengurusFidiEligible } from "@/lib/fidiPengurus";

export const metadata: Metadata = { title: "Verifikasi FIDI", robots: { index: false } };

type Found = { kind: "atlet" | "sdm" | "pengurus"; name: string; sub: string; klub: string; region: string; photo: string | null; active: boolean; klubId?: string };

export default async function VerifikasiPage({ params }: { params: Promise<{ no: string }> }) {
  const { no } = await params;
  const memberNo = decodeURIComponent(no).toUpperCase().slice(0, 24);
  const supabase = await createServerSupabase();
  let found: Found | null = null;
  if (/^FIDI-A-[PUBSTKX]-\d{5}$/.test(memberNo)) {
    const { data } = await supabase.from("athletes").select("name, gender, class, photo, status, klub_id, klub(name, region)").eq("member_no", memberNo).maybeSingle();
    const a = data as unknown as { name: string; gender: string; class: string; photo: string | null; status: string; klub_id: string; klub: { name: string; region: string } | null } | null;
    if (a) found = { kind: "atlet", name: a.name, sub: `Atlet · ${a.class} · ${a.gender === "L" ? "Putra" : "Putri"}`, klub: a.klub?.name ?? "–", region: a.klub?.region ?? "–", photo: a.photo, active: a.status !== "inactive", klubId: a.klub_id };
  } else if (/^FIDI-S-[PUBSTKX]-\d{5}$/.test(memberNo)) {
    const { data } = await supabase.from("sdm_tersertifikasi").select("*").eq("member_no", memberNo).maybeSingle();
    const s = data as { name: string; role: string; club: string; region: string; photo: string | null; certified?: boolean } | null;
    if (s) found = { kind: "sdm", name: s.name, sub: `${SDM_ROLES.find((r) => r.value === s.role)?.label ?? s.role} · ${s.certified === false ? "belum tersertifikasi" : "tersertifikasi"}`, klub: s.club, region: s.region, photo: s.photo, active: true };
  } else if (PENGURUS_NO_RE.test(memberNo)) {
    const { data } = await supabase.from("pengurus").select("*").eq("member_no", memberNo).maybeSingle();
    const g = data as { name: string; position: string; level: string } | null;
    if (g && pengurusFidiEligible(g.level)) {
      const region = g.level === PENGCAB_LEVEL ? regionInPosition(g.position) : null;
      found = { kind: "pengurus", name: g.name, sub: g.position, klub: region ? `Pengurus Cabang FONI ${region}` : "Pengurus Provinsi FONI DKI Jakarta", region: g.level, photo: null, active: true };
    }
  }

  return (
    <main className="site-root mx-auto max-w-lg px-4 py-14">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <FidiWordmark height={26} color="#080859" />
            <div className="mt-1 text-[11px] uppercase tracking-[0.18em] text-slate-400">FONI DKI Identity</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400">Verifikasi</div>
            <div className="font-semibold tabular-nums text-foni-navy">{memberNo}</div>
          </div>
        </div>
        {found ? (
          <div className="px-6 py-6">
            <div className={`mb-5 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${found.active ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
              <BadgeCheck className="h-4 w-4" /> {found.kind === "pengurus" ? "Pengurus terdaftar" : found.active ? "FIDI terdaftar dan aktif" : "Terdaftar, status nonaktif"}
            </div>
            <div className="flex items-center gap-4">
              {found.kind === "pengurus" ? null : <Avatar src={found.photo} alt="" size={72} className="rounded-xl ring-4 ring-foni-navy/5" />}
              <div className="min-w-0">
                <div className="truncate text-lg font-bold text-foni-navy">{found.name}</div>
                <div className="text-sm text-foni-orange font-semibold">{found.sub}</div>
                <div className="text-sm text-slate-500">{found.klub} · {found.region}</div>
              </div>
            </div>
            <p className="mt-5 text-xs text-slate-400">Data ditampilkan terbatas demi privasi. Nomor anggota diterbitkan oleh FONI DKI Jakarta.</p>
            {found.klubId ? <Link href={`/keanggotaan/${found.klubId}`} className="mt-3 inline-block text-sm font-medium text-foni-navy underline underline-offset-2">Lihat profil klub</Link> : null}
          </div>
        ) : (
          <div className="px-6 py-8 text-center">
            <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
            <div className="mt-3 text-base font-bold text-foni-navy">Nomor anggota tidak ditemukan</div>
            <p className="mt-1 text-sm text-slate-500">Pastikan nomor pada kartu sesuai, atau hubungi pengurus FONI DKI Jakarta.</p>
            <Link href="/keanggotaan" className="mt-4 inline-block text-sm font-medium text-foni-navy underline underline-offset-2">Direktori keanggotaan</Link>
          </div>
        )}
      </div>
    </main>
  );
}
