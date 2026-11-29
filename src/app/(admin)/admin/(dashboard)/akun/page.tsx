import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Trash2, UserMinus, Inbox } from "lucide-react";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ActionButton from "@/components/admin/ActionButton";
import AkunForm from "@/components/admin/AkunForm";
import { EmptyState, IndexTd, Notice, Panel, PanelHeader, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import ResetPasswordButton from "@/components/admin/ResetPasswordButton";
import { createAccount, deleteAccount, removeRole, resetPassword } from "./actions";

export const metadata: Metadata = { title: "Akun" };

type Account = { user_id: string; email: string; role: Role; region: string | null; klub_id: string | null; klub_name: string | null; created_at: string };

export default async function AkunPage() {
  const session = await requireRole("superadmin");
  const supabase = await createServerSupabase();
  const [{ data: accountsData, error }, { data: klubsData }] = await Promise.all([
    supabase.rpc("list_admin_accounts"),
    supabase.from("klub").select("id, name, region").order("region").order("name"),
  ]);
  const accounts = (accountsData ?? []) as Account[];
  const klubs = klubsData ?? [];

  return (
    <>
      <PageHeader title="Akun" description="Buat akun, tetapkan peran, reset kata sandi. Superadmin, Admin, Pengurus Cabang per wilayah, Pengurus Klub (satu per klub)." />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error.message}</Notice></div> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader title={`Akun terdaftar (${accounts.length})`} />
          <TableWrap>
            <Table className="min-w-[560px]">
              <thead>
                <tr>
                  <Th align="right">No</Th>
                  <Th>Email</Th>
                  <Th>Peran</Th>
                  <Th className="hidden md:table-cell">Cakupan</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {accounts.length === 0 ? (
                  <tr><td colSpan={5}><EmptyState icon={<Inbox />} title="Belum ada akun" description="Buat akun lewat form di samping." /></td></tr>
                ) : accounts.map((a, i) => (
                  <tr key={a.user_id} className={trClass}>
                    <IndexTd n={i + 1} />
                    <Td className="font-medium text-slate-900">{a.email}{a.user_id === session.userId ? <span className="ml-1.5 text-[11px] font-normal text-slate-400">(Anda)</span> : null}</Td>
                    <Td>{ROLE_LABELS[a.role] ?? a.role}</Td>
                    <Td className="hidden md:table-cell">{a.region ?? a.klub_name ?? "Semua"}</Td>
                    <Td align="right">
                      <div className="flex items-start justify-end gap-0.5">
                        <ResetPasswordButton email={a.email} action={resetPassword.bind(null, a.user_id)} />
                        {a.user_id !== session.userId && a.role !== "superadmin" ? (
                          <>
                            <Link href={`/admin/akun/${a.user_id}`} className={buttonClass("ghost", "sm")}><Pencil className="h-3.5 w-3.5" /> Ubah peran</Link>
                            <ActionButton action={removeRole.bind(null, a.user_id)} confirm={`Cabut akses ${a.email}?\nUser tetap ada di Auth tapi tidak bisa masuk admin.`}>
                              <UserMinus className="h-3.5 w-3.5" /> Cabut
                            </ActionButton>
                            <ActionButton action={deleteAccount.bind(null, a.user_id)} confirm={`Hapus akun ${a.email} sepenuhnya dari Supabase Auth?\nTidak bisa dibatalkan.`} variant="danger">
                              <Trash2 className="h-3.5 w-3.5" /> Hapus
                            </ActionButton>
                          </>
                        ) : null}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
        <AkunForm action={createAccount} klubs={klubs} />
      </div>
    </>
  );
}
