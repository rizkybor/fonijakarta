import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";

export const metadata: Metadata = { title: "SDM Tersertifikasi" };

export default async function Page() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="SDM Tersertifikasi" description="Modul ini akan tersedia di fase berikutnya." />
      <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
        Belum ada antarmuka. Sementara kelola lewat Supabase Dashboard.
      </div>
    </>
  );
}
