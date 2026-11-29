import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import PartnerForm from "@/components/admin/PartnerForm";
import type { PartnerRow } from "@/lib/validations/partner";
import { updatePartner } from "../actions";
import AuditTrail from "@/components/admin/AuditTrail";

export const metadata: Metadata = { title: "Ubah Mitra" };

export default async function EditPartnerPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("partner.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("partners").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const row = data as PartnerRow;

  return (
    <>
      <PageHeader title="Ubah mitra / sponsor" description={row.name} />
      <PartnerForm action={updatePartner.bind(null, row.id)} initial={row} />
      <AuditTrail row={row} className="mt-5 max-w-2xl" />
    </>
  );
}
