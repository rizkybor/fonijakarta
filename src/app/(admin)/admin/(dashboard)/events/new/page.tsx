import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/admin";
import PageHeader from "@/components/admin/PageHeader";
import EventForm from "@/components/admin/EventForm";
import { createEvent } from "../actions";

export const metadata: Metadata = { title: "Tambah Event" };

export default async function NewEventPage() {
  await requirePermission("events.manage");
  return (
    <>
      <PageHeader title="Tambah event" />
      <EventForm action={createEvent} />
    </>
  );
}
