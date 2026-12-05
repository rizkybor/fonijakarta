import { cookies, draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { PREVIEW_COOKIE } from "@/lib/maintenanceGate";

/** Keluar dari pratinjau: hapus cookie pratinjau + Draft Mode, kembali ke beranda (melihat seperti publik). */
export async function GET() {
  (await cookies()).delete(PREVIEW_COOKIE);
  (await draftMode()).disable();
  redirect("/");
}
