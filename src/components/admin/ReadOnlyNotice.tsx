import { Lock } from "lucide-react";

/** Pemberitahuan untuk Pengurus Cabang saat membuka data yang dibuat akun lain. */
export default function ReadOnlyNotice({ what = "Data ini" }: { what?: string }) {
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900">
      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
      <div><span className="font-semibold">Hanya bisa dilihat.</span> {what} dibuat oleh Pengurus Provinsi atau akun lain. Pengurus Cabang hanya dapat mengubah atau menghapus data yang dibuatnya sendiri; hubungi Pengurus Provinsi bila perlu perubahan.</div>
    </div>
  );
}
