import Link from "next/link";
import { redirect } from "next/navigation";
import { draftMode } from "next/headers";
import { Eye } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { fetchMenuSettings } from "@/lib/siteMenu";
import { fetchMaintenance } from "@/lib/maintenance";

export default async function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [menu, maintenance, draft] = await Promise.all([fetchMenuSettings(), fetchMaintenance(), draftMode()]);
  const preview = draft.isEnabled;

  // Mode maintenance: publik diarahkan ke /perbaikan. redirect() menghentikan seluruh render, sehingga isi halaman
  // tidak ikut terkirim (return layar langsung dari layout masih menyertakan isi page di payload RSC).
  // Pengurus Provinsi dengan Pratinjau (Draft Mode) tetap melihat situs asli.
  if (maintenance.enabled && !preview) redirect("/perbaikan");

  return (
    <div className="site-root flex flex-1 flex-col">
      {maintenance.enabled && preview ? (
        <div className="sticky top-0 z-[60] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-amber-400 px-4 py-2 text-center text-[13px] font-semibold text-slate-900">
          <span className="inline-flex items-center gap-1.5"><Eye className="h-4 w-4" /> Mode pratinjau: situs sedang maintenance, publik melihat layar perbaikan.</span>
          <Link href="/pratinjau/keluar" prefetch={false} className="underline underline-offset-2">Keluar pratinjau</Link>
          <Link href="/admin/menu" prefetch={false} className="underline underline-offset-2">Pengaturan</Link>
        </div>
      ) : null}
      <Navbar menu={menu} />
      <main className="flex-1 flex flex-col">{children}</main>
      <Footer menu={menu} />
    </div>
  );
}
