import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ActionButton from "@/components/admin/ActionButton";
import AkunForm from "@/components/admin/AkunForm";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { assignRole, removeRole } from "./actions";

export const metadata: Metadata = { title: "Akun" };

type Account = { user_id: string; email: string; role: Role; region: string | null; klub_id: string | null; klub_name: string | null; created_at: string };

export default async function AkunPage() {
  const session = await requireRole("superadmin");
  const supabase = await createServerSupabase();
  const [{ data: accountsData, error }, { data: klubsData }] = await Promise.all([
    supabase.rpc("list_admin_accounts"),
    supabase.from("klub").select("id, name, region").order("region").order("name"),
  ]);
  const accounts = (accountsData ?? []) as Account[];
  const klubs = klubsData ?? [];

  return (
    <>
      <PageHeader title="Akun" description="Level akses: Superadmin, Admin, Pengurus Cabang per wilayah, dan Pengurus Klub (satu per klub)." />
      {error ? <p className="mb-4 text-sm text-red-600">Gagal memuat: {error.message}</p> : null}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-widest text-slate-500">
              <tr>
                <th className="text-left font-bold px-4 py-3">Email</th>
                <th className="text-left font-bold px-4 py-3">Peran</th>
                <th className="text-left font-bold px-4 py-3 hidden md:table-cell">Cakupan</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {accounts.map((a) => (
                <tr key={a.user_id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-semibold text-slate-900">{a.email}{a.user_id === session.userId ? <span className="ml-2 text-[11px] text-slate-400">(Anda)</span> : null}</td>
                  <td className="px-4 py-3 text-slate-600">{ROLE_LABELS[a.role] ?? a.role}</td>
                  <td className="px-4 py-3 text-slate-600 hidden md:table-cell">{a.region ?? a.klub_name ?? "Semua"}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end">
                      {a.user_id !== session.userId ? (
                        <ActionButton action={removeRole.bind(null, a.user_id)} confirm={`Cabut akses ${a.email}? User tetap ada di Auth tapi tidak bisa masuk admin.`} className="text-red-600 hover:bg-red-50">
                          <Trash2 className="w-3.5 h-3.5" /> Cabut
                        </ActionButton>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <AkunForm action={assignRole} klubs={klubs} />
      </div>
    </>
  );
}
