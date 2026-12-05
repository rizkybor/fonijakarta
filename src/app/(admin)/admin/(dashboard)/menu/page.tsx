import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { requirePermission } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import PageHeader from "@/components/admin/PageHeader";
import MenuSettingsForm from "@/components/admin/MenuSettingsForm";
import AuditTrail from "@/components/admin/AuditTrail";
import { ButtonLink } from "@/components/admin/ui";
import { normalizeMenu, DEFAULT_MENU } from "@/lib/siteMenu";

export const metadata: Metadata = { title: "Menu Situs" };

export default async function MenuSitusPage() {
  await requirePermission("menu.manage");
  const supabase = await createServerSupabase();
  const { data: row } = await supabase.from("site_settings").select("value, created_at, created_by, updated_at, updated_by").eq("key", "menu").maybeSingle();
  const initial = row?.value ? normalizeMenu(row.value) : DEFAULT_MENU;
  return (
    <>
      <PageHeader
        title="Menu situs"
        description="Aktifkan atau nonaktifkan menu yang tampil di situs publik. Menu nonaktif hilang dari navigasi dan halamannya tidak bisa dibuka; datanya tetap tersimpan."
        actions={<ButtonLink href="/" target="_blank" variant="secondary"><ExternalLink className="h-4 w-4" /> Lihat situs</ButtonLink>}
      />
      <MenuSettingsForm initial={initial} />
      {row ? <AuditTrail row={row} className="mt-5" /> : null}
    </>
  );
}
