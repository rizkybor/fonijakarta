export default function SavedNotice({ show, error }: { show?: boolean; error?: string }) {
  if (error) {
    return (
      <p className="mb-4 text-sm font-medium text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
        Gagal memuat: {error}
      </p>
    );
  }
  if (!show) return null;
  return (
    <p className="mb-4 text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3">
      Data tersimpan.
    </p>
  );
}
