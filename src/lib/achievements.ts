/**
 * Pencapaian (achievement) atlet: dihitung otomatis dari riwayat event FONI DKI (athlete_event_history)
 * dan riwayat delegasi. Tidak ada data tersimpan; aturan cukup diubah di sini.
 *
 * Hanya hasil yang SUDAH DITERBITKAN yang dihitung, agar lencana tidak muncul lalu hilang saat hasil dikoreksi.
 * Aman dipakai di server maupun klien (fungsi murni).
 */

export type Tier = "bronze" | "silver" | "gold" | "special" | "legend";
export type AchievementIcon = "crown" | "flame" | "medal" | "flag" | "footprints" | "compass" | "shield" | "globe" | "star" | "plane";

export type EventResult = {
  starts_at: string | null;
  status: string;            // registered | checked_in | no_show | cancelled
  rank: number | null;
  result_status: string | null; // ok | dnf | dsq | mp | dns
  results_published: boolean;
  title: string;
};
export type DelegationResult = { starts_at: string | null; result_status: string; result_rank: number | null; name: string };

export type Achievement = {
  key: string;
  title: string;
  description: string;
  icon: AchievementIcon;
  tier: Tier;
  earned: boolean;
  /** Progres menuju tingkat berikutnya / syarat (untuk lencana yang belum didapat). */
  progress: { value: number; target: number };
  /** Event/tanggal saat lencana diraih (bila diketahui). */
  earnedAt?: { date: string | null; label: string } | null;
  /** Jumlah (mis. 4× juara) untuk lencana bertingkat. */
  count?: number;
  /** Langkah meraih (untuk tooltip): per tingkat pada lencana bertingkat, atau satu syarat. */
  steps: { label: string; need: string; done: boolean }[];
  /** Efek animasi saat sudah diraih: "elite" (kategori Sangat Sulit) atau "legend" (Puncak). */
  fx?: "elite" | "legend";
};

/** Lencana bertingkat yang tingkat Emas-nya masuk kategori "Sangat Sulit". */
const ELITE_GOLD = new Set(["juara", "podium", "aktif", "duta"]);

/** Tingkat bertahap: [perunggu, perak, emas]. */
type Ladder = [number, number, number];
const ladder = (n: number, steps: Ladder): { tier: Tier; earned: boolean; target: number } => {
  if (n >= steps[2]) return { tier: "gold", earned: true, target: steps[2] };
  if (n >= steps[1]) return { tier: "silver", earned: true, target: steps[2] };
  if (n >= steps[0]) return { tier: "bronze", earned: true, target: steps[1] };
  return { tier: "bronze", earned: false, target: steps[0] };
};
/** Ambang lencana bertingkat [Perunggu, Perak, Emas]. Ubah di sini saja. */
const STEPS: Record<"juara" | "podium" | "aktif" | "duta", Ladder> = { juara: [2, 5, 10], podium: [3, 8, 15], aktif: [7, 15, 30], duta: [1, 3, 7] };
const tiersText = (l: Ladder) => `Perunggu ${l[0]}×, Perak ${l[1]}×, Emas ${l[2]}×.`;

/** Langkah per tingkat untuk lencana bertingkat. */
const ladderSteps = (n: number, steps: Ladder, unit: (k: number) => string) =>
  (["Perunggu", "Perak", "Emas"] as const).map((label, i) => ({ label, need: unit(steps[i]), done: n >= steps[i] }));
const one = (need: string, done: boolean) => [{ label: "Syarat", need, done }];

const TIER_WORD: Record<Tier, string> = { bronze: "Perunggu", silver: "Perak", gold: "Emas", special: "Spesial", legend: "Legenda" };
export const tierLabel = (t: Tier) => TIER_WORD[t];

/** Panjang deret berurutan terpanjang yang memenuhi syarat, beserta item saat deret pertama kali mencapai `need`. */
function streak<T>(items: T[], ok: (x: T) => boolean, need: number) {
  let cur = 0, best = 0; let hit: T | null = null;
  for (const x of items) {
    cur = ok(x) ? cur + 1 : 0;
    if (cur > best) best = cur;
    if (!hit && cur >= need) hit = x;
  }
  return { best, hit };
}

