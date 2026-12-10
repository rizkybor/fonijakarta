import type { Achievement, Tier } from "@/lib/achievements";
import AchievementPatch from "./AchievementPatch";
import { tierLabel } from "@/lib/achievements";
import { fmtDate } from "@/lib/datetime";

/**
 * Deret lencana satu baris (tanpa panel): yang sudah diraih lebih dulu (tingkat tertinggi di depan),
 * lalu yang belum diraih (pudar). Detail cara meraih & progres ada di tooltip.
 */
export default function AchievementBadges({ items, note }: { items: Achievement[]; note?: string }) {
  const earned = items.filter((a) => a.earned).sort((x, y) => order(y.tier) - order(x.tier));
  const locked = items.filter((a) => !a.earned).sort((x, y) => y.progress.value / y.progress.target - x.progress.value / x.progress.target);
  return (
    <div>
      <ul className="flex flex-wrap items-end gap-x-4 gap-y-3" aria-label={`Lencana: ${earned.length} dari ${items.length} diraih`}>
        {[...earned, ...locked].map((a) => (
          <li key={a.key}>
            <BadgeTip a={a}>
              <span className="relative block">
                <AchievementPatch a={a} size={60} />
                {a.earned && a.count && a.count > 1 && a.tier !== "legend" ? (
                  <span className="absolute -right-1 top-0 rounded-full bg-foni-navy px-1 text-[9.5px] font-bold leading-4 text-white ring-2 ring-slate-50">{a.count}×</span>
                ) : null}
              </span>
            </BadgeTip>
          </li>
        ))}
      </ul>
      {note ? <p className="mt-1 text-[11px] text-slate-400">{note}</p> : null}
    </div>
  );
}

/** Tooltip sederhana "cara meraih" (CSS murni): muncul saat hover, atau saat lencana difokus/di-tap. */
function BadgeTip({ a, children }: { a: Achievement; children: React.ReactNode }) {
  return (
    <span tabIndex={0} aria-label={`${a.title}: cara meraih`} className="group/tip relative inline-flex cursor-help rounded outline-none focus-visible:ring-2 focus-visible:ring-foni-orange">
      {children}
      <span role="tooltip"
        className="pointer-events-none invisible absolute top-full left-1/2 z-30 mt-1.5 w-52 -translate-x-1/2 rounded-md border border-foni-navy bg-white px-2.5 py-2 text-left text-xs leading-snug text-slate-700 opacity-0 shadow-md transition-opacity group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100 sm:w-56">
        <span className="block font-semibold text-foni-navy">{a.title}{a.earned ? <span className="font-normal text-slate-500"> · {tierLabel(a.tier)}</span> : null}</span>
        {a.steps.length > 1 ? (
          <span className="mt-1 block">
            {a.steps.map((st) => (
              <span key={st.label} className={`block ${st.done ? "text-slate-500" : ""}`}>{st.label}: {st.need}{st.done ? " (tercapai)" : ""}</span>
            ))}
          </span>
        ) : (
          <span className="mt-1 block">{a.steps[0]?.need ?? a.description}</span>
        )}
        {a.earned && a.earnedAt?.label ? (
          <span className="mt-1 block text-slate-500">Diraih: {a.earnedAt.label}{a.earnedAt.date ? ` · ${fmtDate(a.earnedAt.date)}` : ""}</span>
        ) : null}
        {!a.earned ? <span className="mt-1 block text-slate-500">Progres: {a.progress.value}/{a.progress.target}</span> : null}
      </span>
    </span>
  );
}

const order = (t: Tier) => ({ legend: 5, special: 4, gold: 3, silver: 2, bronze: 1 })[t];
