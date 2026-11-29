import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import ArchiveForm from "@/components/admin/ArchiveForm";
import { createArchive } from "../actions";

export const metadata: Metadata = { title: "Tambah Arsip" };

export default async function NewArsipPage() {
  await requirePermission("arsip.manage");
  return (
    <>
      <PageHeader title="Tambah arsip" description="Isi metadata agar dokumen mudah dicari kembali." />
      <ArchiveForm action={createArchive} folder={crypto.randomUUID()} />
    </>
  );
}
