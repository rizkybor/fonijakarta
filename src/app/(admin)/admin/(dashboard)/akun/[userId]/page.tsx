import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireAccountScope } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import RoleForm from "@/components/admin/RoleForm";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { updateAccountRole } from "../actions";

export const metadata: Metadata = { title: "Ubah Peran Akun" };

type Account = { user_id: string; email: string; role: Role; region: string | null; klub_id: string | null };

export default async function EditAkunPage({ params }: { params: Promise<{ userId: string }> }) {
  const session = await requireAccountScope(true);
  const { userId } = await params;
  const supabase = await createServerSupabase();
  const [{ data: accounts }, { data: klubs }] = await Promise.all([
    supabase.rpc("list_admin_accounts"),
    supabase.from("klub").select("id, name, region").order("region").order("name"),
  ]);
  const account = (accounts as Account[] | null)?.find((a) => a.user_id === userId);
  if (!account) notFound();
  if (account.role === "superadmin" || account.user_id === session.userId) redirect("/admin/akun");

  return (
    <>
      <PageHeader title="Ubah peran akun" description={`${account.email} · saat ini ${ROLE_LABELS[account.role]}`} />
      <RoleForm action={updateAccountRole.bind(null, account.user_id)} initial={account} klubs={klubs ?? []} />
    </>
  );
}
