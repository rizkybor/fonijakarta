import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import KlubNameForm from "@/components/admin/KlubNameForm";
import { submitKlubUpdate } from "../actions";

export const metadata: Metadata = { title: "Ubah Nama Klub" };

export default async function UbahKlubPage() {
  const session = await requireRole("klub");
  const supabase = await createServerSupabase();
  const { data: klub } = await supabase.from("klub").select("name").eq("id", session.klubId!).maybeSingle();

  return (
    <>
      <PageHeader title="Ajukan perubahan nama klub" description="Wilayah dan status pendaftaran hanya bisa diubah pengurus cabang." />
      <KlubNameForm action={submitKlubUpdate} initialName={klub?.name ?? ""} />
    </>
  );
}
