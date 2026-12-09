import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Trash2, UserMinus, Inbox, KeyRound } from "lucide-react";
import { requireAccountScope } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import ActionButton from "@/components/admin/ActionButton";
import AkunForm from "@/components/admin/AkunForm";
import { EmptyState, IndexTd, Notice, Panel, PanelHeader, Table, TableWrap, Td, Th, buttonClass, trClass } from "@/components/admin/ui";
import FilterBar from "@/components/admin/FilterBar";
import { REGIONS } from "@/lib/regions";
import { ROLE_LABELS, type Role } from "@/lib/auth/roles";
import ResetPasswordButton from "@/components/admin/ResetPasswordButton";
import { createAccount, deleteAccount, removeRole, resetPassword } from "./actions";
import { fmtDate } from "@/lib/datetime";

export const metadata: Metadata = { title: "Akun" };

type Account = { user_id: string; email: string; role: Role; region: string | null; klub_id: string | null; klub_name: string | null; created_at: string };

const ROLE_ORDER = ["superadmin", "admin", "humas", "bendahara", "cabang", "klub"];
const SORTS: Record<string, (a: Account, b: Account) => number> = {
  email_asc: (a, b) => a.email.localeCompare(b.email),
  email_desc: (a, b) => b.email.localeCompare(a.email),
  role: (a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || (a.klub_name ?? "").localeCompare(b.klub_name ?? "") || a.email.localeCompare(b.email),
  newest: (a, b) => b.created_at.localeCompare(a.created_at),
  oldest: (a, b) => a.created_at.localeCompare(b.created_at),
};

export default async function AkunPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; region?: string; sort?: string; klub?: string }>;
}) {
  const session = await requireAccountScope();
  const full = session.accountScope === "all";
  const isSuper = session.role === "superadmin";
  const { q = "", role = "", region = "", sort = "role", klub: prefillKlub = "" } = await searchParams;
  const supabase = await createServerSupabase();
  let klubsQuery = supabase.from("klub").select("id, name, region, email").order("region").order("name");
  if (!full) klubsQuery = klubsQuery.eq("region", session.region ?? "");
  const [{ data: accountsData, error }, { data: klubsData }] = await Promise.all([supabase.rpc("list_admin_accounts"), klubsQuery]);
  const klubs = klubsData ?? [];
  // Cabang: hanya akun Pengurus Klub yang klubnya di wilayahnya (juga dibatasi list_admin_accounts di database).
  const regionKlubIds = new Set(klubs.map((k) => k.id));
  const all = ((accountsData ?? []) as Account[]).filter((a) => full || (a.role === "klub" && a.klub_id != null && regionKlubIds.has(a.klub_id)));
  const withoutAccount = full ? [] : klubs.filter((k) => !all.some((a) => a.klub_id === k.id));
  const needle = q.trim().toLowerCase();
  const accounts = all
    .filter((a) => !needle || a.email.toLowerCase().includes(needle) || (a.klub_name ?? "").toLowerCase().includes(needle))
    .filter((a) => !role || a.role === role)
    .filter((a) => !region || a.region === region || klubs.find((k) => k.id === a.klub_id)?.region === region)
    .sort(SORTS[sort] ?? SORTS.role);

  return (
    <>
      <PageHeader title="Akun" description={full
        ? "Buat akun, tetapkan peran, reset kata sandi. Superadmin, Admin, Pengurus Cabang per wilayah, Pengurus Klub (satu per klub)."
        : `Akun Pengurus Klub di wilayah ${session.region}: buat akun, reset kata sandi, cabut akses, atau hapus akun. Peran akun tidak bisa diubah dari sini.`} />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error.message}</Notice></div> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader title={`Akun terdaftar (${accounts.length}${accounts.length !== all.length ? ` dari ${all.length}` : ""})`} />
          <FilterBar
            fields={[
              { name: "q", label: "Cari email atau klub", type: "search", placeholder: "Cari email atau klub…" },
              ...(full ? [
                { name: "role", label: "Peran", type: "select" as const, options: (ROLE_ORDER as Role[]).map((r) => ({ value: r, label: ROLE_LABELS[r] })) },
                { name: "region", label: "Wilayah", type: "select" as const, options: REGIONS.map((r) => ({ value: r, label: r })) },
              ] : []),
              { name: "sort", label: "Urutkan", type: "select", options: [{ value: "role", label: full ? "Peran" : "Klub" }, { value: "email_asc", label: "Email A–Z" }, { value: "email_desc", label: "Email Z–A" }, { value: "newest", label: "Terbaru" }, { value: "oldest", label: "Terlama" }] },
            ]}
          />
          <TableWrap>
            <Table className="min-w-[560px]">
              <thead>
                <tr>
                  <Th align="right">No</Th>
                  <Th>Email</Th>
                  <Th>{full ? "Peran" : "Klub"}</Th>
                  {full ? <Th className="hidden md:table-cell">Cakupan</Th> : null}
                  <Th className="hidden lg:table-cell">Dibuat</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {accounts.length === 0 ? (
                  <tr><td colSpan={6}><EmptyState icon={<Inbox />} title={all.length ? "Tidak ada akun yang cocok" : "Belum ada akun"} description={all.length ? "Ubah kata kunci atau filter." : "Buat akun lewat form di samping."} /></td></tr>
                ) : accounts.map((a, i) => (
                  <tr key={a.user_id} className={trClass}>
                    <IndexTd n={i + 1} />
                    <Td className="font-medium text-slate-900">{a.email}{a.user_id === session.userId ? <span className="ml-1.5 text-[11px] font-normal text-slate-400">(Anda)</span> : null}</Td>
                    <Td>{full ? (ROLE_LABELS[a.role] ?? a.role) : (a.klub_name ?? "–")}</Td>
                    {full ? <Td className="hidden md:table-cell">{a.region ?? a.klub_name ?? "Semua"}</Td> : null}
                    <Td className="hidden lg:table-cell whitespace-nowrap text-slate-500">{fmtDate(a.created_at)}</Td>
                    <Td align="right">
                      <div className="flex items-start justify-end gap-0.5">
                        {/* Non-superadmin: tidak mereset sandi superadmin maupun akun sendiri (pakai menu Ganti sandi). */}
                        {isSuper || (a.role !== "superadmin" && a.user_id !== session.userId) ? <ResetPasswordButton email={a.email} action={resetPassword.bind(null, a.user_id)} /> : null}
                        {a.user_id !== session.userId && a.role !== "superadmin" ? (
                          <>
                            {full ? <Link href={`/admin/akun/${a.user_id}`} className={buttonClass("ghost", "sm", "px-2")} title="Ubah peran" aria-label="Ubah peran"><Pencil className="h-3.5 w-3.5" /></Link> : null}
                            <ActionButton action={removeRole.bind(null, a.user_id)} title="Cabut akses?" confirm={`${a.email} tidak bisa masuk admin lagi, tetapi user-nya tetap ada di Auth.`} confirmLabel="Cabut akses">
                              <UserMinus className="h-3.5 w-3.5" /> Cabut
                            </ActionButton>
                            <ActionButton action={deleteAccount.bind(null, a.user_id)} title="Hapus akun?" confirm={`${a.email} dihapus sepenuhnya dari Supabase Auth. Tidak bisa dibatalkan.`} confirmLabel="Ya, hapus akun" variant="danger">
                              <Trash2 className="h-3.5 w-3.5" aria-label="Hapus akun"><title>Hapus akun</title></Trash2>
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
        <AkunForm action={createAccount} roles={full ? undefined : ["klub"]} description={full ? undefined : `Akun Pengurus Klub untuk klub di wilayah ${session.region}. Satu akun per klub; email yang sudah dipakai akun lain tidak bisa digunakan.`} klubs={klubs} defaultKlubId={klubs.some((k) => k.id === prefillKlub) ? prefillKlub : undefined} takenRegions={all.filter((a) => a.role === "cabang" && a.region).map((a) => a.region as string)} takenKlubIds={all.filter((a) => a.role === "klub" && a.klub_id).map((a) => a.klub_id as string)} />
      </div>
      {!full ? (
        <Panel className="mt-6">
          <PanelHeader title={`Klub tanpa akun (${withoutAccount.length})`} description="Klik Buat akun untuk mengisi form dengan klub tersebut." />
          {withoutAccount.length ? (
            <ul className="divide-y divide-slate-100">
              {withoutAccount.map((k) => (
                <li key={k.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span className="text-[13px] font-medium text-slate-800">{k.name}</span>
                  <Link href={`/admin/akun?klub=${k.id}`} className={buttonClass("secondary", "sm")}><KeyRound className="h-3.5 w-3.5" /> Buat akun</Link>
                </li>
              ))}
            </ul>
          ) : <p className="px-4 py-3 text-[13px] text-slate-500">Semua klub di wilayah Anda sudah memiliki akun.</p>}
        </Panel>
      ) : null}
    </>
  );
}
