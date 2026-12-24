import { todayJakarta } from "@/lib/events";
import { onlineRegistrationOk } from "@/lib/validations/events";

export type PublicEvt = {
  id: string; title: string; date: string | null; starts_at: string | null; ends_at: string | null; location: string | null; status: string;
  registration_mode?: string | null; registration_deadline?: string | null; is_paid?: boolean | null; fee_amount?: number | null;
  payment_info?: string | null; onsite_payment?: boolean | null; classes?: string[] | null;
  owner_level?: string | null; online_registration?: string | null;
};

/** Alasan formulir ditutup (null = dibuka). Hanya event "Terbuka untuk umum". */
export function publicClosed(e: PublicEvt): string | null {
  const today = todayJakarta();
  if (e.registration_mode !== "umum") return "Event ini khusus atlet klub FONI. Pendaftaran dilakukan oleh Pengurus Klub masing-masing.";
  if (!onlineRegistrationOk(e)) return "Pendaftaran online event ini belum dibuka.";
  if (e.status !== "registration_open") return "Pendaftaran event ini belum atau tidak lagi dibuka.";
  if (e.registration_deadline && today > e.registration_deadline) return "Pendaftaran sudah ditutup.";
  if (e.starts_at && today > (e.ends_at ?? e.starts_at)) return "Event sudah lewat.";
  return null;
}
