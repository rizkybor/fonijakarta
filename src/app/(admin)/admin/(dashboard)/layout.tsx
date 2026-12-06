import { requireAdmin } from "@/lib/auth/admin";
import AdminShell from "@/components/admin/AdminShell";
import { signOut } from "../login/actions";
import { pengcabLogo } from "@/lib/pengcab";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await requireAdmin();
  const scope = session.role === "klub" ? session.klubName : session.region;
  // Foto profil akun Pengcab: logo Pengcab sesuai wilayahnya
  const avatar = session.role === "cabang" ? pengcabLogo(session.region) : null;

  return (
    <AdminShell email={session.email} role={session.role} permissions={session.permissions} scope={scope} avatar={avatar} pendingCount={session.pendingCount} submissionCount={session.submissionCount} unreadCount={session.unreadCount} reportCount={session.reportCount} signOutAction={signOut}>
      {children}
    </AdminShell>
  );
}
