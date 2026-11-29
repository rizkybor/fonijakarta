import { Inbox, SearchX } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/admin/ui";

/**
 * State kosong untuk daftar: bila ada filter aktif tawarkan reset,
 * bila benar-benar kosong tawarkan aksi buat data pertama.
 */
export default function ListEmpty({
  filtered,
  resetHref,
  noun,
  createHref,
  createLabel,
  description,
}: {
  filtered: boolean;
  resetHref: string;
  noun: string;
  createHref?: string;
  createLabel?: string;
  description?: string;
}) {
  if (filtered) {
    return (
      <EmptyState
        icon={<SearchX />}
        title={`Tidak ada ${noun} yang cocok`}
        description="Coba ubah kata kunci atau kurangi filter."
        action={<ButtonLink href={resetHref} variant="secondary" size="sm">Reset filter</ButtonLink>}
      />
    );
  }
  return (
    <EmptyState
      icon={<Inbox />}
      title={`Belum ada ${noun}`}
      description={description ?? `Data ${noun} yang Anda tambahkan akan tampil di sini.`}
      action={createHref ? <ButtonLink href={createHref} size="sm">{createLabel ?? `Tambah ${noun}`}</ButtonLink> : undefined}
    />
  );
}
