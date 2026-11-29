import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import LoginForm from "./LoginForm";

export const metadata: Metadata = { title: "Masuk" };

const ERROR_MESSAGES: Record<string, string> = {
  forbidden: "Akun ini tidak terdaftar sebagai admin.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl p-8 md:p-10 shadow-xl shadow-slate-200/60 border border-slate-100">
        <div className="flex flex-col items-center text-center mb-8">
          <Image src="/logo/logofonidki.png" alt="FONI DKI Jakarta" width={64} height={64} className="mb-4" />
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Admin FONI DKI</h1>
          <p className="text-sm text-slate-500 mt-1">Masuk untuk mengelola konten situs.</p>
        </div>

        <LoginForm next={next} initialError={error ? ERROR_MESSAGES[error] : undefined} />

        <p className="text-center text-xs text-slate-400 mt-8">
          <Link href="/" className="hover:text-foni-navy">Kembali ke situs</Link>
        </p>
      </div>
    </div>
  );
}
