import { CheckCircle2 } from "lucide-react";

/** Status hasil event: sudah ada data hasil = event sudah terselenggara. */
export type ResultState = { published: boolean; count: number };

export const resultStateOf = (published: unknown, count: number): ResultState | null =>
  published || count > 0 ? { published: Boolean(published), count } : null;

/** Tanda "Selesai" untuk event yang sudah memiliki hasil (terbit atau masih draf). */
export default function ResultBadge({ state }: { state: ResultState }) {
  return (
    <span title={state.published ? "Hasil sudah diterbitkan" : `${state.count} hasil sudah diisi, belum diterbitkan`}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold ring-1 ring-inset ${state.published ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-sky-50 text-sky-700 ring-sky-200"}`}>
      <CheckCircle2 className="h-3.5 w-3.5" />
      {state.published ? "Selesai · hasil terbit" : "Selesai · hasil belum terbit"}
    </span>
  );
}
