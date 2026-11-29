import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import PengurusForm from "@/components/admin/PengurusForm";
import type { PengurusRow } from "@/lib/validations/pengurus";
import { updatePengurus } from "../actions";
import AuditTrail from "@/components/admin/AuditTrail";

export const metadata: Metadata = { title: "Ubah Pengurus" };

export default async function EditPengurusPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("pengurus.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const [{ data }, { data: all }] = await Promise.all([
    supabase.from("pengurus").select("*").eq("id", id).maybeSingle(),
    supabase.from("pengurus").select("level").order("sort_order"),
  ]);
  if (!data) notFound();
  const row = data as PengurusRow;
  const levels = Array.from(new Set((all ?? []).map((r) => r.level)));

  return (
    <>
      <PageHeader title="Ubah pengurus" description={row.name} />
      <PengurusForm action={updatePengurus.bind(null, row.id)} initial={row} levels={levels} nextOrder={row.sort_order} />
      <AuditTrail row={row} className="mt-5 max-w-2xl" />
    </>
  );
}
