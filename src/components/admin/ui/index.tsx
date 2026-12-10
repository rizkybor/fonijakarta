import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ---------- Inputs ---------- */
export const inputClass =
  "h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-[13.5px] text-slate-900 placeholder:text-slate-400 outline-none transition-[border-color,box-shadow] hover:border-slate-300 focus:border-foni-navy focus:ring-2 focus:ring-foni-navy/15 disabled:bg-slate-50 disabled:text-slate-500 aria-[invalid=true]:border-red-500 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-red-500/15";
export const textareaClass = inputClass.replace("h-9", "min-h-24 py-2");
export const selectClass = inputClass + " pr-9 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%2364748b%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[length:16px_16px] bg-[right_0.6rem_center] bg-no-repeat";
export const checkboxClass = "h-4 w-4 rounded border-slate-300 text-foni-navy accent-foni-navy";

/* ---------- Button ---------- */
type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md";

const base = "inline-flex cursor-pointer select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foni-navy/30";
const variants: Record<Variant, string> = {
  primary: "bg-foni-navy text-white shadow-md shadow-foni-navy/20 hover:-translate-y-px hover:bg-foni-stardust active:translate-y-0 active:bg-[#06063f]",
  secondary: "border border-slate-200 bg-white text-foni-navy hover:border-foni-navy/30 hover:bg-foni-navy/[0.04] active:bg-foni-navy/[0.08]",
  ghost: "text-slate-600 hover:bg-foni-navy/[0.06] hover:text-foni-navy active:bg-foni-navy/10",
  danger: "text-red-600 hover:bg-red-50 active:bg-red-100",
};
const sizes: Record<Size, string> = { sm: "h-7 px-2.5 text-[12.5px]", md: "h-9 px-4 text-[13px]" };

export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }>(
  function Button({ variant = "primary", size = "md", className, ...props }, ref) {
    return <button ref={ref} className={buttonClass(variant, size, className)} {...props} />;
  },
);

export function ButtonLink({ href, variant = "primary", size = "md", className, children, target, title }: { href: string; variant?: Variant; size?: Size; className?: string; children: ReactNode; target?: string; title?: string }) {
  return <Link href={href} target={target} title={title} className={buttonClass(variant, size, className)}>{children}</Link>;
}

/* ---------- Badge (titik status) ---------- */
type Tone = "neutral" | "success" | "warning" | "danger" | "info";
const dots: Record<Tone, string> = {
  neutral: "bg-slate-300",
  success: "bg-emerald-500",
  warning: "bg-foni-orange",
  danger: "bg-red-500",
  info: "bg-blue-500",
};
export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-medium text-slate-700", className)}>
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dots[tone])} aria-hidden="true" />
      {children}
    </span>
  );
}

/* ---------- Panel ---------- */
export function Panel({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={cn("scroll-mt-20 rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(8,8,89,0.04)]", className)}>{children}</section>;
}
export function PanelHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5">
      <div>
        <h2 className="text-[13.5px] font-bold text-foni-navy">{title}</h2>
        {description ? <p className="text-[13px] text-slate-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
export function PanelBody({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("p-4", className)}>{children}</div>;
}

/* ---------- Notices ---------- */
export function Notice({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  const t: Record<Tone, string> = {
    neutral: "border-slate-200 bg-slate-50 text-slate-700",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
    danger: "border-red-200 bg-red-50 text-red-800",
    info: "border-blue-200 bg-blue-50 text-blue-800",
  };
  return <p role={tone === "danger" ? "alert" : undefined} className={cn("rounded-md border px-3.5 py-2.5 text-[13px]", t[tone])}>{children}</p>;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon ? (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-foni-navy/[0.06] text-foni-navy [&>svg]:h-5 [&>svg]:w-5">{icon}</div>
      ) : null}
      <p className="text-[14px] font-bold text-foni-navy">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-[13px] text-slate-500">{description}</p> : null}
      {action ? <div className="mt-4 flex items-center gap-2">{action}</div> : null}
    </div>
  );
}

/* ---------- Table ---------- */
export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto">{children}</div>;
}
export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return <table className={cn("w-full min-w-[640px] border-collapse text-[13px]", className)}>{children}</table>;
}
export function Th({ children, className, align = "left" }: { children?: ReactNode; className?: string; align?: "left" | "right" | "center" }) {
  return (
    <th scope="col" className={cn("sticky top-0 z-[1] border-b border-slate-200 bg-foni-navy/[0.035] px-3 py-2 text-[10.5px] font-bold uppercase tracking-widest text-foni-navy/70 backdrop-blur first:pl-4 last:pr-4", align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left", className)}>
      {children}
    </th>
  );
}
export function Td({ children, className, align = "left" }: { children?: ReactNode; className?: string; align?: "left" | "right" | "center" }) {
  return <td className={cn("px-3 py-2 align-middle text-slate-700 first:pl-4 last:pr-4", align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left", className)}>{children}</td>;
}
export function IndexTd({ n }: { n: number }) {
  return <Td className="w-12 text-right tabular-nums text-slate-400" align="right">{n}</Td>;
}
export const trClass = "border-t border-slate-100 transition-colors hover:bg-foni-navy/[0.03]";
