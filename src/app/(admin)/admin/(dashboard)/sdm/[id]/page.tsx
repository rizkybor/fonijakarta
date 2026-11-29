import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole, regionScope, assertRegion } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import SdmForm from "@/components/admin/SdmForm";
import type { SdmRow } from "@/lib/validations/sdm";
import { updateSdm } from "../actions";

export const metadata: Metadata = { title: "Ubah SDM" };

export default async function EditSdmPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const scope = regionScope(session);
  const { id } = await params;
  const supabase = await createServerSupabase();
  const [{ data }, { data: clubs }] = await Promise.all([
    supabase.from("sdm_tersertifikasi").select("*").eq("id", id).maybeSingle(),
    supabase.from("klub").select("name").order("name"),
  ]);
  if (!data) notFound();
  const sdm = data as SdmRow;
  assertRegion(session, sdm.region);

  return (
    <>
      <PageHeader title="Ubah SDM tersertifikasi" description={sdm.name} />
      <SdmForm action={updateSdm.bind(null, sdm.id)} lockedRegion={scope} initial={sdm} clubNames={(clubs ?? []).map((c) => c.name)} />
    </>
  );
}
