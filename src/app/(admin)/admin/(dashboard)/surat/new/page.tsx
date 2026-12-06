import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import SuratForm from "@/components/admin/SuratForm";
import { todayJakarta } from "@/lib/events";
import { KATEGORI_KEYS, type SuratKategori } from "@/lib/validations/surat";
import { createSurat } from "../actions";
import { fetchNextNomor } from "../next";

export const metadata: Metadata = { title: "Tambah Surat" };

export default async function SuratNewPage({ searchParams }: { searchParams: Promise<{ kategori?: string }> }) {
  await requirePermission("surat.manage");
  const { kategori } = await searchParams;
  const nextNomor = await fetchNextNomor();
  const k = KATEGORI_KEYS.includes(kategori as SuratKategori) ? (kategori as SuratKategori) : undefined;
  return (
    <>
      <PageHeader title="Tambah surat" description="Nomor surat berikutnya terisi otomatis. Spreadsheet Surat-surat diperbarui setelah disimpan." />
      <SuratForm key={k ?? "x"} action={createSurat} folder={crypto.randomUUID()} today={todayJakarta()} nextNomor={nextNomor} defaultKategori={k} />
    </>
  );
}
