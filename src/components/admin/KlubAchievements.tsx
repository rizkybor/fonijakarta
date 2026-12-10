import AchievementPatch from "./AchievementPatch";
import { tierLabel, type Achievement, type Tier } from "@/lib/achievements";

const RANK: Record<Tier, number> = { legend: 5, special: 4, gold: 3, silver: 2, bronze: 1 };

/**
 * Ringkasan mini lencana atlet satu klub (tanpa panel): total, jumlah atlet berlencana,
 * lalu tiap jenis lencana dengan jumlah atlet peraihnya (nama atlet di tooltip).
 */
export function KlubAchievementSummary({ athletes, byAthlete, className = "" }: {
  athletes: { id: string; name: string }[];
  byAthlete: Map<string, Achievement[]>;
  className?: string;
}) {
  const per = athletes.map((a) => ({ name: a.name, earned: (byAthlete.get(a.id) ?? []).filter((x) => x.earned) }));
  const total = per.reduce((n, a) => n + a.earned.length, 0);
  const withBadge = per.filter((a) => a.earned.length).length;
  const types = (byAthlete.values().next().value ?? []) as Achievement[];
  const byType = types
    .map((t) => {
      const holders = per.flatMap((a) => a.earned.filter((e) => e.key === t.key).map((e) => ({ name: a.name, tier: e.tier })))
        .sort((x, y) => RANK[y.tier] - RANK[x.tier]);
      return { key: t.key, title: t.title, holders, best: holders[0]?.tier, tiered: t.steps.length > 1 };
    })
    .sort((x, y) => (y.holders.length ? 1 : 0) - (x.holders.length ? 1 : 0));

  return (
    <div className={`flex flex-wrap items-center gap-x-6 gap-y-3 ${className}`}>
      <div className="min-w-[150px]">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Pencapaian atlet</div>
        <div className="mt-0.5 text-[13px] text-slate-700">
          <b className="text-foni-navy">{total}</b> lencana · <b className="text-foni-navy">{withBadge}/{athletes.length}</b> atlet
        </div>
      </div>
      <ul className="flex flex-wrap items-end gap-x-3 gap-y-2">
        {byType.map((t) => (
          <li key={t.key} className="relative"
            title={t.holders.length ? `${t.title}\n${t.holders.map((h) => `• ${h.name}${t.tiered ? ` (${tierLabel(h.tier)})` : ""}`).join("\n")}` : `${t.title}: belum ada atlet yang meraih`}>
            <AchievementPatch a={{ key: t.key, title: t.title, tier: t.best ?? "bronze", earned: t.holders.length > 0 }} size={40} uid={`klub-${t.key}`} />
            {t.holders.length ? (
              <span className="absolute -right-1.5 top-0 rounded-full bg-foni-navy px-1 text-[9.5px] font-bold leading-4 text-white ring-2 ring-slate-50">{t.holders.length}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
