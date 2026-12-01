import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import GaleriForm from "@/components/admin/GaleriForm";
import AuditTrail from "@/components/admin/AuditTrail";
import { ButtonLink } from "@/components/admin/ui";
import type { GaleriAlbum } from "@/lib/galeri";
import { updateGaleri } from "../actions";

export const metadata: Metadata = { title: "Ubah Kegiatan Galeri" };

export default async function EditGaleriPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("galeri.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("galeri_kegiatan").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const album = data as GaleriAlbum;
  return (
    <>
      <PageHeader title="Ubah kegiatan" description={album.title} actions={album.is_published ? <ButtonLink href={`/galeri/${album.slug}`} target="_blank" variant="secondary">Lihat di situs</ButtonLink> : null} />
      <GaleriForm action={updateGaleri.bind(null, album.id)} initial={album} />
      <AuditTrail row={album} className="mt-5 max-w-2xl" />
    </>
  );
}
