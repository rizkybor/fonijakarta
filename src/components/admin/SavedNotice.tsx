import { Notice } from "@/components/admin/ui";

export default function SavedNotice({ show, error, message = "Data tersimpan." }: { show?: boolean; error?: string; message?: string }) {
  if (error) return <div className="mb-4"><Notice tone="danger">Gagal memuat: {error}</Notice></div>;
  if (!show) return null;
  return <div className="mb-4"><Notice tone="success">{message}</Notice></div>;
}
