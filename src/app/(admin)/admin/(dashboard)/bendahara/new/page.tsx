import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import KasForm from "@/components/admin/KasForm";
import { todayJakarta } from "@/lib/events";
import { createKas } from "../actions";

export const metadata: Metadata = { title: "Catat Transaksi" };

export default async function KasNewPage() {
  await requirePermission("kas.manage");
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("kas_transactions").select("kategori").limit(1000);
  const categories = Array.from(new Set((data ?? []).map((r) => r.kategori as string))).sort((a, b) => a.localeCompare(b, "id"));
  return (
    <>
      <PageHeader title="Catat transaksi" description="Pemasukan atau pengeluaran kas beserta buktinya. Spreadsheet Buku Kas diperbarui otomatis setelah disimpan." />
      <KasForm action={createKas} folder={crypto.randomUUID()} categories={categories} today={todayJakarta()} />
    </>
  );
}
