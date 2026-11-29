import Link from "next/link";
import { Loader2, Save } from "lucide-react";

export default function SubmitRow({
  pending,
  cancelHref,
  error,
  label = "Simpan",
}: {
  pending: boolean;
  cancelHref: string;
  error?: string;
  label?: string;
}) {
  return (
    <div className="space-y-4">
      {error ? (
        <p role="alert" className="text-sm font-medium text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{error}</p>
      ) : null}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust disabled:opacity-60">
          {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} {label}
        </button>
        <Link href={cancelHref} className="px-5 py-3 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-200">Batal</Link>
      </div>
    </div>
  );
}
