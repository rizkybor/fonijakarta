import { requireMenu } from "@/lib/siteMenu";

/** Bagian ini bisa dinonaktifkan dari SISDAT (Menu situs); bila nonaktif seluruh halamannya 404. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireMenu("keanggotaan");
  return children;
}
