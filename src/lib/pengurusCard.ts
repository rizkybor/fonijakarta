import "server-only";
import { PENGCAB_LEVEL, regionInPosition } from "@/lib/pengcab";
import { pengurusCard, type PengurusCard, type PengurusCardRow } from "@/lib/idcard";
import { pengurusFidiEligible } from "@/lib/fidiPengurus";

/** Baris pengurus yang berhak dan sudah bernomor → data kartu. */
export function toPengurusCard(r: PengurusCardRow): PengurusCard | null {
  if (!r.member_no || !pengurusFidiEligible(r.level)) return null;
  const region = r.level === PENGCAB_LEVEL ? regionInPosition(r.position) : null;
  return pengurusCard(r, region ? `Pengcab FONI ${region}` : "Pengprov FONI DKI Jakarta");
}
