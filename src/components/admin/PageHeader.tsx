import type { ReactNode } from "react";

export default function PageHeader({
  title,
  description,
  actions,
  thumb,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** Gambar kecil di kiri judul (mis. poster event). */
  thumb?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3.5">
      {thumb}
      <div className="min-w-0">
        <h1 className="font-display truncate text-[18px] uppercase text-foni-navy">{title}</h1>
        <span className="mt-1 block h-0.5 w-8 rounded-full bg-foni-orange" aria-hidden="true" />
        {description ? <p className="mt-1.5 text-[13px] text-slate-500">{description}</p> : null}
      </div>
      </div>
      {actions ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{actions}</div> : null}
    </div>
  );
}
