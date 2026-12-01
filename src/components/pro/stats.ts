// Revenue and activity figures of a coach, computed from their real bookings.
// Pure functions on Paris date keys: no I/O, no clock of their own (`now` is passed in),
// so every figure shown in « Mes revenus / stats » is unit-tested (tests/unit/pro.test.ts).
//
// What counts: a session is "carried out" when it is completed, or accepted and already
// over (the coach has not marked it yet). Requests, declined and cancelled bookings never
// count. BoldUP takes no commission, so revenue is simply the sum of the session prices.

import { addMonths, endOfMonth, startOfMonth, startOfWeek, type DateKey } from "@/lib/calendar";
import { addDaysToKey, parisDateKey } from "@/lib/format";
import { openMinutesBetween, type Rule } from "./agenda-utils";

export type StatSession = {
  id: string;
  startsAt: string;
  endsAt: string;
  durationMin: number;
  priceCents: number;
  status: string;
  customerId: string;
  customerName: string;
  service: string;
};

export function isCarriedOut(session: Pick<StatSession, "status" | "endsAt">, now: Date): boolean {
  return session.status === "completed" || (session.status === "accepted" && new Date(session.endsAt) <= now);
}

/** Sessions carried out, oldest first. */
export function carriedOut(sessions: readonly StatSession[], now: Date): StatSession[] {
  return sessions.filter((session) => isCarriedOut(session, now)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export type Totals = { sessions: number; revenueCents: number; minutes: number };

const sum = (list: readonly StatSession[]): Totals => ({
  sessions: list.length,
  revenueCents: list.reduce((total, session) => total + session.priceCents, 0),
  minutes: list.reduce((total, session) => total + session.durationMin, 0),
});

/** Totals of the sessions carried out between two Paris days (inclusive). */
export function totalsBetween(sessions: readonly StatSession[], from: DateKey, to: DateKey, now: Date): Totals {
  return sum(
    carriedOut(sessions, now).filter((session) => {
      const key = parisDateKey(session.startsAt);
      return key >= from && key <= to;
    }),
  );
}

/** Change from `previous` to `current` in percent, rounded. Null when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export type MonthFigures = {
  month: Totals;
  previous: Totals;
  /** Sessions more (or fewer) than last month. */
  sessionsDelta: number;
  /** Revenue change in percent, null when last month had none. */
  revenueChange: number | null;
  /** Confirmed sessions still to come this month. */
  upcoming: number;
  /** Share of the opened hours that were booked, month to date, 0-100. Null when no hour was open. */
  fillRate: number | null;
  openMinutes: number;
  bookedMinutes: number;
};

/**
 * « Vos chiffres du mois »: this month to date against the whole of last month, and the
 * fill rate, i.e. the booked minutes over the minutes the weekly hours opened since the 1st.
 */
export function monthFigures(
  sessions: readonly StatSession[],
  todayKey: DateKey,
  now: Date,
  rules: readonly Rule[],
  daysOff: readonly { from: DateKey; to: DateKey }[] = [],
): MonthFigures {
  const from = startOfMonth(todayKey);
  const month = totalsBetween(sessions, from, todayKey, now);
  const previousStart = startOfMonth(addMonths(todayKey, -1));
  const previous = totalsBetween(sessions, previousStart, endOfMonth(previousStart), now);
  const upcoming = sessions.filter((session) => session.status === "accepted" && new Date(session.endsAt) > now && parisDateKey(session.startsAt) <= endOfMonth(todayKey)).length;
  // booked time: everything held between the 1st and today, carried out or still to come today
  const bookedMinutes = sessions
    .filter((session) => {
      const key = parisDateKey(session.startsAt);
      return (session.status === "accepted" || session.status === "completed") && key >= from && key <= todayKey;
    })
    .reduce((total, session) => total + session.durationMin, 0);
  const openMinutes = openMinutesBetween(rules, from, todayKey, daysOff);
  return {
    month,
    previous,
    sessionsDelta: month.sessions - previous.sessions,
    revenueChange: percentChange(month.revenueCents, previous.revenueCents),
    upcoming,
    fillRate: openMinutes > 0 ? Math.min(100, Math.round((bookedMinutes / openMinutes) * 100)) : null,
    openMinutes,
    bookedMinutes,
  };
}

export type DayFigures = { key: DateKey; revenueCents: number; sessions: StatSession[] };

/** One entry per day between two keys (inclusive), with the sessions carried out that day. */
export function dailyFigures(sessions: readonly StatSession[], from: DateKey, to: DateKey, now: Date): DayFigures[] {
  const done = carriedOut(sessions, now);
  const days: DayFigures[] = [];
  for (let key = from; key <= to; key = addDaysToKey(key, 1)) {
    const list = done.filter((session) => parisDateKey(session.startsAt) === key);
    days.push({ key, revenueCents: list.reduce((total, session) => total + session.priceCents, 0), sessions: list });
  }
  return days;
}

/** The window the revenue explorer works on: four calendar weeks, the current one last. */
export function explorerWindow(todayKey: DateKey): { from: DateKey; to: DateKey } {
  const monday = startOfWeek(todayKey);
  return { from: addDaysToKey(monday, -21), to: addDaysToKey(monday, 6) };
}

export type WeekFigures = { from: DateKey; to: DateKey; revenueCents: number; sessions: number };

/** Groups consecutive days (a multiple of seven, starting on a Monday) into weeks. */
export function weeklyFigures(days: readonly DayFigures[]): WeekFigures[] {
  const weeks: WeekFigures[] = [];
  for (let index = 0; index + 7 <= days.length; index += 7) {
    const slice = days.slice(index, index + 7);
    weeks.push({
      from: slice[0]!.key,
      to: slice[6]!.key,
      revenueCents: slice.reduce((total, day) => total + day.revenueCents, 0),
      sessions: slice.reduce((total, day) => total + day.sessions.length, 0),
    });
  }
  return weeks;
}

export type MonthBar = { key: string; from: DateKey; revenueCents: number; sessions: number };

/** Revenue of the last `count` months, oldest first, the current month (to date) last. */
export function monthlyFigures(sessions: readonly StatSession[], todayKey: DateKey, now: Date, count = 6): MonthBar[] {
  const months: MonthBar[] = [];
  for (let offset = count - 1; offset >= 0; offset--) {
    const from = startOfMonth(addMonths(startOfMonth(todayKey), -offset));
    const totals = totalsBetween(sessions, from, offset === 0 ? todayKey : endOfMonth(from), now);
    months.push({ key: from.slice(0, 7), from, revenueCents: totals.revenueCents, sessions: totals.sessions });
  }
  return months;
}

/** The latest sessions carried out, newest first (« Transactions récentes »). */
export function recentTransactions(sessions: readonly StatSession[], now: Date, limit = 8): StatSession[] {
  return carriedOut(sessions, now).reverse().slice(0, limit);
}

export type ClientSummary = { id: string; name: string; sessions: number; upcoming: number; firstKey: DateKey | null; lastKey: DateKey | null };

/** The coach's clients, from their real bookings: those with a session held or confirmed, most recent first. */
export function clientSummaries(sessions: readonly StatSession[], now: Date): ClientSummary[] {
  const clients = new Map<string, ClientSummary>();
  for (const session of [...sessions].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    if (session.status !== "accepted" && session.status !== "completed") continue;
    const key = parisDateKey(session.startsAt);
    const done = isCarriedOut(session, now);
    const current = clients.get(session.customerId) ?? { id: session.customerId, name: session.customerName, sessions: 0, upcoming: 0, firstKey: null, lastKey: null };
    if (done) {
      current.sessions += 1;
      current.firstKey ??= key;
      current.lastKey = key;
    } else {
      current.upcoming += 1;
    }
    clients.set(session.customerId, current);
  }
  return [...clients.values()].sort((a, b) => (b.lastKey ?? "").localeCompare(a.lastKey ?? "") || b.upcoming - a.upcoming || a.name.localeCompare(b.name));
}
