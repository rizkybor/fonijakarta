import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { regionScope, assertRegion, requirePermission, canManageRow } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import { ButtonLink } from "@/components/admin/ui";
import { IdCard } from "lucide-react";
import SdmForm from "@/components/admin/SdmForm";
import type { SdmDocument, SdmRow } from "@/lib/validations/sdm";
import { updateSdm } from "../actions";
import AuditTrail from "@/components/admin/AuditTrail";
import ReadOnlyNotice from "@/components/admin/ReadOnlyNotice";

export const metadata: Metadata = { title: "Ubah Tenaga Ahli" };

export default async function EditSdmPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePermission("sdm.manage");
  const scope = regionScope(session);
  const { id } = await params;
  const supabase = await createServerSupabase();
  const [{ data }, { data: clubs }, { data: docs }] = await Promise.all([
    supabase.from("sdm_tersertifikasi").select("*").eq("id", id).maybeSingle(),
    supabase.from("klub").select("id, name, region, registered").order("region").order("name"),
    supabase.from("sdm_documents").select("id, path, name, size, mime, created_at").eq("sdm_id", id).order("created_at"),
  ]);
  if (!data) notFound();
  const sdm = data as SdmRow;
  assertRegion(session, sdm.region);

  return (
    <>
      <PageHeader title="Ubah tenaga ahli" description={sdm.member_no ? `${sdm.name} · ${sdm.member_no}` : sdm.name} actions={<ButtonLink href={`/admin/sdm/${sdm.id}/kartu`} variant="secondary" target="_blank"><IdCard className="h-4 w-4" /> FIDI (PDF)</ButtonLink>} />
      {canManageRow(session, sdm.created_by) ? null : <ReadOnlyNotice what="Data SDM ini" />}
      <SdmForm action={updateSdm.bind(null, sdm.id)} lockedRegion={scope} initial={sdm} klubs={clubs ?? []} docFolder={sdm.doc_folder ?? crypto.randomUUID()} documents={(docs ?? []) as SdmDocument[]} readOnly={!canManageRow(session, sdm.created_by)} />
      <AuditTrail row={sdm} className="mt-5 max-w-2xl" />
    </>
  );
}
