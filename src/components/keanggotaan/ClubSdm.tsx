import { BadgeCheck, MessageCircle } from "lucide-react";
import Avatar from "@/components/Avatar";
import CertRibbon from "@/components/keanggotaan/CertRibbon";
import { SDM_ROLES } from "@/lib/validations/sdm";

export type ClubSdmItem = { id: string; name: string; role: string; phone: string | null; region: string; photo?: string | null; certified?: boolean };
const waUrl = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "62")}`;
const ROLE_TONE: Record<string, string> = { mapper: "bg-blue-50 text-blue-700", planner: "bg-emerald-50 text-emerald-700", adviser: "bg-amber-50 text-amber-700" };

/** Tenaga ahli yang tertaut ke klub ini (halaman klub publik), dengan pita status sertifikasi. */
export default function ClubSdm({ items }: { items: ClubSdmItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="mb-8 rounded-3xl border border-slate-200 bg-white p-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-slate-400"><BadgeCheck className="h-3.5 w-3.5 text-foni-orange" /> Tenaga ahli klub</span>
        <span className="rounded-full bg-foni-navy/5 px-2.5 py-1 text-[11px] font-bold text-foni-navy">{items.length} orang</span>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((s) => (
          <li key={s.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3">
            <Avatar src={s.photo ?? null} alt="" size={40} className="rounded-xl" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold text-slate-900">{s.name}</div>
              <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <span className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${ROLE_TONE[s.role] ?? "bg-slate-100 text-slate-600"}`}>{SDM_ROLES.find((r) => r.value === s.role)?.label ?? s.role}</span>
                <CertRibbon certified={s.certified} compact />
              </span>
            </div>
            {s.phone ? <a href={waUrl(s.phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${s.name}`} className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white text-emerald-600 shadow-sm transition-transform hover:-translate-y-0.5"><MessageCircle className="h-4 w-4" /></a> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
