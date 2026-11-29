import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import KlubNameForm from "@/components/admin/KlubNameForm";
import { submitKlubUpdate } from "../actions";

export const metadata: Metadata = { title: "Ubah Profil Klub" };

export default async function UbahKlubPage() {
  const session = await requireRole("klub");
  const supabase = await createServerSupabase();
  const { data: klub } = await supabase.from("klub").select("name, logo, banner").eq("id", session.klubId!).maybeSingle();

  return (
    <>
      <PageHeader title="Ajukan perubahan profil klub" description="Nama, logo, dan banner berlaku setelah disetujui pengurus cabang. Wilayah dan status pendaftaran hanya bisa diubah pengurus cabang." />
      <KlubNameForm action={submitKlubUpdate} initial={{ name: klub?.name ?? "", logo: klub?.logo ?? null, banner: klub?.banner ?? null }} />
    </>
  );
}