export function computeAchievements(input: { events: EventResult[]; delegations: DelegationResult[]; iofId?: string | null }): Achievement[] {
  const byDate = (a: { starts_at: string | null }, b: { starts_at: string | null }) => (a.starts_at ?? "").localeCompare(b.starts_at ?? "");
  // Event yang hasilnya sudah terbit dan atlet benar-benar ikut (hadir / punya hasil)
  const raced = input.events
    .filter((e) => e.results_published && e.status !== "cancelled" && e.status !== "no_show" && (e.rank != null || e.result_status))
    .sort(byDate);
  const attended = input.events.filter((e) => e.status === "checked_in" || (e.results_published && e.rank != null)).sort(byDate);
  const clean = (e: EventResult) => (e.result_status ?? "ok") === "ok";
  const wins = raced.filter((e) => clean(e) && e.rank === 1);
  const podiums = raced.filter((e) => clean(e) && e.rank != null && e.rank <= 3);
  const delegs = input.delegations.slice().sort(byDate);
  const delegPodium = delegs.filter((d) => d.result_status === "finish" && d.result_rank != null && d.result_rank <= 3);
  const at = (e: { starts_at: string | null; title?: string; name?: string } | null | undefined) => (e ? { date: e.starts_at, label: e.title ?? e.name ?? "" } : null);

  const out: Achievement[] = [];

  // 1. Juara 1 (bertingkat: 2 / 5 / 10 kali)
  {
    const l = ladder(wins.length, STEPS.juara);
    out.push({ key: "juara", title: "Juara 1", description: `Meraih peringkat 1 (finis sah) di event FONI DKI. ${tiersText(STEPS.juara)}`, icon: "crown", tier: l.tier, earned: l.earned,
      progress: { value: wins.length, target: l.target }, earnedAt: at(wins[STEPS.juara[0] - 1]), count: wins.length,
      steps: ladderSteps(wins.length, STEPS.juara, (k) => `${k}× juara 1 (finis sah)`) });
  }
  // 2. Hattrick: juara 1 di 3 event berurutan yang diikuti
  {
    const s = streak(raced, (e) => clean(e) && e.rank === 1, 3);
    out.push({ key: "hattrick", title: "Hattrick Juara", description: "Juara 1 di 3 event berturut-turut yang diikuti.", icon: "flame", tier: "special", earned: s.best >= 3,
      progress: { value: Math.min(s.best, 3), target: 3 }, earnedAt: at(s.hit),
      steps: one("Juara 1 di 3 event berturut-turut yang diikuti", s.best >= 3) });
  }
  // 3. Podium (1–3): 3 / 8 / 15 kali
  {
    const l = ladder(podiums.length, STEPS.podium);
    out.push({ key: "podium", title: "Langganan Podium", description: `Naik podium (peringkat 1–3) di event FONI DKI. ${tiersText(STEPS.podium)}`, icon: "medal", tier: l.tier, earned: l.earned,
      progress: { value: podiums.length, target: l.target }, earnedAt: at(podiums[STEPS.podium[0] - 1]), count: podiums.length,
      steps: ladderSteps(podiums.length, STEPS.podium, (k) => `${k}× naik podium (1–3)`) });
  }
  // 4. Konsisten: finis bersih (tanpa DNF/MP/DSQ) di 7 event berurutan
  {
    const s = streak(raced, clean, 7);
    out.push({ key: "konsisten", title: "Finisher", description: "Finis sah (tanpa DNF, MP, atau DSQ) di 7 event berturut-turut.", icon: "footprints", tier: "silver", earned: s.best >= 7,
      progress: { value: Math.min(s.best, 7), target: 7 }, earnedAt: at(s.hit),
      steps: one("Finis sah di 7 event berturut-turut (DNF, MP, atau DSQ mengulang hitungan)", s.best >= 7) });
  }
  // 5. Orienteer: hadir di 7 / 15 / 30 event
  {
    const l = ladder(attended.length, STEPS.aktif);
    out.push({ key: "aktif", title: "Orienteer", description: `Hadir di event FONI DKI. ${tiersText(STEPS.aktif)}`, icon: "compass", tier: l.tier, earned: l.earned,
      progress: { value: attended.length, target: l.target }, earnedAt: at(attended[STEPS.aktif[0] - 1]), count: attended.length,
      steps: ladderSteps(attended.length, STEPS.aktif, (k) => `hadir di ${k} event`) });
  }
  // 6. Langkah pertama: event pertama
  out.push({ key: "debut", title: "Langkah Pertama", description: "Mengikuti event FONI DKI untuk pertama kali.", icon: "flag", tier: "bronze", earned: attended.length >= 1,
    progress: { value: Math.min(attended.length, 1), target: 1 }, earnedAt: at(attended[0]),
    steps: one("Hadir (check-in) di event FONI DKI pertamamu", attended.length >= 1) });
  // 7. Duta Jakarta: terpilih dalam delegasi 1 / 3 / 7 kali
  {
    const l = ladder(delegs.length, STEPS.duta);
    out.push({ key: "duta", title: "Duta Jakarta", description: `Terpilih mewakili FONI DKI Jakarta dalam delegasi. ${tiersText(STEPS.duta)}`, icon: "plane", tier: l.tier, earned: l.earned,
      progress: { value: delegs.length, target: l.target }, earnedAt: at(delegs[STEPS.duta[0] - 1]), count: delegs.length,
      steps: ladderSteps(delegs.length, STEPS.duta, (k) => `${k}× terpilih dalam delegasi`) });
  }
  // 8. Podium membawa nama DKI (delegasi)
  out.push({ key: "podium-delegasi", title: "Kebanggaan DKI", description: "Naik podium (peringkat 1–3) saat mewakili DKI Jakarta.", icon: "star", tier: "gold", earned: delegPodium.length >= 1,
    progress: { value: Math.min(delegPodium.length, 1), target: 1 }, earnedAt: at(delegPodium[0]), count: delegPodium.length,
    steps: one("Naik podium (peringkat 1–3) saat mewakili DKI Jakarta", delegPodium.length >= 1) });
  // 9. Delegasi Internasional
  out.push({ key: "iof", title: "Delegasi Internasional", description: "Memiliki IOF ID (terdaftar di International Orienteering Federation).", icon: "globe", tier: "special", earned: Boolean(input.iofId),
    progress: { value: input.iofId ? 1 : 0, target: 1 }, earnedAt: null,
    steps: one("Memiliki IOF ID yang tercantum di profil atlet", Boolean(input.iofId)) });

  // 10. Legenda Orienteering DKI – lencana tertinggi: kumpulkan ≥ 6 dari 8 lencana prestasi lain (IOF tidak dihitung).
  {
    const pool = out.filter((a) => a.key !== "iof");
    const n = pool.filter((a) => a.earned).length, need = 6;
    out.push({ key: "legenda", title: "Legenda Orienteering DKI", description: `Lencana tertinggi: kumpulkan minimal ${need} dari ${pool.length} lencana prestasi lain (Delegasi Internasional tidak dihitung).`, icon: "star", tier: "legend", earned: n >= need,
      progress: { value: Math.min(n, need), target: need }, earnedAt: null, count: n,
      steps: one(`Kumpulkan minimal ${need} dari ${pool.length} lencana prestasi lain (tingkat Perunggu sudah dihitung)`, n >= need) });
  }

  // Efek animasi: Sangat Sulit (Hattrick & Emas lencana bertingkat) dan Puncak (Legend).
  for (const a of out) {
    if (!a.earned) continue;
    if (a.tier === "legend") a.fx = "legend";
    else if (a.key === "hattrick" || (a.tier === "gold" && ELITE_GOLD.has(a.key))) a.fx = "elite";
  }

  return out;
}
