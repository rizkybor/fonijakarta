import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReactNode } from "react";
import { AlertTriangle, Clock } from "lucide-react";
import { checkClass, type ClassCheck } from "@/lib/athleteClass";
import { Notice } from "@/components/admin/ui";

/** Tanggal lahir atlet (data pribadi; RLS hanya memberi ke klub pemilik, cabang wilayahnya, provinsi). */
export async function fetchBirthDates(supabase: SupabaseClient, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const { data } = await supabase.from("athlete_profiles").select("athlete_id, birth_date").in("athlete_id", ids);
  return new Map((data ?? []).filter((r) => r.birth_date).map((r) => [r.athlete_id as string, r.birth_date as string]));
}

/** Sel usia: usia hari ini + peringatan bila kelas tidak sesuai / segera harus naik kelas. */
export function AgeCell({ check, action }: { check: ClassCheck | null; action?: ReactNode }) {
  if (!check) return <span className="text-slate-400">–</span>;
  return (
    <span className="inline-flex flex-col">
      <span className="tabular-nums">{check.age} th</span>
      {check.status === "invalid" ? (
        <span className="mt-0.5 inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-semibold text-red-600" title={check.message}><AlertTriangle className="h-3 w-3" /> Ganti ke {check.suggested}</span>
      ) : check.status === "soon" ? (
        <span className="mt-0.5 inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-medium text-amber-600" title={check.message}><Clock className="h-3 w-3" /> {check.days} hari lagi → {check.suggested}</span>
      ) : null}
      {action && check.status !== "ok" ? <span className="mt-1">{action}</span> : null}
    </span>
  );
}

/** Ringkasan di atas tabel: atlet yang kelasnya harus diganti / segera diganti. */
export function ClassAgeNotice({ rows, who }: { rows: { name: string; class: string; check: ClassCheck | null }[]; who: "klub" | "pengurus" }) {
  const invalid = rows.filter((r) => r.check?.status === "invalid");
  const soon = rows.filter((r) => r.check?.status === "soon");
  if (!invalid.length && !soon.length) return null;
  const how = who === "klub" ? "Ajukan ubah kelas melalui tombol Ajukan ubah." : "Gunakan tombol Ganti kelas di kolom Usia.";
  return (
    <div className="space-y-2 px-4 pt-3">
      {invalid.length ? (
        <Notice tone="danger">
          <b>{invalid.length} atlet tidak sesuai kelasnya.</b> Usia tidak boleh melebihi kelas junior (M/W10–20); kelas di atas usia boleh. {how}
          <ul className="mt-1 list-disc pl-5">{invalid.map((r) => <li key={r.name}>{r.name} ({r.class}): {r.check!.status === "invalid" ? r.check!.message : ""}</li>)}</ul>
        </Notice>
      ) : null}
      {soon.length ? (
        <Notice tone="warning">
          <b>{soon.length} atlet segera harus naik kelas.</b>
          <ul className="mt-1 list-disc pl-5">{soon.map((r) => <li key={r.name}>{r.name} ({r.class}): {r.check!.status === "soon" ? r.check!.message : ""}</li>)}</ul>
        </Notice>
      ) : null}
    </div>
  );
}

export { checkClass };
