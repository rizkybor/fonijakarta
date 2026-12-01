import type { Metadata } from "next";
import { regionScope, requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import PetaForm from "@/components/admin/PetaForm";
import { fetchMapperNames } from "../mappers";
import { createServerSupabase } from "@/lib/supabase/server";
import { createPeta } from "../actions";

export const metadata: Metadata = { title: "Tambah Peta" };

export default async function NewPetaPage() {
  const session = await requirePermission("peta.manage");
  const scope = regionScope(session);
  const mapperNames = await fetchMapperNames(await createServerSupabase());
  return (
    <>
      <PageHeader title="Tambah peta" />
      <PetaForm mapperSuggestions={mapperNames} action={createPeta} lockedRegion={scope} />
    </>
  );
}
