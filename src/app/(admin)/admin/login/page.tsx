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
    <div className="flex flex-1 items-center justify-center bg-slate-50/60 px-4 py-12">
      <div className="w-full max-w-[380px]">
        <div className="mb-6 flex items-center gap-3">
          <Image src="/logo/logofonidki.png" alt="FONI DKI Jakarta" width={40} height={40} />
          <div className="leading-tight">
            <div className="text-[15px] font-semibold text-slate-900">FONI DKI Jakarta</div>
            <div className="text-[12.5px] text-slate-500">Panel admin</div>
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h1 className="mb-4 text-[16px] font-semibold text-slate-900">Masuk</h1>
          <LoginForm next={next} initialError={error ? ERROR_MESSAGES[error] : undefined} />
        </div>
        <p className="mt-4 text-center text-[12.5px] text-slate-500">
          <Link href="/" className="hover:text-foni-navy">Kembali ke situs</Link>
          <span className="mx-2 text-slate-300">·</span>
          <a href="https://jcdigital.co.id" target="_blank" rel="noopener noreferrer" className="hover:text-foni-navy">JC Digital</a>
        </p>
      </div>
    </div>
  );
}
