"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { iofIdTaken } from "@/lib/athleteIof";
import { athleteFormSchema, splitAthleteInput, type AthleteInput } from "@/lib/validations/klub";
import { klubNameSchema } from "@/lib/validations/changeRequest";
import { splitKlubInput } from "@/lib/validations/klub";
import { parseForm, type FormState } from "@/lib/validations/parse";
import { fetchActivePointSystems, readPointsFromForm } from "@/lib/points";
import { ATHLETE_HISTORY_MSG, athleteHasHistory } from "@/lib/athleteDelete";
import { fetchKlubMissing, klubIncompleteMsg } from "@/lib/klubProfile";

export type AthleteFormState = FormState<AthleteInput>;
export type KlubNameState = FormState<Record<string, unknown>>;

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
  const { note, ...rest } = data;
  const { base, priv } = splitKlubInput(rest);
  // Kosong dikirim sebagai "" agar peninjau bisa mengosongkan field; nomor WhatsApp pengurus di payload.private
  const payload: Record<string, unknown> = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, v ?? ""]));
  payload.private = Object.fromEntries(Object.entries(priv).map(([k, v]) => [k, v ?? ""]));
  const err = await submit(klubId, session.userId, "klub_update", payload, undefined, note);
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
  const missing = await fetchKlubMissing(await createServerSupabase(), klubId);
  if (missing.length) return { error: klubIncompleteMsg(missing, "klub") };
  const { data, state } = parseForm(athleteFormSchema, formData);
  if (!data) return state;
  const { base, profile } = splitAthleteInput(data);
  const { points, error: pointsErr } = await pointsPayload(formData);
  if (pointsErr) return { error: pointsErr };
  const dup = await iofIdTaken(base.iof_id);
  if (dup) return { fieldErrors: { iof_id: dup } };
  const err = await submit(klubId, session.userId, "athlete_create", { ...base, photo: base.photo ?? "", iof_id: base.iof_id ?? "", points, profile });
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
  const dup = await iofIdTaken(base.iof_id, athleteId);
  if (dup) return { fieldErrors: { iof_id: dup } };
  const err = await submit(klubId, session.userId, "athlete_update", { ...base, photo: base.photo ?? "", iof_id: base.iof_id ?? "", points, profile }, athleteId);
  if (err) return { error: err };
  redirect("/admin/klub-saya?submitted=1");
}

export async function submitAthleteDelete(athleteId: string): Promise<{ error?: string }> {
  const { session, klubId } = await klubSession();
  const supabase = await createServerSupabase();
  const { data: athlete } = await supabase.from("athletes").select("name").eq("id", athleteId).eq("klub_id", klubId).maybeSingle();
  if (!athlete) return { error: "Atlet tidak ditemukan." };
  if (await athleteHasHistory(supabase, athleteId)) return { error: ATHLETE_HISTORY_MSG };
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
