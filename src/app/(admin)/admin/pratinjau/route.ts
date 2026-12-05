import { cookies, draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/admin";
import { createPreviewToken, PREVIEW_COOKIE } from "@/lib/maintenanceGate";

/**
 * Pratinjau situs saat maintenance: hanya Pengurus Provinsi (superadmin, admin, humas).
 * Memasang cookie pratinjau bertanda tangan (diperiksa proxy) + Draft Mode (lewati cache) di peramban ini.
 */
export async function GET() {
  const session = await getAdminSession();
  if (!session || session === "not-admin") redirect("/admin/login?next=/admin/pratinjau");
  if (!["superadmin", "admin", "humas"].includes(session.role)) redirect("/admin?forbidden=1");
  const token = await createPreviewToken();
  (await cookies()).set(PREVIEW_COOKIE, token.value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: token.maxAge });
  (await draftMode()).enable();
  redirect("/");
}
