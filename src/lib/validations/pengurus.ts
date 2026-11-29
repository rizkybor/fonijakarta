import { z } from "zod";

const order = z.preprocess(
  (v) => (v === "" || v == null ? 0 : Number(v)),
  z.number({ message: "Harus angka." }).int("Harus bilangan bulat.").min(0),
);

export const pengurusSchema = z.object({
  level: z.string().trim().min(2, "Kelompok wajib diisi.").max(80),
  name: z.string().trim().min(2, "Nama wajib diisi.").max(120),
  position: z.string().trim().min(2, "Jabatan wajib diisi.").max(80),
  sort_order: order,
});
export type PengurusInput = z.infer<typeof pengurusSchema>;
export type PengurusRow = PengurusInput & { id: string; created_at: string; updated_at: string };

/** Kelompokkan baris (sudah terurut) berdasarkan level, urutan kelompok mengikuti kemunculan pertama. */
export function groupPengurus<T extends { level: string }>(rows: T[]): { level: string; members: T[] }[] {
  const groups: { level: string; members: T[] }[] = [];
  for (const row of rows) {
    const g = groups.find((x) => x.level === row.level);
    if (g) g.members.push(row);
    else groups.push({ level: row.level, members: [row] });
  }
  return groups;
}
