import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import BeritaForm from "@/components/admin/BeritaForm";
import { createBerita } from "../actions";

export const metadata: Metadata = { title: "Tulis Berita" };

export default async function NewBeritaPage() {
  await requireRole("superadmin", "admin");
  return (
    <>
      <PageHeader title="Tulis berita" description="Artikel baru untuk halaman Berita." />
      <BeritaForm action={createBerita} />
    </>
  );
}
