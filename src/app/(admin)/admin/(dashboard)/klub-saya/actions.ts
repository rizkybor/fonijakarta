"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { athleteFormSchema, splitAthleteInput, type AthleteInput } from "@/lib/validations/klub";
import { klubNameSchema } from "@/lib/validations/changeRequest";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { fetchActivePointSystems, readPointsFromForm } from "@/lib/points";

export type AthleteFormState = FormState<AthleteInput>;
export type KlubNameState = FormState<{ name: string; logo?: string | null; banner?: string | null; note?: string }>;

async function klubSession() {
  const session = await requireRole("klub");
  if (!session.klubId) redirect("/admin/login?error=forbidden");
  return { session, klubId: session.klubId };
}

async function submit(klubId: string, userId: string, type: string, payload: Record<string, unknown>, targetId?: string, note?: string) {
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("change_requests").insert({
    klub_id: klubId, requested_by: userId, type, payload, target_id: targetId ?? null, note: note || null,
  });
  if (error) return `Gagal mengajukan: ${error.message}`;
  revalidatePath("/admin/klub-saya");
  revalidatePath("/admin/persetujuan");
  return null;
}

export async function submitKlubUpdate(_prev: KlubNameState, formData: FormData): Promise<KlubNameState> {
  const { session, klubId } = await klubSession();
  const { data, state } = parseForm(klubNameSchema, formData);
  if (!data) return state;
  const err = await submit(klubId, session.userId, "klub_update", { name: data.name, logo: data.logo ?? "", banner: data.banner ?? "" }, undefined, data.note);
  if (err) return { error: err };
  redirect("/admin/klub-saya?submitted=1");
}

async function pointsPayload(formData: FormData) {
  const supabase = await createServerSupabase();
  const systems = await fetchActivePointSystems(supabase);
  return readPointsFromForm(formData, systems);
}

export async function submitAthleteCreate(_prev: AthleteFormState, formData: FormData): Promise<AthleteFormState> {
  const { session, klubId } = await klubSession();
  const { data, state } = parseForm(athleteFormSchema, formData);
  if (!data) return state;
  const { base, profile } = splitAthleteInput(data);
  const { points, error: pointsErr } = await pointsPayload(formData);
  if (pointsErr) return { error: pointsErr };
  const err = await submit(klubId, session.userId, "athlete_create", { ...base, photo: base.photo ?? "", points, profile });
  if (err) return { error: err };
  redirect("/admin/klub-saya?submitted=1");
}

export async function submitAthleteUpdate(athleteId: string, _prev: AthleteFormState, formData: FormData): Promise<AthleteFormState> {
  const { session, klubId } = await klubSession();
  const { data, state } = parseForm(athleteFormSchema, formData);
  if (!data) return state;
  const { base, profile } = splitAthleteInput(data);
  const { points, error: pointsErr } = await pointsPayload(formData);
  if (pointsErr) return { error: pointsErr };
  const err = await submit(klubId, session.userId, "athlete_update", { ...base, photo: base.photo ?? "", points, profile }, athleteId);
  if (err) return { error: err };
  redirect("/admin/klub-saya?submitted=1");
}

export async function submitAthleteDelete(athleteId: string): Promise<{ error?: string }> {
  const { session, klubId } = await klubSession();
  const supabase = await createServerSupabase();
  const { data: athlete } = await supabase.from("athletes").select("name").eq("id", athleteId).eq("klub_id", klubId).maybeSingle();
  if (!athlete) return { error: "Atlet tidak ditemukan." };
  const err = await submit(klubId, session.userId, "athlete_delete", { name: athlete.name }, athleteId);
  return err ? { error: err } : {};
}

export async function cancelRequest(id: string): Promise<{ error?: string }> {
  const { klubId } = await klubSession();
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("change_requests").delete().eq("id", id).eq("klub_id", klubId).eq("status", "pending");
  if (error) return { error: `Gagal membatalkan: ${error.message}` };
  revalidatePath("/admin/klub-saya");
  revalidatePath("/admin/persetujuan");
  return {};
}
