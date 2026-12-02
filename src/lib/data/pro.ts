import "server-only";
import { cache } from "react";
import { parseChecklist } from "@/lib/domain";
import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in coach's own profile with everything the editor needs.
 *
 * Read from `coach_profiles_private` / `coach_services_private`: the personal columns
 * (what a coach can hide, the switches, the prices) are not readable from the tables by
 * the API roles; these views return the real values of the caller's own row only (and
 * every row to an administrator). Writes still go to the tables.
 */
export const getOwnCoach = cache(async (userId: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("coach_profiles_private")
    .select(
      "*, coach_sports(sport_id), coach_services:coach_services_private(id, name, description, duration_min, price_cents, format, is_active, sort_order, created_at), coach_qualifications(id, kind, title, issuer, year_obtained, status, created_at), availability_rules(id, weekday, start_time, end_time)",
    )
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(`getOwnCoach: ${error.message}`);
  return data;
});

export type OwnCoach = NonNullable<Awaited<ReturnType<typeof getOwnCoach>>>;

/** Completion checklist, computed by the database from the real rows. */
export const getChecklist = cache(async (coachId: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("coach_checklist", { p_coach_id: coachId });
  if (error) throw new Error(`getChecklist: ${error.message}`);
  return parseChecklist(data);
});

export const listDocumentTypes = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("document_types").select("*").order("sort_order");
  if (error) throw new Error(`listDocumentTypes: ${error.message}`);
  return data;
});

export async function listCoachDocuments(coachId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("coach_documents")
    .select("id, type_code, file_name, mime_type, size_bytes, status, precheck, reference, expires_on, review_note, reviewed_at, is_demo, created_at")
    .eq("coach_id", coachId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`listCoachDocuments: ${error.message}`);
  return data;
}

export async function listVerificationEvents(coachId: string, limit = 40) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("verification_events")
    .select("id, document_id, scope, from_status, to_status, actor_role, note, is_internal, created_at")
    .eq("coach_id", coachId)
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`listVerificationEvents: ${error.message}`);
  return data;
}

export async function listDaysOff(coachId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("availability_exceptions")
    .select("id, starts_on, ends_on, reason")
    .eq("coach_id", coachId)
    .order("starts_on");
  if (error) throw new Error(`listDaysOff: ${error.message}`);
  return data;
}

/** Hours the coach closed by hand, from yesterday on (older ones no longer matter). */
export async function listBlocks(coachId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("availability_blocks")
    .select("id, starts_at, ends_at")
    .eq("coach_id", coachId)
    .gte("ends_at", new Date(Date.now() - 24 * 3_600_000).toISOString())
    .order("starts_at");
  if (error) throw new Error(`listBlocks: ${error.message}`);
  return data;
}

/** The account behind the coach profile: name, e-mail, phone, address, language, deletion request. */
export async function getOwnAccount(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("full_name, email, phone, address, city, postal_code, locale, deletion_requested_at, created_at").eq("id", userId).maybeSingle();
  if (error) throw new Error(`getOwnAccount: ${error.message}`);
  return data;
}

/** Kinds that have their own place (messages) or their own cards (requests): not lines of the notifications centre. */
export const ELSEWHERE_KINDS = ["message_received", "booking_requested"];

/** The bell: requests waiting for an answer, plus the unread notifications. */
export async function countProNotifications(userId: string): Promise<number> {
  const supabase = await createClient();
  const [requests, unread] = await Promise.all([
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("coach_id", userId).eq("status", "requested").gt("starts_at", new Date().toISOString()),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null).not("kind", "in", `(${ELSEWHERE_KINDS.join(",")})`),
  ]);
  return (requests.count ?? 0) + (unread.count ?? 0);
}

/** The coach's automatic reminders (null until they are saved once) and how many are planned. */
export async function getReminderSettings(coachId: string) {
  const supabase = await createClient();
  const [settings, planned] = await Promise.all([
    supabase.from("coach_reminder_settings").select("enabled, offsets_min, channels").eq("coach_id", coachId).maybeSingle(),
    supabase.from("booking_reminders").select("id", { count: "exact", head: true }).eq("coach_id", coachId).eq("status", "pending").gt("session_at", new Date().toISOString()),
  ]);
  if (settings.error) throw new Error(`getReminderSettings: ${settings.error.message}`);
  return { settings: settings.data, planned: planned.count ?? 0 };
}

/** The latest reminders that left, or failed to, for the notifications centre. */
export async function listRecentReminders(coachId: string, limit = 6) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("booking_reminders")
    .select("id, booking_id, kind, channel, status, session_at, sent_at, created_at")
    .eq("coach_id", coachId)
    .in("status", ["sent", "failed"])
    .order("due_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`listRecentReminders: ${error.message}`);
  return data;
}
