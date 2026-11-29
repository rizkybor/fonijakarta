import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DelegasiForm from "@/components/admin/DelegasiForm";
import type { DelegationRow } from "@/lib/validations/delegasi";
import { updateDelegation } from "../../actions";

export const metadata: Metadata = { title: "Ubah Delegasi" };

export default async function EditDelegasiPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("delegasi.manage");
  const { id } = await params;
  const supabase = await createServerSupabase();
  const [{ data }, { data: events }] = await Promise.all([
    supabase.from("delegations").select("*").eq("id", id).maybeSingle(),
    supabase.from("events").select("id, title").order("starts_at", { ascending: false, nullsFirst: false }).limit(100),
  ]);
  if (!data) notFound();
  const row = data as DelegationRow;
  return (
    <>
      <PageHeader title="Ubah delegasi" description={row.name} />
      <DelegasiForm action={updateDelegation.bind(null, row.id)} initial={row} events={events ?? []} />
    </>
  );
}
