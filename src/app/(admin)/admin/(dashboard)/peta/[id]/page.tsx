import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { regionScope, assertRegion, requirePermission, canManageRow } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import PetaForm from "@/components/admin/PetaForm";
import { fetchMapperNames } from "../mappers";
import type { PetaRow } from "@/lib/validations/peta";
import { updatePeta } from "../actions";
import AuditTrail from "@/components/admin/AuditTrail";
import ReadOnlyNotice from "@/components/admin/ReadOnlyNotice";

export const metadata: Metadata = { title: "Ubah Peta" };

export default async function EditPetaPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("peta.manage");
  const scope = regionScope(session);
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("galeripeta").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const peta = data as PetaRow;
  const mapperNames = await fetchMapperNames(supabase);
  assertRegion(session, peta.region);

  return (
    <>
      <PageHeader title="Ubah peta" description={peta.name} />
      {canManageRow(session, peta.created_by) ? null : <ReadOnlyNotice what="Peta ini" />}
      <PetaForm mapperSuggestions={mapperNames} action={updatePeta.bind(null, peta.id)} lockedRegion={scope} initial={peta} readOnly={!canManageRow(session, peta.created_by)} />
      <AuditTrail row={peta} className="mt-5 max-w-2xl" />
    </>
  );
}
