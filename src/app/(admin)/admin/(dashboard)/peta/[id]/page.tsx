import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole, regionScope, assertRegion } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import PetaForm from "@/components/admin/PetaForm";
import type { PetaRow } from "@/lib/validations/peta";
import { updatePeta } from "../actions";

export const metadata: Metadata = { title: "Ubah Peta" };

export default async function EditPetaPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireRole("superadmin", "admin", "cabang");
  const scope = regionScope(session);
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("galeripeta").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const peta = data as PetaRow;
  assertRegion(session, peta.region);

  return (
    <>
      <PageHeader title="Ubah peta" description={peta.name} />
      <PetaForm action={updatePeta.bind(null, peta.id)} lockedRegion={scope} initial={peta} />
    </>
  );
}
