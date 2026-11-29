import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import PasswordForm from "@/components/admin/PasswordForm";
import { ROLE_LABELS } from "@/lib/auth/roles";

export const metadata: Metadata = { title: "Ubah Kata Sandi" };

export default async function SandiPage() {
  const session = await requireAdmin();
  return (
    <>
      <PageHeader title="Ubah kata sandi" description={`${session.email} · ${ROLE_LABELS[session.role]}. Berlaku untuk semua peran; superadmin tetap bisa mereset sandi akun lain dari menu Akun.`} />
      <PasswordForm email={session.email} />
    </>
  );
}
