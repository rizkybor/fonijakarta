import type { Metadata } from "next";
import { redirect } from "next/navigation";
import MaintenanceScreen from "@/components/layout/MaintenanceScreen";
import { fetchMaintenance } from "@/lib/maintenance";

/**
 * Layar perbaikan (di luar grup (site), tanpa navbar/footer). Halaman situs publik mengarahkan ke sini saat
 * mode maintenance aktif; bila maintenance nonaktif, halaman ini kembali ke beranda.
 */
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const m = await fetchMaintenance();
  return { title: m.title, robots: { index: false, follow: false } };
}

export default async function PerbaikanPage() {
  const m = await fetchMaintenance();
  if (!m.enabled) redirect("/");
  return <MaintenanceScreen settings={m} />;
}
