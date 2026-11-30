import { CalendarDays, Globe, Mail, MapPin, MessageCircle, Users } from "lucide-react";
import { fmtDate } from "@/lib/datetime";

export type ClubProfileData = {
  founded_at?: string | null; address?: string | null; phone?: string | null; email?: string | null;
  instagram?: string | null; tiktok?: string | null; facebook?: string | null; youtube?: string | null; website?: string | null;
  officer_period_start?: number | null; officer_period_end?: number | null;
  chair_name?: string | null; secretary_name?: string | null; treasurer_name?: string | null;
};

/** Ubah handle/teks media sosial menjadi tautan lengkap. */
function socialUrl(kind: "instagram" | "tiktok" | "facebook" | "youtube", v: string) {
  const s = v.trim();
  if (/^https?:\/\//i.test(s)) return s;
  const h = s.replace(/^@/, "").replace(/^(www\.)?(instagram|tiktok|facebook|youtube)\.com\/?/i, "");
  return { instagram: `https://instagram.com/${h}`, tiktok: `https://www.tiktok.com/@${h.replace(/^@/, "")}`, facebook: `https://facebook.com/${h}`, youtube: `https://youtube.com/${h.startsWith("@") ? h : `@${h}`}` }[kind];
}
const display = (v: string) => v.trim().replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
const waUrl = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "62")}`;

function Icon({ d }: { d: string }) { return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true"><path d={d} /></svg>; }
const SOCIAL_ICON = {
  instagram: "M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4C8.4 2.2 8.8 2.2 12 2.2Zm0 4.9a4.9 4.9 0 1 0 0 9.8 4.9 4.9 0 0 0 0-9.8Zm0 8.1a3.2 3.2 0 1 1 0-6.4 3.2 3.2 0 0 1 0 6.4Zm5.1-9.4a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3Z",
  tiktok: "M16.6 2h-3.2v13.1a2.9 2.9 0 1 1-2.1-2.8V9a6.2 6.2 0 1 0 5.3 6.1V8.6a7.6 7.6 0 0 0 4.4 1.4V6.8a4.4 4.4 0 0 1-4.4-4.8Z",
  facebook: "M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1Z",
  youtube: "M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8ZM10 15V9l5.2 3L10 15Z",
} as const;

/** Profil (berdiri, sekretariat, kontak, media sosial) dan susunan pengurus klub. Tidak tampil bila semua kosong. */
export default function ClubProfile({ club }: { club: ClubProfileData }) {
  const socials = (["instagram", "tiktok", "facebook", "youtube"] as const).filter((k) => club[k]);
  const hasProfile = Boolean(club.founded_at || club.address || club.phone || club.email || club.website || socials.length);
  const officers = ([["Ketua", club.chair_name], ["Sekretaris", club.secretary_name], ["Bendahara", club.treasurer_name]] as const).filter(([, n]) => n);
  const period = club.officer_period_start || club.officer_period_end ? `${club.officer_period_start ?? "…"} – ${club.officer_period_end ?? "sekarang"}` : null;
  if (!hasProfile && officers.length === 0) return null;
  const age = club.founded_at ? Math.max(0, new Date().getFullYear() - Number(club.founded_at.slice(0, 4))) : null;

  return (
    <div className="mb-8 grid grid-cols-1 gap-3 lg:grid-cols-5">
      {hasProfile ? (
        <div className={`rounded-3xl border border-slate-200 bg-white p-6 ${officers.length ? "lg:col-span-3" : "lg:col-span-5"}`}>
          <div className="mb-4 text-[11px] font-bold uppercase tracking-widest text-slate-400">Profil klub</div>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {club.founded_at ? (
              <div className="flex gap-3"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-foni-orange" /><div><dt className="text-xs text-slate-400">Berdiri</dt><dd className="text-sm font-semibold text-slate-800">{fmtDate(club.founded_at, "long")}{age ? <span className="font-normal text-slate-500"> · {age} tahun</span> : null}</dd></div></div>
            ) : null}
            {club.address ? (
              <div className="flex gap-3 sm:col-span-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-foni-orange" /><div><dt className="text-xs text-slate-400">Sekretariat</dt><dd className="whitespace-pre-line text-sm font-semibold text-slate-800">{club.address}</dd></div></div>
            ) : null}
            {club.phone ? (
              <div className="flex gap-3"><MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-foni-orange" /><div><dt className="text-xs text-slate-400">Kontak</dt><dd><a href={waUrl(club.phone)} target="_blank" rel="noopener noreferrer" className="cursor-pointer text-sm font-semibold text-foni-navy hover:underline">{club.phone}</a></dd></div></div>
            ) : null}
            {club.email ? (
              <div className="flex gap-3"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-foni-orange" /><div className="min-w-0"><dt className="text-xs text-slate-400">Email resmi</dt><dd><a href={`mailto:${club.email}`} className="cursor-pointer break-all text-sm font-semibold text-foni-navy hover:underline">{club.email}</a></dd></div></div>
            ) : null}
            {club.website ? (
              <div className="flex gap-3"><Globe className="mt-0.5 h-4 w-4 shrink-0 text-foni-orange" /><div className="min-w-0"><dt className="text-xs text-slate-400">Situs web</dt><dd><a href={club.website} target="_blank" rel="noopener noreferrer" className="cursor-pointer break-all text-sm font-semibold text-foni-navy hover:underline">{display(club.website)}</a></dd></div></div>
            ) : null}
          </dl>
          {socials.length ? (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              {socials.map((k) => (
                <a key={k} href={socialUrl(k, club[k]!)} target="_blank" rel="noopener noreferrer" className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 transition-all hover:-translate-y-0.5 hover:border-foni-navy/30 hover:bg-white hover:text-foni-navy">
                  <Icon d={SOCIAL_ICON[k]} /> {display(club[k]!).replace(/^(instagram|tiktok|facebook|youtube)\.com\/?/i, "") || k}
                </a>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      {officers.length ? (
        <div className={`rounded-3xl border border-slate-200 bg-white p-6 ${hasProfile ? "lg:col-span-2" : "lg:col-span-5"}`}>
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400"><Users className="h-3.5 w-3.5" /> Susunan pengurus</span>
            {period ? <span className="rounded-full bg-foni-navy/5 px-2.5 py-1 text-[11px] font-bold text-foni-navy">Periode {period}</span> : null}
          </div>
          <ul className="space-y-3">
            {officers.map(([role, name]) => (
              <li key={role} className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-foni-orange/15 text-sm font-black text-foni-navy">{name!.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>
                <span className="min-w-0"><span className="block truncate text-sm font-bold text-slate-900">{name}</span><span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{role}</span></span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
