import { requireAdmin } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import Sidebar from "@/components/admin/Sidebar";
import { signOut } from "../login/actions";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireAdmin();

  let pendingCount = 0;
  let scope: string | null = null;
  if (session.role !== "klub") {
    const supabase = await createServerSupabase();
    const { count } = await supabase
      .from("change_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");
    pendingCount = count ?? 0;
    scope = session.region;
  } else if (session.klubId) {
    const supabase = await createServerSupabase();
    const { data } = await supabase.from("klub").select("name").eq("id", session.klubId).maybeSingle();
    scope = data?.name ?? null;
  }

  return (
    <div className="flex-1 flex flex-col md:flex-row">
      <Sidebar email={session.email} role={session.role} scope={scope} pendingCount={pendingCount} signOutAction={signOut} />
      <div className="flex-1 min-w-0 p-6 md:p-10">{children}</div>
    </div>
  );
}
