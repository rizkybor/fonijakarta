import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import DelegasiForm from "@/components/admin/DelegasiForm";
import { createDelegation } from "../actions";

export const metadata: Metadata = { title: "Buat Delegasi" };

export default async function NewDelegasiPage() {
  await requirePermission("delegasi.manage");
  const supabase = await createServerSupabase();
  const { data: events } = await supabase.from("events").select("id, title").order("starts_at", { ascending: false, nullsFirst: false }).limit(100);
  return (
    <>
      <PageHeader title="Buat delegasi" description="Agenda di luar yang diikuti kontingen FONI DKI Jakarta." />
      <DelegasiForm action={createDelegation} events={events ?? []} />
    </>
  );
}
