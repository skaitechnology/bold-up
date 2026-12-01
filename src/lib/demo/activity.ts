// DEMONSTRATION DATA — daily activity (steps, calories, active minutes) and weather.
//
// BoldUP is not connected to a health app yet (Apple Santé / Google Fit are planned), and
// it calls no weather service. Everything in this file is fictional and deterministic, so
// the screens that show it (home, /activite) can be designed and tested; each of them
// carries a visible « Démo » marker. Nothing here is read from, or written to, the
// database. What IS real on those screens (sessions booked with a coach) comes from
// `src/lib/data/bookings.ts`, never from here.
//
// Pure functions only: no I/O, no clock. The caller passes today's Paris date key.

import { addDaysToKey } from "@/lib/format";

export type ActivityDay = {
  /** YYYY-MM-DD, Europe/Paris. */
  key: string;
  steps: number;
  kcal: number;
  /** Active minutes. */
  minutes: number;
};

export type ActivityGoals = { steps: number; kcal: number; minutes: number };
export type ActivityMetric = keyof ActivityGoals;
export const ACTIVITY_METRICS = ["steps", "kcal", "minutes"] as const satisfies readonly ActivityMetric[];

export const DEFAULT_GOALS: ActivityGoals = { steps: 10_000, kcal: 500, minutes: 60 };

/** What a goal may be set to, and by how much one tap changes it. */
export const GOAL_LIMITS: Record<ActivityMetric, { min: number; max: number; step: number }> = {
  steps: { min: 2_000, max: 30_000, step: 500 },
  kcal: { min: 100, max: 1_500, step: 50 },
  minutes: { min: 10, max: 180, step: 5 },
};

/** Where the person's own goals are kept: in their browser, nowhere else. */
export const GOALS_STORAGE_KEY = "bu.activity.goals.v1";

/** A day counts as active from this many active minutes (the streak is built on it). */
export const ACTIVE_DAY_MINUTES = 30;

/** Average stride used to turn steps into a distance estimate. */
const METRES_PER_STEP = 0.72;

// The week shown by the client's prototype, most recent first: today, yesterday, … six days ago.
const PATTERN: readonly Omit<ActivityDay, "key">[] = [
  { steps: 6_842, kcal: 312, minutes: 48 },
  { steps: 9_124, kcal: 421, minutes: 62 },
  { steps: 4_320, kcal: 198, minutes: 31 },
  { steps: 11_250, kcal: 534, minutes: 74 },
  { steps: 3_800, kcal: 175, minutes: 22 },
  { steps: 7_640, kcal: 348, minutes: 51 },
  { steps: 8_900, kcal: 410, minutes: 67 },
];

/** The last seven days ending today, oldest first (the order a chart reads). */
export function demoWeek(todayKey: string): ActivityDay[] {
  return PATTERN.map((day, index) => ({ key: addDaysToKey(todayKey, -index), ...day })).reverse();
}

export function demoToday(todayKey: string): ActivityDay {
  return { key: todayKey, ...PATTERN[0]! };
}

/** How far along a goal, from 0 to 1 (a ring never overfills). */
export function goalRatio(value: number, goal: number): number {
  if (!(goal > 0) || !(value > 0)) return 0;
  return Math.min(1, value / goal);
}

/** The same as a whole percentage, which may exceed 100 once the goal is passed. */
export function goalPercent(value: number, goal: number): number {
  if (!(goal > 0) || !(value > 0)) return 0;
  return Math.round((value / goal) * 100);
}

/** Brings a goal back inside its limits and onto its step. */
export function clampGoal(metric: ActivityMetric, value: number): number {
  const { min, max, step } = GOAL_LIMITS[metric];
  if (!Number.isFinite(value)) return DEFAULT_GOALS[metric];
  return Math.min(max, Math.max(min, Math.round(value / step) * step));
}

/** One tap on « + » or « − ». */
export function stepGoal(metric: ActivityMetric, value: number, direction: -1 | 1): number {
  return clampGoal(metric, value + direction * GOAL_LIMITS[metric].step);
}

