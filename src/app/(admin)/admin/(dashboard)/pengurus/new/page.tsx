import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import PengurusForm from "@/components/admin/PengurusForm";
import { createPengurus } from "../actions";

export const metadata: Metadata = { title: "Tambah Pengurus" };

export default async function NewPengurusPage() {
  await requirePermission("pengurus.manage");
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("pengurus").select("level, sort_order").order("sort_order");
  const rows = data ?? [];
  const levels = Array.from(new Set(rows.map((r) => r.level)));
  const nextOrder = rows.length ? Math.max(...rows.map((r) => r.sort_order)) + 1 : 100;

  return (
    <>
      <PageHeader title="Tambah pengurus" />
      <PengurusForm action={createPengurus} levels={levels} nextOrder={nextOrder} />
    </>
  );
}
