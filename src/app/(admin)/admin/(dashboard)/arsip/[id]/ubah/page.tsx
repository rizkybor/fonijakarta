import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ArchiveForm from "@/components/admin/ArchiveForm";
import { ButtonLink } from "@/components/admin/ui";
import type { ArchiveRow } from "@/lib/validations/arsip";
import { updateArchive } from "../../actions";

export const metadata: Metadata = { title: "Ubah Arsip" };

export default async function ArsipUbahPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("arsip.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("archives").select("*, archive_files(id, path, name, size, mime)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data as unknown as ArchiveRow;
  return (
    <>
      <PageHeader title="Ubah arsip" description={r.title} actions={<ButtonLink href={`/admin/arsip/${r.id}`} variant="secondary"><ArrowLeft className="h-4 w-4" /> Kembali ke arsip</ButtonLink>} />
      <ArchiveForm action={updateArchive.bind(null, r.id)} initial={r} folder={r.folder} />
    </>
  );
}
