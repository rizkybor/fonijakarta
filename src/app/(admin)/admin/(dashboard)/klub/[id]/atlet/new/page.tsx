import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import AthleteForm from "@/components/admin/AthleteForm";
import { createAthlete } from "../../../actions";

export const metadata: Metadata = { title: "Tambah Atlet" };

export default async function NewAthletePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createServerSupabase();
  const { data: klub } = await supabase.from("klub").select("id, name").eq("id", id).maybeSingle();
  if (!klub) notFound();

  return (
    <>
      <PageHeader title="Tambah atlet" description={klub.name} />
      <AthleteForm action={createAthlete.bind(null, klub.id)} klubId={klub.id} />
    </>
  );
}