/** Reads goals saved in the browser. Anything missing or malformed falls back to the default. */
export function parseGoals(raw: string | null | undefined): ActivityGoals {
  if (!raw) return DEFAULT_GOALS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_GOALS;
  }
  if (!data || typeof data !== "object") return DEFAULT_GOALS;
  const source = data as Record<string, unknown>;
  const read = (metric: ActivityMetric) => (typeof source[metric] === "number" ? clampGoal(metric, source[metric] as number) : DEFAULT_GOALS[metric]);
  return { steps: read("steps"), kcal: read("kcal"), minutes: read("minutes") };
}

export const isActiveDay = (day: Pick<ActivityDay, "minutes">, threshold: number = ACTIVE_DAY_MINUTES) => day.minutes >= threshold;

/**
 * Consecutive active days, counted back from the most recent one. `days` is oldest first
 * and ends today. A today that is not active yet does not break the streak: the day is
 * not over, so the count starts from yesterday.
 */
export function activeStreak(days: readonly ActivityDay[], threshold: number = ACTIVE_DAY_MINUTES): number {
  let index = days.length - 1;
  if (index >= 0 && !isActiveDay(days[index]!, threshold)) index -= 1;
  let streak = 0;
  for (; index >= 0 && isActiveDay(days[index]!, threshold); index -= 1) streak += 1;
  return streak;
}

export type WeekSummary = {
  totals: ActivityGoals;
  /** Daily averages, rounded. */
  averages: ActivityGoals;
  activeDays: number;
  /** Key of the day with the most steps, or null for an empty week. */
  bestDay: string | null;
};

export function weekSummary(days: readonly ActivityDay[], threshold: number = ACTIVE_DAY_MINUTES): WeekSummary {
  const sum = (metric: ActivityMetric) => days.reduce((total, day) => total + day[metric], 0);
  const totals = { steps: sum("steps"), kcal: sum("kcal"), minutes: sum("minutes") };
  const count = Math.max(1, days.length);
  const best = days.reduce<ActivityDay | null>((top, day) => (!top || day.steps > top.steps ? day : top), null);
  return {
    totals,
    averages: { steps: Math.round(totals.steps / count), kcal: Math.round(totals.kcal / count), minutes: Math.round(totals.minutes / count) },
    activeDays: days.filter((day) => isActiveDay(day, threshold)).length,
    bestDay: best?.key ?? null,
  };
}

/** Distance estimate from a step count, in kilometres with one decimal. */
export function stepsToKm(steps: number): number {
  return Math.round(((Math.max(0, steps) * METRES_PER_STEP) / 1000) * 10) / 10;
}

// ---------------------------------------------------------------- weather (fictional)

export const WEATHER_KINDS = ["sun", "partly", "cloud", "overcast", "fog", "drizzle", "rain", "showers", "snow", "storm"] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];
export type DemoWeather = { kind: WeatherKind; tempC: number };

// Rough monthly normals for the Paris area (°C), January first: only there so that a
// demo shown in July does not announce 6°.
const MONTH_TEMP = [5, 6, 9, 12, 16, 19, 21, 21, 18, 13, 9, 6] as const;
const COLD: readonly WeatherKind[] = ["overcast", "cloud", "rain", "fog", "partly", "drizzle", "snow"];
const MILD: readonly WeatherKind[] = ["partly", "cloud", "showers", "sun", "overcast", "rain"];
const WARM: readonly WeatherKind[] = ["sun", "partly", "sun", "cloud", "storm", "showers"];

/** A plausible, invented weather for a day: same date, same answer. Never a forecast. */
export function demoWeather(todayKey: string): DemoWeather {
  const [, month = 1, day = 1] = todayKey.split("-").map(Number);
  const index = Math.min(11, Math.max(0, month - 1));
  const season = index <= 1 || index >= 10 ? COLD : index >= 5 && index <= 8 ? WARM : MILD;
  const kind = season[(day + index) % season.length]!;
  const swing = ((day * 7) % 5) - 2;
  // it does not snow at 8°: keep the invented figure coherent with the invented sky
  const tempC = kind === "snow" ? Math.min(1, MONTH_TEMP[index]! + swing - 5) : MONTH_TEMP[index]! + swing;
  return { kind, tempC };
}
