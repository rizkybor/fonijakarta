import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import EventForm from "@/components/admin/EventForm";
import { createEvent } from "../actions";

export const metadata: Metadata = { title: "Tambah Event" };

export default async function NewEventPage() {
  await requireRole("superadmin", "admin");
  return (
    <>
      <PageHeader title="Tambah event" />
      <EventForm action={createEvent} />
    </>
  );
}
