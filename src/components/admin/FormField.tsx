import type { ReactNode } from "react";
import { inputClass } from "@/components/admin/ui";

export { inputClass };

export default function FormField({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[13px] font-medium text-slate-700">
        {label}
        {required ? <span className="ml-0.5 text-red-500" aria-hidden="true">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="text-[12.5px] text-red-600">{error}</p>
      ) : hint ? (
        <p className="text-[12.5px] text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}
