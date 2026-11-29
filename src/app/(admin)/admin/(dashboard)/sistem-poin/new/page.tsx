import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import PointSystemForm from "@/components/admin/PointSystemForm";
import { createPointSystem } from "../actions";

export const metadata: Metadata = { title: "Tambah Sistem Poin" };

export default async function NewPointSystemPage() {
  await requireRole("superadmin", "admin");
  return (
    <>
      <PageHeader title="Tambah sistem poin" description="Contoh: JOS (Jakarta Orienteering Series), Poin Kejurprov." />
      <PointSystemForm action={createPointSystem} />
    </>
  );
}
