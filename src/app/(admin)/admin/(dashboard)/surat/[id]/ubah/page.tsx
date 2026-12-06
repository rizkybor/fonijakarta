import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SuratForm from "@/components/admin/SuratForm";
import { ButtonLink } from "@/components/admin/ui";
import { todayJakarta } from "@/lib/events";
import { nomorSurat, type SuratRow } from "@/lib/validations/surat";
import { updateSurat } from "../../actions";
import { fetchNextNomor } from "../../next";

export const metadata: Metadata = { title: "Ubah Surat" };

export default async function SuratUbahPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("surat.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const [{ data }, nextNomor] = await Promise.all([
    supabase.from("surat").select("*, surat_files(id, path, name, size, mime)").eq("id", id).maybeSingle(),
    fetchNextNomor(),
  ]);
  if (!data) notFound();
  const r = data as unknown as SuratRow;
  return (
    <>
      <PageHeader title="Ubah surat" description={nomorSurat(r)} actions={<ButtonLink href={`/admin/surat/${r.id}`} variant="secondary"><ArrowLeft className="h-4 w-4" /> Kembali</ButtonLink>} />
      <SuratForm action={updateSurat.bind(null, r.id)} initial={r} folder={r.folder} today={todayJakarta()} nextNomor={nextNomor} />
    </>
  );
}
