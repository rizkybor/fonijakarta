export default function AdminLoading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-live="polite">
      <div className="mb-8 flex items-end justify-between">
        <div className="space-y-2">
          <div className="h-6 w-48 rounded bg-slate-200" />
          <div className="h-3.5 w-72 rounded bg-slate-100" />
        </div>
        <div className="h-10 w-32 rounded-md bg-slate-200" />
      </div>
      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex gap-2 border-b border-slate-100 px-5 py-3.5">
          <div className="h-10 flex-1 rounded-md bg-slate-100" />
          <div className="h-10 w-40 rounded-md bg-slate-100" />
        </div>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-t border-slate-100 px-4 py-3">
            <div className="h-3 w-6 rounded bg-slate-100" />
            <div className="h-3 flex-1 rounded bg-slate-100" />
            <div className="hidden h-3 w-24 rounded bg-slate-100 md:block" />
            <div className="h-5 w-16 rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
