import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "SISDAT FONI DKI", template: "%s · SISDAT FONI DKI" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <div className="admin-root flex-1 flex flex-col bg-white text-slate-900 antialiased">{children}</div>;
}
