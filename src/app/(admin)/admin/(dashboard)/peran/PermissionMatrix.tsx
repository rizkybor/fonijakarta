"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Lock, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { CONFIGURABLE_ROLES, DEFAULT_PERMISSIONS, NOT_APPLICABLE, PERMISSIONS, PERMISSION_GROUPS, SUPERADMIN_ONLY_KEYS, type ConfigurableRole, type PermissionKey } from "@/lib/auth/permissions";
import { Badge, Table, TableWrap, Td, Th, buttonClass } from "@/components/admin/ui";
import { useConfirm } from "@/components/admin/ConfirmDialog";
import { resetRolePermissions, setPermission } from "./actions";

type Grants = Record<ConfigurableRole, PermissionKey[]>;
const ROLE_SHORT: Record<string, string> = { superadmin: "Superadmin", admin: "Admin", humas: "Humas", bendahara: "Bendahara", cabang: "Pengurus Cabang", klub: "Pengurus Klub" };

export default function PermissionMatrix({ grants, isSuperadmin }: { grants: Grants; isSuperadmin: boolean }) {
  const router = useRouter();
  const ask = useConfirm();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [optimistic, apply] = useOptimistic(grants, (state: Grants, u: { role: ConfigurableRole; key: PermissionKey; allowed: boolean } | { role: ConfigurableRole; reset: true }) => {
    if ("reset" in u) {
      // Non-superadmin: hak akun/peran tidak ikut dikembalikan (dikunci).
      const keep = isSuperadmin ? [] : state[u.role].filter((k) => SUPERADMIN_ONLY_KEYS.includes(k));
      const base = DEFAULT_PERMISSIONS[u.role].filter((k) => isSuperadmin || !SUPERADMIN_ONLY_KEYS.includes(k));
      return { ...state, [u.role]: [...base, ...keep] };
    }
    const cur = state[u.role].filter((k) => k !== u.key);
    return { ...state, [u.role]: u.allowed ? [...cur, u.key] : cur };
  });

  const has = (role: ConfigurableRole, key: PermissionKey) => optimistic[role].includes(key);
  const changed = (role: ConfigurableRole) => {
    const d = new Set(DEFAULT_PERMISSIONS[role]), c = new Set(optimistic[role]);
    return d.size !== c.size || [...d].some((k) => !c.has(k));
  };

  const toggle = (role: ConfigurableRole, key: PermissionKey) => {
    const next = !has(role, key);
    setError(null); setBusy(`${role}:${key}`);
    start(async () => {
      apply({ role, key, allowed: next });
      const res = await setPermission(role, key, next);
      if (res.error) setError(res.error);
      router.refresh(); setBusy(null);
    });
  };
  const reset = async (role: ConfigurableRole) => {
    const ok = await ask({ title: "Kembalikan bawaan?", description: `Seluruh hak ${ROLE_SHORT[role]} dikembalikan ke pengaturan bawaan sistem.`, confirmLabel: "Kembalikan" });
    if (!ok) return;
    setError(null); setBusy(`${role}:reset`);
    start(async () => {
      apply({ role, reset: true });
      const res = await resetRolePermissions(role);
      if (res.error) setError(res.error);
      router.refresh(); setBusy(null);
    });
  };

  return (
    <>
      {error ? <div className="border-b border-red-100 bg-red-50 px-4 py-2 text-[12.5px] text-red-700">{error}</div> : null}
      <TableWrap>
        <Table className="min-w-[720px]">
          <thead>
            <tr>
              <Th>Hak akses</Th>
              <Th align="center"><span className="inline-flex items-center gap-1" title={ROLE_LABELS.superadmin}><Lock className="h-3 w-3 text-slate-400" />Superadmin</span></Th>
              {CONFIGURABLE_ROLES.map((r) => (
                <Th key={r} align="center">
                  <span className="inline-flex flex-col items-center gap-0.5" title={ROLE_LABELS[r]}>
                    <span>{ROLE_SHORT[r]}</span>
                    {changed(r) ? (
                      <button type="button" onClick={() => reset(r)} disabled={pending} className="inline-flex items-center gap-1 text-[10.5px] font-medium normal-case tracking-normal text-foni-orange hover:underline">
                        {busy === `${r}:reset` ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />} Kembalikan bawaan
                      </button>
                    ) : <span className="text-[10.5px] font-normal normal-case tracking-normal text-slate-400">Bawaan</span>}
                  </span>
                </Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERMISSION_GROUPS.map((g) => (
              <GroupRows key={g} group={g} has={has} toggle={toggle} busy={busy} pending={pending} isSuperadmin={isSuperadmin} />
            ))}
          </tbody>
        </Table>
      </TableWrap>
    </>
  );
}

function GroupRows({ group, has, toggle, busy, pending, isSuperadmin }: { group: string; has: (r: ConfigurableRole, k: PermissionKey) => boolean; toggle: (r: ConfigurableRole, k: PermissionKey) => void; busy: string | null; pending: boolean; isSuperadmin: boolean }) {
  return (
    <>
      <tr className="bg-slate-50/80"><td colSpan={2 + CONFIGURABLE_ROLES.length} className="px-4 py-1.5 text-[10.5px] font-bold uppercase tracking-widest text-slate-400">{group}</td></tr>
      {PERMISSIONS.filter((p) => p.group === group).map((p) => (
        <tr key={p.key} className="border-t border-slate-100">
          <Td>
            <div className="text-[13px] font-medium text-foni-navy">{p.label}</div>
            <div className="text-[12px] text-slate-500">{p.description}</div>
          </Td>
          <Td align="center"><span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-foni-navy text-white"><Check className="h-3.5 w-3.5" /></span></Td>
          {CONFIGURABLE_ROLES.map((r) => {
            const on = has(r, p.key), isDefault = DEFAULT_PERMISSIONS[r].includes(p.key), loading = busy === `${r}:${p.key}`;
            if (NOT_APPLICABLE[r]?.includes(p.key) && !on) return <Td key={r} align="center"><span className="text-[12px] text-slate-300" title="Tidak berlaku untuk peran ini">–</span></Td>;
            const locked = !isSuperadmin && SUPERADMIN_ONLY_KEYS.includes(p.key);
            return (
              <Td key={r} align="center">
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${p.label} untuk ${ROLE_SHORT[r]}`}
                  disabled={pending || locked}
                  onClick={() => toggle(r, p.key)}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-foni-orange/60 disabled:cursor-wait",
                    locked && "cursor-not-allowed! opacity-60",
                    on ? "bg-foni-navy" : "bg-slate-200 hover:bg-slate-300",
                  )}
                  title={locked ? "Hanya superadmin yang bisa mengubah hak ini" : isDefault !== on ? "Berbeda dari bawaan" : undefined}
                >
                  <span className={cn("inline-flex h-5 w-5 items-center justify-center rounded-full bg-white shadow transition-transform", on ? "translate-x-5" : "translate-x-0.5")}>
                    {loading ? <Loader2 className="h-3 w-3 animate-spin text-slate-400" /> : null}
                  </span>
                </button>
                {isDefault !== on ? <div className="mt-0.5"><Badge tone="warning" className="text-[10px]">Diubah</Badge></div> : null}
              </Td>
            );
          })}
        </tr>
      ))}
    </>
  );
}
