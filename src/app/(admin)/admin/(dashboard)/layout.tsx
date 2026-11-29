import { requireAdmin } from "@/lib/auth/admin";
import Sidebar from "@/components/admin/Sidebar";
import { signOut } from "../login/actions";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireAdmin();

  return (
    <div className="flex-1 flex flex-col md:flex-row">
      <Sidebar email={session.email} signOutAction={signOut} />
      <div className="flex-1 min-w-0 p-6 md:p-10">{children}</div>
    </div>
  );
}
