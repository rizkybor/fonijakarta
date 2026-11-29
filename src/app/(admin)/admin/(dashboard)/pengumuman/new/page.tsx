import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import AnnouncementForm from "@/components/admin/AnnouncementForm";
import { createAnnouncement } from "../actions";

export const metadata: Metadata = { title: "Buat Pengumuman" };

export default async function NewPengumumanPage() {
  await requirePermission("pengumuman.manage");
  return (<><PageHeader title="Buat pengumuman" description="Tampil di bagian atas dashboard penerima." /><AnnouncementForm action={createAnnouncement} /></>);
}
