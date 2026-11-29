import type { Metadata } from "next";
import { regionScope, requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import KlubForm from "@/components/admin/KlubForm";
import { createKlub } from "../actions";

export const metadata: Metadata = { title: "Tambah Klub" };

export default async function NewKlubPage() {
  const session = await requirePermission("klub.manage");
  const scope = regionScope(session);
  return (
    <>
      <PageHeader title="Tambah klub" description={scope ? `Klub baru di wilayah ${scope}. Setelah disimpan, Anda bisa menambahkan atlet.` : "Daftarkan klub baru beserta wilayah pembinaannya. Setelah disimpan, Anda bisa menambahkan atlet."} />
      <KlubForm action={createKlub} lockedRegion={scope} preview />
    </>
  );
}
