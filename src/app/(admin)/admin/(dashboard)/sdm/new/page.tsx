import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SdmForm from "@/components/admin/SdmForm";
import { createSdm } from "../actions";

export const metadata: Metadata = { title: "Tambah SDM" };

export default async function NewSdmPage() {
  await requireAdmin();
  const supabase = await createServerSupabase();
  const { data: clubs } = await supabase.from("klub").select("name").order("name");

  return (
    <>
      <PageHeader title="Tambah SDM tersertifikasi" />
      <SdmForm action={createSdm} clubNames={(clubs ?? []).map((c) => c.name)} />
    </>
  );
}
