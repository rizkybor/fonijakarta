import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import BeritaForm from "@/components/admin/BeritaForm";
import type { Berita } from "@/lib/validations/berita";
import { updateBerita } from "../actions";
import AuditTrail from "@/components/admin/AuditTrail";

export const metadata: Metadata = { title: "Ubah Berita" };

export default async function EditBeritaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("berita.manage");
  const { id } = await params;

  const supabase = await createServerSupabase();
  const { data } = await supabase.from("berita").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const berita = data as Berita;

  return (
    <>
      <PageHeader title="Ubah berita" description={berita.title} />
      <BeritaForm action={updateBerita.bind(null, berita.id)} initial={berita} />
      <AuditTrail row={berita} className="mt-5 max-w-2xl" />
    </>
  );
}
