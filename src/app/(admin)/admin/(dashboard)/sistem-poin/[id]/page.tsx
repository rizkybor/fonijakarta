import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import PointSystemForm from "@/components/admin/PointSystemForm";
import type { PointSystem } from "@/lib/points";
import { updatePointSystem } from "../actions";
import AuditTrail from "@/components/admin/AuditTrail";

export const metadata: Metadata = { title: "Ubah Sistem Poin" };

export default async function EditPointSystemPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("sistem_poin.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("point_systems").select("id, code, name, description, is_active, sort_order, created_at, created_by, updated_at, updated_by").eq("id", id).maybeSingle();
  if (!data) notFound();
  const row = data as PointSystem;
  return (
    <>
      <PageHeader title="Ubah sistem poin" description={row.name} />
      <PointSystemForm action={updatePointSystem.bind(null, row.id)} initial={row} />
      <AuditTrail row={row as unknown as import("@/components/admin/AuditTrail").AuditRow} className="mt-5 max-w-2xl" />
    </>
  );
}
