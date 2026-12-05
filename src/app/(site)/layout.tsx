import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { fetchMenuSettings } from "@/lib/siteMenu";

export default async function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const menu = await fetchMenuSettings();
  return (
    <div className="site-root flex flex-1 flex-col">
      <Navbar menu={menu} />
      <main className="flex-1 flex flex-col">{children}</main>
      <Footer menu={menu} />
    </div>
  );
}
