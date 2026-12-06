import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import KasForm from "@/components/admin/KasForm";
import { ButtonLink } from "@/components/admin/ui";
import { todayJakarta } from "@/lib/events";
import type { KasRow } from "@/lib/validations/kas";
import { updateKas } from "../../actions";

export const metadata: Metadata = { title: "Ubah Transaksi" };

export default async function KasUbahPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("kas.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const [{ data }, { data: cats }] = await Promise.all([
    supabase.from("kas_transactions").select("*, kas_files(id, path, name, size, mime)").eq("id", id).maybeSingle(),
    supabase.from("kas_transactions").select("kategori").limit(1000),
  ]);
  if (!data) notFound();
  const r = data as unknown as KasRow;
  const categories = Array.from(new Set((cats ?? []).map((c) => c.kategori as string))).sort((a, b) => a.localeCompare(b, "id"));
  return (
    <>
      <PageHeader title="Ubah transaksi" description={r.keterangan} actions={<ButtonLink href={`/admin/bendahara/${r.id}`} variant="secondary"><ArrowLeft className="h-4 w-4" /> Kembali</ButtonLink>} />
      <KasForm action={updateKas.bind(null, r.id)} initial={r} folder={r.folder} categories={categories} today={todayJakarta()} />
    </>
  );
}
