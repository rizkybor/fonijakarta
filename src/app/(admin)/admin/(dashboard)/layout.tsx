import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import AdminShell from "@/components/admin/AdminShell";
import { signOut } from "../login/actions";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireAdmin();
  const supabase = await createServerSupabase();

  let pendingCount = 0;
  let scope: string | null = session.region;
  if (session.role !== "klub") {
    const { count } = await supabase.from("change_requests").select("id", { count: "exact", head: true }).eq("status", "pending");
    pendingCount = count ?? 0;
  } else if (session.klubId) {
    const { data } = await supabase.from("klub").select("name").eq("id", session.klubId).maybeSingle();
    scope = data?.name ?? null;
  }

  return (
    <AdminShell email={session.email} role={session.role} scope={scope} pendingCount={pendingCount} signOutAction={signOut}>
      {children}
    </AdminShell>
  );
}
