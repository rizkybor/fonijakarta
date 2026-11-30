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
  const [{ data: klub }, { data: priv }] = await Promise.all([
    supabase.from("klub").select("*").eq("id", session.klubId!).maybeSingle(),
    supabase.from("klub_private").select("chair_phone, secretary_phone, treasurer_phone").eq("klub_id", session.klubId!).maybeSingle(),
  ]);

  return (
    <>
      <PageHeader title="Ajukan perubahan profil klub" description="Nama, logo, banner, profil, kontak, dan susunan pengurus berlaku setelah disetujui pengurus cabang. Wilayah dan status pendaftaran hanya bisa diubah pengurus cabang." />
      <KlubNameForm action={submitKlubUpdate} initial={{ ...(klub ?? {}), name: klub?.name ?? "", logo: klub?.logo ?? null, banner: klub?.banner ?? null }} privateInitial={priv} />
    </>
  );
}
