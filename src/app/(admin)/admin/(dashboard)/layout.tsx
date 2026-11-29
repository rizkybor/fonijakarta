import { requireAdmin } from "@/lib/auth/admin";
import AdminShell from "@/components/admin/AdminShell";
import { signOut } from "../login/actions";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireAdmin();
  const scope = session.role === "klub" ? session.klubName : session.region;

  return (
    <AdminShell email={session.email} role={session.role} permissions={session.permissions} scope={scope} pendingCount={session.pendingCount} submissionCount={session.submissionCount} unreadCount={session.unreadCount} reportCount={session.reportCount} signOutAction={signOut}>
      {children}
    </AdminShell>
  );
}
