import { FileQuestion } from "lucide-react";
import { ButtonLink, EmptyState, Panel } from "@/components/admin/ui";
import BackButton from "@/components/admin/BackButton";

export default function AdminNotFound() {
  return (
    <div className="mx-auto max-w-lg pt-10">
      <Panel>
        <EmptyState
          icon={<FileQuestion />}
          title="Halaman tidak ditemukan"
          description="Tautan mungkin salah atau datanya sudah dihapus. Kode 404."
          action={
            <>
              <BackButton />
              <ButtonLink href="/admin" size="sm">Ke dashboard</ButtonLink>
            </>
          }
        />
      </Panel>
    </div>
  );
}
