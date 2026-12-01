import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import GaleriForm from "@/components/admin/GaleriForm";
import { createGaleri } from "../actions";

export const metadata: Metadata = { title: "Tambah Kegiatan Galeri" };

export default async function NewGaleriPage() {
  await requirePermission("galeri.manage");
  return (
    <>
      <PageHeader title="Tambah kegiatan" description="Satu kegiatan = satu album foto di halaman Galeri." />
      <GaleriForm action={createGaleri} />
    </>
  );
}
