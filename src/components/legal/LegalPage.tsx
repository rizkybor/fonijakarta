import type { ReactNode } from "react";

export type LegalSection = { id: string; title: string; body: ReactNode };

/** Tata letak halaman legal: judul, tanggal berlaku, daftar isi (menempel di desktop), dan bagian bernomor. */
export default function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <div className="min-h-screen bg-slate-50 pb-20 pt-28 md:pb-28 md:pt-32">
      <div className="mx-auto max-w-6xl px-5 md:px-6">
        <header className="mb-8 md:mb-12">
          <div className="mb-3 flex items-center gap-3 md:mb-5">
            <span className="h-0.5 w-8 bg-foni-orange" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400 md:text-sm">Legal</span>
          </div>
          <h1 className="text-[32px] font-black leading-tight tracking-tight text-slate-900 md:text-5xl">{title}</h1>
          <p className="mt-2 text-sm text-slate-500">Berlaku sejak {updated}</p>
        </header>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr] lg:gap-12">
          <nav aria-label="Daftar isi" className="lg:sticky lg:top-28 lg:self-start">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-slate-400">Daftar isi</p>
            <ol className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] lg:flex-col lg:gap-0.5 lg:overflow-visible [&::-webkit-scrollbar]:hidden">
              {sections.map((s, i) => (
                <li key={s.id} className="shrink-0">
                  <a href={`#${s.id}`} className="block whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1 text-[12.5px] font-medium text-slate-600 hover:border-slate-300 hover:text-foni-navy lg:whitespace-normal lg:rounded-md lg:border-0 lg:bg-transparent lg:px-2 lg:py-1.5 lg:hover:bg-white">
                    <span className="mr-1.5 tabular-nums text-slate-400">{i + 1}.</span>{s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed text-slate-700 shadow-sm md:p-10">
            <div className="text-[15.5px] text-slate-600 [&_a]:font-semibold [&_a]:text-foni-navy [&_a:hover]:underline">{intro}</div>
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-28 border-t border-slate-100 pt-7 mt-7 first-of-type:mt-8">
                <h2 className="text-lg font-bold tracking-tight text-slate-900 md:text-xl"><span className="mr-2 tabular-nums text-foni-orange">{i + 1}.</span>{s.title}</h2>
                <div className="mt-3 space-y-3 [&_a]:font-semibold [&_a]:text-foni-navy [&_a:hover]:underline [&_li]:pl-1 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_strong]:font-semibold [&_strong]:text-slate-900">{s.body}</div>
              </section>
            ))}
          </article>
        </div>
      </div>
    </div>
  );
}
