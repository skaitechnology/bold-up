// Session reminders: the small pure rules shared by the screens, the actions and the e-mail job.
// Planning and sending belong to the database (supabase/migrations/20261202100200_booking_reminders.sql).

import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { addDaysToKey, firstName, formatDayLong, formatTime, parisDateKey } from "@/lib/format";

/** Delays offered as one tap, in minutes before the session. */
export const REMINDER_OFFSETS = [15, 30, 60, 120, 180, 240, 1440] as const;
export const REMINDER_OFFSET_MIN = 5;
export const REMINDER_OFFSET_MAX = 7 * 1440;
export const REMINDER_MAX_OFFSETS = 6;
export const REMINDER_MESSAGE_MAX = 500;
/** Same defaults as the table. */
export const DEFAULT_REMINDER_OFFSETS = [1440, 120];

/** What exists today: "sms" and "push" have no provider, so they cannot be chosen. */
export const REMINDER_CHANNELS = ["app", "email"] as const;
export const PLANNED_CHANNELS = ["sms", "push"] as const;
export type ReminderChannel = (typeof REMINDER_CHANNELS)[number];
export type ReminderStatus = "pending" | "sending" | "sent" | "failed" | "cancelled";

export const isReminderOffset = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= REMINDER_OFFSET_MIN && value <= REMINDER_OFFSET_MAX;

/** Valid delays only, each once, the earliest reminder first. */
export function cleanOffsets(values: readonly unknown[] | null | undefined): number[] {
  return [...new Set((values ?? []).filter(isReminderOffset))].sort((a, b) => b - a).slice(0, REMINDER_MAX_OFFSETS);
}

export const OFFSET_UNITS = { min: 1, h: 60, d: 1440 } as const;
export type OffsetUnit = keyof typeof OFFSET_UNITS;

/** « 45 » + minutes → 45. Null when it is not a whole number, or outside 5 minutes – 7 days. */
export function parseOffset(text: string, unit: OffsetUnit): number | null {
  if (!/^\d{1,5}$/.test(text.trim())) return null;
  const minutes = Number(text.trim()) * OFFSET_UNITS[unit];
  return isReminderOffset(minutes) ? minutes : null;
}

/** 15 min · 2 h · 24 h · 2 j */
export function offsetLabel(minutes: number, locale: Locale): string {
  const day = locale === "fr" ? "j" : "d";
  if (minutes >= 2880 && minutes % 1440 === 0) return `${minutes / 1440} ${day}`;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${String(minutes % 60).padStart(2, "0")}`;
}

/** 18h00 in French, 18:00 in English (Paris time). */
export function sessionClock(startsAt: string | Date, locale: Locale): string {
  const time = formatTime(startsAt, locale);
  return locale === "fr" ? time.replace(":", "h") : time;
}

/** Today, tomorrow or a date, on the calendar of Paris. */
export function sessionDay(startsAt: string | Date, now: Date): "today" | "tomorrow" | "date" {
  const key = parisDateKey(startsAt);
  const today = parisDateKey(now);
  return key === today ? "today" : key === addDaysToKey(today, 1) ? "tomorrow" : "date";
}

type Words = Dictionary["pro"]["reminders"];

/** « aujourd'hui à 18h00 », « demain à 9h30 », « le vendredi 4 décembre à 18h00 ». */
export function reminderWhen(words: Words, startsAt: string | Date, now: Date, locale: Locale): string {
  const time = sessionClock(startsAt, locale);
  const day = sessionDay(startsAt, now);
  return day === "date" ? words.when.date(formatDayLong(startsAt, locale), time) : words.when[day](time);
}

/** The ready-made message, first names only. */
export function reminderMessage(words: Words, input: { client: string; coach: string; startsAt: string | Date }, now: Date, locale: Locale): string {
  return words.message(firstName(input.client), firstName(input.coach), reminderWhen(words, input.startsAt, now, locale));
}

/** A planned reminder whose session has started was never sent: say so instead of « Prévu ». */
export function shownStatus(row: { status: string; session_at: string }, now: Date): ReminderStatus | "missed" {
  const status = row.status as ReminderStatus;
  return (status === "pending" || status === "sending") && new Date(row.session_at) <= now ? "missed" : status;
}
