"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isEmailConfigured } from "@/app/api/cron/reminders/email";
import { fail, ok, toErrorCode, type ActionResult } from "@/lib/errors";
import { REMINDER_CHANNELS, REMINDER_MAX_OFFSETS, REMINDER_MESSAGE_MAX, REMINDER_OFFSET_MAX, REMINDER_OFFSET_MIN, cleanOffsets } from "@/lib/reminders";
import { createClient } from "@/lib/supabase/server";

const messageSchema = z.object({ bookingId: z.uuid(), message: z.string().trim().min(1).max(REMINDER_MESSAGE_MAX) });

/** Sends a reminder now, in the app. The database checks the coach, the session and the pace. */
export async function sendReminderAction(bookingId: string, message: string): Promise<ActionResult> {
  const parsed = messageSchema.safeParse({ bookingId, message });
  if (!parsed.success) return fail("invalid_input");
  const supabase = await createClient();
  const { error } = await supabase.rpc("send_manual_reminder", { p_booking_id: parsed.data.bookingId, p_message: parsed.data.message });
  if (error) return fail(toErrorCode(error));
  revalidatePath("/pro/notifications");
  return ok();
}

export type ReminderRow = { id: string; kind: string; channel: string; offset_min: number | null; status: string; message: string | null; due_at: string; sent_at: string | null; session_at: string };

/** The history of one session, newest first. Row level security: the coach's own rows only. */
export async function listRemindersAction(bookingId: string): Promise<ActionResult<ReminderRow[]>> {
  if (!z.uuid().safeParse(bookingId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("booking_reminders")
    .select("id, kind, channel, offset_min, status, message, due_at, sent_at, session_at")
    .eq("booking_id", bookingId)
    .order("due_at", { ascending: false })
    .limit(30);
  if (error) return fail(toErrorCode(error));
  return ok(data);
}

const settingsSchema = z.object({
  enabled: z.boolean(),
  offsets: z.array(z.number().int().min(REMINDER_OFFSET_MIN).max(REMINDER_OFFSET_MAX)).max(REMINDER_MAX_OFFSETS),
  channels: z.array(z.enum(REMINDER_CHANNELS)).min(1).max(REMINDER_CHANNELS.length),
});
export type ReminderSettingsInput = z.input<typeof settingsSchema>;

/** The automatic reminders of the signed-in coach. Saving plans (or cancels) the reminders of every session to come. */
export async function saveReminderSettingsAction(input: ReminderSettingsInput): Promise<ActionResult> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const channels = [...new Set(parsed.data.channels)];
  // without a provider nothing would ever leave: refused rather than pretended
  if (channels.includes("email") && !isEmailConfigured()) return fail("not_configured");
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return fail("not_authenticated");
  const { error } = await supabase
    .from("coach_reminder_settings")
    .upsert({ coach_id: userId, enabled: parsed.data.enabled, offsets_min: cleanOffsets(parsed.data.offsets), channels, updated_at: new Date().toISOString() });
  if (error) return fail(toErrorCode(error));
  revalidatePath("/pro/profil");
  return ok();
}
