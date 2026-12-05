import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import MenuSettingsForm from "@/components/admin/MenuSettingsForm";
import MaintenanceForm from "@/components/admin/MaintenanceForm";
import AuditTrail from "@/components/admin/AuditTrail";
import { ButtonLink } from "@/components/admin/ui";
import { normalizeMenu, DEFAULT_MENU } from "@/lib/siteMenu";
import { normalizeMaintenance } from "@/lib/maintenance";

export const metadata: Metadata = { title: "Menu Situs" };

export default async function MenuSitusPage() {
  await requirePermission("menu.manage");
  const supabase = await createServerSupabase();
  const [{ data: row }, { data: mRow }] = await Promise.all([
    supabase.from("site_settings").select("value, created_at, created_by, updated_at, updated_by").eq("key", "menu").maybeSingle(),
    supabase.from("site_settings").select("value").eq("key", "maintenance").maybeSingle(),
  ]);
  const initial = row?.value ? normalizeMenu(row.value) : DEFAULT_MENU;
  return (
    <>
      <PageHeader
        title="Menu situs & maintenance"
        description="Tutup sementara situs publik saat perbaikan, atau aktifkan dan nonaktifkan menu yang tampil. Data tetap tersimpan."
        actions={<ButtonLink href="/" target="_blank" variant="secondary"><ExternalLink className="h-4 w-4" /> Lihat situs</ButtonLink>}
      />
      <div className="mb-6"><MaintenanceForm initial={normalizeMaintenance(mRow?.value)} /></div>
      <h2 className="mb-2 text-[13px] font-bold uppercase tracking-wider text-slate-500">Menu publik</h2>
      <MenuSettingsForm initial={initial} />
      {row ? <AuditTrail row={row} className="mt-5" /> : null}
    </>
  );
}
