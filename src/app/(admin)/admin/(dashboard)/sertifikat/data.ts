import "server-only";
import { hasPermission, requireRole, type AdminSession } from "@/lib/auth/admin";
import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase/server";
import { likePattern } from "@/lib/paging";
import { certTexts, certTitleLine } from "@/lib/certTexts";
import type { CertRegistryRow } from "@/lib/certificates";

/** Daftar sertifikat: Pengurus Provinsi dengan hak events.manage. */
export async function requireCertRegistry(): Promise<AdminSession> {
  const session = await requireRole("superadmin", "admin");
  if (!hasPermission(session, "events.manage")) redirect("/admin?forbidden=1");
  return session;
}

export type CertFilters = { q?: string; event?: string; status?: "valid" | "revoked"; kind?: "winner" | "participant" };
export type CertListRow = CertRegistryRow & { event: { cert_texts: unknown } | null };

export function certFiltersFrom(sp: Record<string, string | undefined>): CertFilters {
  const pick = (k: string) => sp[k]?.trim() || undefined;
  const ev = pick("event"), st = pick("status"), kind = pick("kind");
  return {
    q: pick("q")?.slice(0, 80),
    event: ev && /^[0-9a-f-]{36}$/i.test(ev) ? ev : undefined,
    status: st === "valid" || st === "revoked" ? st : undefined,
    kind: kind === "winner" || kind === "participant" ? kind : undefined,
  };
}

/** Kueri register dengan filter; rentang baris [from, to]. */
export async function fetchCertList(f: CertFilters, from: number, to: number) {
  const supabase = await createServerSupabase();
  let q = supabase.from("certificate_registry").select("*, event:events(cert_texts)", { count: "exact" })
    .order("issued_at", { ascending: false }).order("code").range(from, to);
  if (f.q) {
    const code = f.q.toUpperCase().replace(/[^A-Z0-9]/g, "");
    q = code.length >= 6 && /^S[0-9A-F]+$/.test(code) ? q.or(`code.eq.${code},name.ilike.${likePattern(f.q)}`) : q.or(`name.ilike.${likePattern(f.q)},origin.ilike.${likePattern(f.q)}`);
  }
  if (f.event) q = q.eq("event_id", f.event);
  if (f.status) q = q.eq("status", f.status);
  if (f.kind) q = q.eq("kind", f.kind);
  const { data, error, count } = await q;
  return { rows: (data ?? []) as CertListRow[], error: error?.message ?? null, count: count ?? 0 };
}

/** Jumlah & waktu unduhan terakhir per kode. */
export async function fetchDownloadStats(codes: string[]) {
  const out = new Map<string, { n: number; last: string }>();
  if (!codes.length) return out;
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("certificate_downloads").select("codes, created_at").overlaps("codes", codes).order("created_at", { ascending: false }).limit(5000);
  const want = new Set(codes);
  for (const d of (data ?? []) as { codes: string[]; created_at: string }[]) {
    for (const c of d.codes) {
      if (!want.has(c)) continue;
      const cur = out.get(c);
      if (cur) cur.n++; else out.set(c, { n: 1, last: d.created_at });
    }
  }
  return out;
}

/** Event yang punya sertifikat (untuk filter). */
export async function fetchCertEvents() {
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("events").select("id, title, date").or("certificate_mode.neq.none,results_published_at.not.is.null").order("starts_at", { ascending: false, nullsFirst: false }).limit(300);
  return (data ?? []) as { id: string; title: string; date: string | null }[];
}

export const certRowLabel = (r: CertListRow) => certTitleLine(certTexts(r.event?.cert_texts), r.kind === "winner", r.rank, r.class);
