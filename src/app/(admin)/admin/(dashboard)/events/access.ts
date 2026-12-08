import "server-only";

import { redirect } from "next/navigation";
import { hasPermission, requireAdmin, type AdminSession } from "@/lib/auth/admin";
import type { EventRow } from "@/lib/validations/events";

/**
 * Hak menu Events (sama dengan can_own_event()/can_review_event() di migrasi 5800):
 *  full   = Pengurus Provinsi dengan events.manage: semua event, termasuk hasil lomba & dokumen.
 *  own    = Pengurus Cabang/Klub dengan events.own: membuat & mengelola event miliknya (perlu persetujuan).
 *  review = events.review: Pengprov (superadmin/admin) untuk event cabang & klub; Pengcab untuk event klub di wilayahnya.
 */
export type EventAccess = { full: boolean; own: boolean; review: boolean };
type OwnerFields = Pick<EventRow, "owner_level" | "owner_region" | "owner_klub_id">;

const isOwnerRole = (s: AdminSession) => s.role === "cabang" || s.role === "klub";

export function eventAccess(s: AdminSession): EventAccess {
  return {
    full: hasPermission(s, "events.manage") && !isOwnerRole(s),
    own: isOwnerRole(s) && hasPermission(s, "events.own") && Boolean(s.role === "cabang" ? s.region : s.klubId),
    review: hasPermission(s, "events.review") && (s.role === "superadmin" || s.role === "admin" || (s.role === "cabang" && Boolean(s.region))),
  };
}

export async function requireEventsAccess(): Promise<AdminSession & { access: EventAccess }> {
  const session = await requireAdmin();
  const access = eventAccess(session);
  if (!access.full && !access.own && !access.review) redirect("/admin?forbidden=1");
  return { ...session, access };
}

export function ownsEvent(s: AdminSession, e: OwnerFields) {
  if (!eventAccess(s).own) return false;
  if (s.role === "cabang") return e.owner_level === "cabang" && Boolean(s.region) && e.owner_region === s.region;
  return e.owner_level === "klub" && Boolean(s.klubId) && e.owner_klub_id === s.klubId;
}

export function canReviewEvent(s: AdminSession, e: OwnerFields) {
  if (!eventAccess(s).review) return false;
  if (s.role === "cabang") return e.owner_level === "klub" && e.owner_region === s.region;
  return e.owner_level === "cabang" || e.owner_level === "klub";
}

export const canEditEvent = (s: AdminSession, e: OwnerFields) => eventAccess(s).full || ownsEvent(s, e);

/** Nama penyelenggara bawaan untuk event baru milik cabang/klub. */
export const ownerName = (s: AdminSession) =>
  s.role === "klub" ? (s.klubName ?? "Klub") : s.role === "cabang" ? `Pengurus Cabang FONI ${s.region ?? ""}`.trim() : null;

/** Siapa yang menyetujui event milik peran ini (untuk teks bantuan). */
/** Boleh mengatur sertifikat event: Pengprov, atau penyelenggara dengan hak events.results. */
export const canSetCertificate = (s: AdminSession & { access: EventAccess }) => s.access.full || hasPermission(s, "events.results");

export const reviewerOf = (role: string) => (role === "klub" ? "Pengurus Cabang wilayah Anda atau Pengurus Provinsi" : "Pengurus Provinsi");
