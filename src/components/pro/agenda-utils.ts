// Pure time arithmetic for the coach's agenda: everything is expressed on the clocks of
// Paris, whatever the device says, like the rest of the scheduling (see lib/format.ts).

import { weekdayOf, type DateKey } from "@/lib/calendar";
import { TIME_ZONE, parisDateKey } from "@/lib/format";

const HOUR_MS = 3_600_000;

/** The instant at which the clocks in Paris show `key` at `hour`:`minute`. Handles daylight saving. */
export function parisInstant(key: DateKey, hour: number, minute = 0): Date {
  const guess = new Date(`${key}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00Z`);
  const shown = new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE, dateStyle: "short", timeStyle: "medium" }).format(guess);
  const offsetMs = new Date(`${shown.replace(" ", "T")}Z`).getTime() - guess.getTime();
  return new Date(guess.getTime() - offsetMs);
}

/** Minutes since midnight on the clocks of Paris. */
export function parisMinutes(value: string | number | Date): number {
  const [hour, minute] = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hour12: false })
    .format(new Date(value))
    .split(":")
    .map(Number) as [number, number];
  return (hour % 24) * 60 + minute;
}

export type Rule = { weekday: number; start_time: string; end_time: string };

const toMinutes = (time: string) => {
  const [hour, minute] = time.split(":").map(Number) as [number, number];
  return hour * 60 + minute;
};

/** Whether the hour starting at `hour` on `key` is inside the coach's weekly opening hours. */
export function isOpenHour(rules: readonly Rule[], key: DateKey, hour: number): boolean {
  const weekday = weekdayOf(key);
  return rules.some((rule) => rule.weekday === weekday && toMinutes(rule.start_time) < (hour + 1) * 60 && toMinutes(rule.end_time) > hour * 60);
}

/**
 * First and last hour shown by the week grid: 8 h to 20 h as in the prototype, widened to
 * the coach's opening hours and to the sessions on screen (never past 6 h – 23 h).
 */
export function gridHours(rules: readonly Rule[], sessions: readonly { startsAt: string; endsAt: string }[]): { first: number; last: number } {
  let first = 8;
  let last = 20;
  for (const rule of rules) {
    first = Math.min(first, Math.floor(toMinutes(rule.start_time) / 60));
    last = Math.max(last, Math.ceil(toMinutes(rule.end_time) / 60) - 1);
  }
  for (const session of sessions) {
    const start = parisMinutes(session.startsAt);
    const end = start + Math.max(15, Math.round((new Date(session.endsAt).getTime() - new Date(session.startsAt).getTime()) / 60000));
    first = Math.min(first, Math.floor(start / 60));
    last = Math.max(last, Math.ceil(end / 60) - 1);
  }
  return { first: Math.max(6, first), last: Math.min(23, Math.max(last, first)) };
}

/** Whether [start, end) overlaps the hour starting at `hourStart` (both as instants). */
export function overlapsHour(startsAt: string, endsAt: string, hourStart: Date): boolean {
  const from = hourStart.getTime();
  return new Date(startsAt).getTime() < from + HOUR_MS && new Date(endsAt).getTime() > from;
}

/** The Paris hours (0-23) of one day covered by a list of blocks. */
export function blockedHoursOf(blocks: readonly { starts_at: string; ends_at: string }[], key: DateKey): number[] {
  const hours: number[] = [];
  for (let hour = 0; hour < 24; hour++) {
    const start = parisInstant(key, hour);
    if (blocks.some((block) => overlapsHour(block.starts_at, block.ends_at, start))) hours.push(hour);
  }
  return hours;
}

/** Sum of the minutes the weekly rules open between two days (inclusive), days off excluded. */
export function openMinutesBetween(rules: readonly Rule[], from: DateKey, to: DateKey, daysOff: readonly { from: DateKey; to: DateKey }[] = []): number {
  let total = 0;
  for (let cursor = new Date(`${from}T12:00:00Z`); cursor.toISOString().slice(0, 10) <= to; cursor = new Date(cursor.getTime() + 24 * HOUR_MS)) {
    const key = cursor.toISOString().slice(0, 10);
    if (daysOff.some((off) => off.from <= key && key <= off.to)) continue;
    const weekday = weekdayOf(key);
    for (const rule of rules) if (rule.weekday === weekday) total += Math.max(0, toMinutes(rule.end_time) - toMinutes(rule.start_time));
  }
  return total;
}

export { parisDateKey };
