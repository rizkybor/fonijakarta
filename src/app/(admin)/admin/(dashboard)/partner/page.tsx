import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { Plus, Pencil } from "lucide-react";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import SavedNotice from "@/components/admin/SavedNotice";
import { PARTNER_KINDS, type PartnerRow } from "@/lib/validations/partner";
import { deletePartner } from "./actions";

export const metadata: Metadata = { title: "Mitra & Sponsor" };

export default async function AdminPartnerPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requireRole("superadmin");
  const { saved } = await searchParams;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("partners")
    .select("id, kind, name, logo, link, tier, is_active, sort_order")
    .order("kind")
    .order("sort_order")
    .limit(200);
  const rows = (data ?? []) as Omit<PartnerRow, "created_at" | "updated_at">[];

  return (
    <>
      <PageHeader
        title="Mitra & Sponsor"
        description="Logo pendukung di beranda dan daftar sponsor di sidebar berita."
        actions={
          <Link href="/admin/partner/new" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-foni-navy text-white text-sm font-bold hover:bg-foni-stardust">
            <Plus className="w-4 h-4" /> Tambah
          </Link>
        }
      />
      <SavedNotice show={Boolean(saved)} error={error?.message} />

      <div className="space-y-4">
        {PARTNER_KINDS.map((k) => {
          const items = rows.filter((r) => r.kind === k.value);
          return (
            <section key={k.value} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <h2 className="px-4 py-3 bg-slate-50 text-xs font-bold uppercase tracking-widest text-slate-500">{k.label}</h2>
              <table className="w-full text-sm">
                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <tr><td className="px-4 py-8 text-center text-slate-500">Belum ada.</td></tr>
                  ) : items.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 w-16 text-xs text-slate-400 tabular-nums">{r.sort_order}</td>
                      <td className="px-4 py-3 w-24">
                        <div className="relative w-16 h-10 rounded-lg bg-slate-100 overflow-hidden">
                          {r.logo ? <Image src={r.logo} alt="" fill unoptimized className="object-contain p-1" /> : null}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{r.name}</div>
                        <div className="text-xs text-slate-400">{r.tier ?? ""}{r.link ? ` · ${r.link}` : ""}</div>
                      </td>
                      <td className="px-4 py-3">
                        {r.is_active ? (
                          <span className="inline-flex px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">Tampil</span>
                        ) : (
                          <span className="inline-flex px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-bold">Disembunyikan</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link href={`/admin/partner/${r.id}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-foni-navy hover:bg-slate-100"><Pencil className="w-3.5 h-3.5" /> Ubah</Link>
                          <DeleteButton label={r.name} action={deletePartner.bind(null, r.id)} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          );
        })}
      </div>
    </>
  );
}
