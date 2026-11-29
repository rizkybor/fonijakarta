export default function LoadingKeanggotaan() {
  return (
    <div className="min-h-screen animate-pulse bg-slate-50 pb-32">
      <section className="border-b border-slate-100 bg-white pt-32 pb-12">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-6 lg:grid-cols-5 lg:items-end">
          <div className="lg:col-span-3">
            <div className="mb-4 h-3 w-40 rounded bg-slate-200" />
            <div className="h-14 w-4/5 rounded-2xl bg-slate-200" />
            <div className="mt-3 h-14 w-3/5 rounded-2xl bg-slate-200" />
            <div className="mt-5 h-4 w-full max-w-2xl rounded bg-slate-100" />
            <div className="mt-2 h-4 w-2/3 rounded bg-slate-100" />
          </div>
          <div className="grid grid-cols-2 gap-3 lg:col-span-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 rounded-3xl bg-slate-100" />)}</div>
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-6 pt-8">
        <div className="mb-8 h-24 rounded-3xl bg-white" />
        <div className="mb-8 h-32 rounded-3xl bg-white" />
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="mb-10">
            <div className="mb-5 h-8 w-56 rounded-xl bg-slate-200" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-3">{Array.from({ length: 4 }).map((_, j) => <div key={j} className="h-20 rounded-2xl bg-white" />)}</div>
              <div className="h-72 rounded-2xl bg-white lg:col-span-2" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
