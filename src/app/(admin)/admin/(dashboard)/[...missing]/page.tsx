import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/admin";

/** Menangkap URL /admin/* yang tidak dikenal agar 404 tampil di dalam shell admin. */
export default async function AdminCatchAll() {
  await requireAdmin();
  notFound();
}
