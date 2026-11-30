import type { Metadata } from "next";
import { regionScope, requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SdmForm from "@/components/admin/SdmForm";
import { createSdm } from "../actions";

export const metadata: Metadata = { title: "Tambah Tenaga Ahli" };

export default async function NewSdmPage() {
  const session = await requirePermission("sdm.manage");
  const scope = regionScope(session);
  const supabase = await createServerSupabase();
  const { data: clubs } = await supabase.from("klub").select("id, name, region, registered").order("region").order("name");

  return (
    <>
      <PageHeader title="Tambah tenaga ahli" description="Tersertifikasi maupun belum. Tenaga ahli tersertifikasi wajib melampirkan dokumen sertifikat." />
      <SdmForm action={createSdm} lockedRegion={scope} klubs={clubs ?? []} docFolder={crypto.randomUUID()} />
    </>
  );
}
