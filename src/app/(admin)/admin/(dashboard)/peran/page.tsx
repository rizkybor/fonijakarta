import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { canManageRoles, requireAdmin } from "@/lib/auth/admin";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import { Badge, Notice, Panel, PanelBody, PanelHeader } from "@/components/admin/ui";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/auth/roles";
import { CONFIGURABLE_ROLES, FIXED_RIGHTS, PERMISSIONS, isPermissionKey, type ConfigurableRole, type PermissionKey } from "@/lib/auth/permissions";
import PermissionMatrix from "./PermissionMatrix";

export const metadata: Metadata = { title: "Peran & Hak Akses" };

type Account = { user_id: string; email: string; role: Role; region: string | null; klub_name: string | null };

export default async function PeranPage() {
  const session = await requireAdmin();
  if (!canManageRoles(session)) redirect("/admin?forbidden=1");
  const isSuper = session.role === "superadmin";
  const supabase = await createServerSupabase();
  const [{ data: rows, error }, { data: accountsData }] = await Promise.all([
    supabase.from("role_permissions").select("role, key, allowed"),
    supabase.rpc("list_admin_accounts"),
  ]);
  const grants: Record<ConfigurableRole, PermissionKey[]> = { admin: [], humas: [], bendahara: [], cabang: [], klub: [] };
  for (const r of (rows ?? []) as { role: ConfigurableRole; key: string; allowed: boolean }[]) {
    if (r.allowed && isPermissionKey(r.key) && (CONFIGURABLE_ROLES as readonly string[]).includes(r.role)) grants[r.role].push(r.key);
  }
  const accounts = ((accountsData ?? []) as Account[]);
  const byRole = (role: Role) => accounts.filter((a) => a.role === role);

  return (
    <>
      <PageHeader title="Peran & hak akses" description="Tentukan menu dan tindakan yang boleh dilakukan setiap peran. Perubahan berlaku seketika untuk semua akun dengan peran tersebut, di aplikasi maupun di database." />
      {error ? <div className="mb-4"><Notice tone="danger">Gagal memuat: {error.message}. Pastikan migrasi 1800 sudah dijalankan.</Notice></div> : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Panel>
            <PanelHeader title="Matriks hak akses" description={`Superadmin selalu memiliki semua hak. Hak Pengurus Cabang tetap dibatasi ke wilayahnya.${isSuper ? "" : " Hak Akun dan Peran & hak hanya bisa diubah superadmin."}`} />
            <PermissionMatrix grants={grants} isSuperadmin={isSuper} />
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel>
            <PanelHeader title="Akun per peran" description="Hak di matriks berlaku untuk seluruh akun di peran tersebut." />
            <ul className="divide-y divide-slate-100">
              {ROLES.map((role) => {
                const list = byRole(role);
                return (
                  <li key={role} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[13px] font-semibold text-foni-navy">{ROLE_LABELS[role]}</div>
                      <Badge tone={list.length ? "info" : "neutral"}>{list.length} akun</Badge>
                    </div>
                    <ul className="mt-1.5 space-y-1 text-[12px] text-slate-500">
                      {FIXED_RIGHTS[role].map((t) => <li key={t} className="flex gap-1.5"><ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-foni-orange" />{t}</li>)}
                      {role !== "superadmin" ? (
                        <li className="flex gap-1.5"><ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-foni-orange" />{grants[role as ConfigurableRole].length} dari {PERMISSIONS.length} hak di matriks</li>
                      ) : null}
                    </ul>
                    {list.length ? (
                      <ul className="mt-2 space-y-0.5">
                        {list.slice(0, 6).map((a) => (
                          <li key={a.user_id} className="truncate text-[12px] text-slate-700">
                            {a.role !== "superadmin" && a.user_id !== session.userId ? <Link href={`/admin/akun/${a.user_id}`} className="hover:text-foni-navy hover:underline">{a.email}</Link> : a.email}
                            {a.region || a.klub_name ? <span className="text-slate-400"> · {a.klub_name ?? a.region}</span> : null}
                          </li>
                        ))}
                        {list.length > 6 ? <li className="text-[12px] text-slate-400">+{list.length - 6} akun lainnya</li> : null}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <PanelBody className="border-t border-slate-100">
              <Link href="/admin/akun" className="inline-flex items-center gap-1 text-[12.5px] font-medium text-foni-navy hover:underline">Kelola akun <ArrowUpRight className="h-3.5 w-3.5" /></Link>
            </PanelBody>
          </Panel>
          <Notice tone="info">Hak per akun mengikuti perannya. Untuk memberi hak berbeda pada satu orang, ubah perannya di menu Akun.</Notice>
        </div>
      </div>
    </>
  );
}
