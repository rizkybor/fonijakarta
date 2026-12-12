import type { ReactNode } from "react";
import { fidiLockedHint } from "@/lib/fidi";

/**
 * Tautan unduh FiDi. Bila data atlet belum lengkap (`missing` berisi label kolom), tampil terkunci
 * dengan tooltip daftar kolom yang harus dilengkapi.
 */
export default function FidiLink({ href, missing, className, title, children }: { href: string; missing: string[]; className: string; title?: string; children: ReactNode }) {
  if (missing.length) {
    return (
      <span role="link" aria-disabled="true" tabIndex={0} title={fidiLockedHint(missing)} aria-label={fidiLockedHint(missing)}
        className={`${className} cursor-not-allowed opacity-45`}>
        {children}
      </span>
    );
  }
  return <a href={href} target="_blank" rel="noopener" className={className} title={title} aria-label={title}>{children}</a>;
}
