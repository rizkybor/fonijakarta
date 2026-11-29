export default function AdminLoading() {
  return (
    <div className="skel-wrap" aria-busy="true" aria-live="polite" role="status" aria-label="Memuat">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="skel h-5 w-40" />
          <div className="h-0.5 w-8 rounded-full bg-foni-orange/60" />
          <div className="skel h-3 w-64" />
        </div>
        <div className="skel h-9 w-32 !rounded-full" />
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex gap-2 border-b border-slate-100 px-3 py-2.5">
          <div className="skel h-9 flex-1" />
          <div className="skel hidden h-9 w-36 sm:block" />
          <div className="skel hidden h-9 w-36 md:block" />
        </div>
        <div className="flex gap-4 bg-foni-navy/[0.035] px-4 py-2">
          <div className="skel h-2.5 w-6" />
          <div className="skel h-2.5 w-32" />
          <div className="skel hidden h-2.5 w-20 md:block" />
          <div className="skel ml-auto h-2.5 w-14" />
        </div>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-slate-100 px-4 py-2.5" style={{ opacity: 1 - i * 0.08 }}>
            <div className="skel h-3 w-5" />
            <div className="skel h-8 w-12 shrink-0" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="skel h-3 w-3/5" />
              <div className="skel h-2.5 w-2/5" />
            </div>
            <div className="skel hidden h-3 w-20 md:block" />
            <div className="skel h-3 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
