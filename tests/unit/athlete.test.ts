import { describe, expect, it } from "vitest";
import { bodyMassIndex, EMPTY_TRAINING_PROFILE, isEmptyTrainingProfile, parseTrainingProfile, toNumber } from "@/components/account/training-profile";
import {
  ACTIVE_DAY_MINUTES,
  activeStreak,
  clampGoal,
  DEFAULT_GOALS,
  demoToday,
  demoWeather,
  demoWeek,
  GOAL_LIMITS,
  goalPercent,
  goalRatio,
  parseGoals,
  stepGoal,
  stepsToKm,
  WEATHER_KINDS,
  weekSummary,
  type ActivityDay,
} from "@/lib/demo/activity";
import { isSessionConfirmedAhead, isSessionDone, LOYALTY_TIERS, loyaltyStatus, tallySessions, tierFor, type SessionLike } from "@/lib/loyalty";

// ---------------------------------------------------------------- loyalty (real sessions)

const NOW = new Date("2026-11-30T12:00:00Z");
const session = (status: string, endsAt: string, over: Partial<SessionLike> = {}): SessionLike => ({
  status,
  starts_at: new Date(new Date(endsAt).getTime() - 3_600_000).toISOString(),
  ends_at: endsAt,
  duration_min: 60,
  coach: { id: "coach-a" },
  ...over,
});
const PAST = "2026-11-17T18:30:00Z";
const FUTURE = "2026-12-02T07:30:00Z";

describe("which sessions count towards the status", () => {
  it("counts a completed session, and an accepted one only once it is over", () => {
    expect(isSessionDone(session("completed", PAST), NOW)).toBe(true);
    expect(isSessionDone(session("accepted", PAST), NOW)).toBe(true);
    expect(isSessionDone(session("accepted", FUTURE), NOW)).toBe(false);
    // ends exactly now: it has taken place
    expect(isSessionDone(session("accepted", NOW.toISOString()), NOW)).toBe(true);
  });
  it("never counts a request, a declined or a cancelled session, past or future", () => {
    for (const status of ["requested", "declined", "cancelled"]) {
      expect(isSessionDone(session(status, PAST), NOW), status).toBe(false);
      expect(isSessionDone(session(status, FUTURE), NOW), status).toBe(false);
    }
  });
  it("keeps a confirmed session that is still ahead apart: it will count later", () => {
    expect(isSessionConfirmedAhead(session("accepted", FUTURE), NOW)).toBe(true);
    expect(isSessionConfirmedAhead(session("accepted", PAST), NOW)).toBe(false);
    expect(isSessionConfirmedAhead(session("requested", FUTURE), NOW)).toBe(false);
  });
  it("tallies done, confirmed ahead, pending, minutes and distinct coaches", () => {
    const tally = tallySessions(
      [
        session("completed", PAST, { duration_min: 60, coach: { id: "coach-a" } }),
        session("accepted", PAST, { duration_min: 45, coach: { id: "coach-b" } }),
        session("completed", "2026-11-20T10:00:00Z", { duration_min: 30, coach: { id: "coach-a" } }),
        session("accepted", FUTURE, { coach: { id: "coach-c" } }),
        session("requested", FUTURE),
        session("requested", PAST), // an unanswered request that has lapsed is not "pending"
        session("cancelled", PAST),
        session("declined", FUTURE),
      ],
      NOW,
    );
    expect(tally).toEqual({ done: 3, confirmedAhead: 1, pending: 1, minutes: 135, coaches: 2 });
  });
  it("is zero everywhere for someone who has not booked yet", () => {
    expect(tallySessions([], NOW)).toEqual({ done: 0, confirmedAhead: 0, pending: 0, minutes: 0, coaches: 0 });
  });
});

describe("Statut BoldUP", () => {
  it("has three tiers, in ascending order of sessions and of discount", () => {
    expect(LOYALTY_TIERS.map((tier) => tier.key)).toEqual(["bronze", "argent", "or"]);
    expect(LOYALTY_TIERS[0].minSessions).toBe(0);
    for (let index = 1; index < LOYALTY_TIERS.length; index += 1) {
      expect(LOYALTY_TIERS[index]!.minSessions).toBeGreaterThan(LOYALTY_TIERS[index - 1]!.minSessions);
      expect(LOYALTY_TIERS[index]!.discountPct).toBeGreaterThan(LOYALTY_TIERS[index - 1]!.discountPct);
    }
  });
  it("matches the prototype: 27 sessions is Argent, 8 more for Or, discounts up to 25 %", () => {
    const status = loyaltyStatus(27);
    expect(status.tier.key).toBe("argent");
    expect(status.next?.key).toBe("or");
    expect(status.remaining).toBe(8);
    expect(status.next?.discountPct).toBe(25);
    expect(status.progress).toBeCloseTo(17 / 25, 10);
  });
  it("changes tier exactly on the threshold", () => {
    expect(tierFor(0).key).toBe("bronze");
    expect(tierFor(9).key).toBe("bronze");
    expect(tierFor(10).key).toBe("argent");
    expect(tierFor(34).key).toBe("argent");
    expect(tierFor(35).key).toBe("or");
    expect(tierFor(500).key).toBe("or");
  });
  it("starts at Bronze with nothing done, ten sessions from Argent", () => {
    expect(loyaltyStatus(0)).toMatchObject({ sessions: 0, remaining: 10, progress: 0 });
    expect(loyaltyStatus(0).tier.key).toBe("bronze");
    expect(loyaltyStatus(1).remaining).toBe(9);
    expect(loyaltyStatus(1).progress).toBeCloseTo(0.1, 10);
    // a fresh tier starts its own bar from zero
    expect(loyaltyStatus(10).progress).toBe(0);
    expect(loyaltyStatus(10).remaining).toBe(25);
  });
  it("is complete at the top: no next tier, nothing remaining", () => {
    expect(loyaltyStatus(35)).toMatchObject({ next: null, remaining: 0, progress: 1 });
    expect(loyaltyStatus(80)).toMatchObject({ next: null, remaining: 0, progress: 1 });
  });
  it("treats nonsense as zero sessions rather than inventing a status", () => {
    for (const value of [-3, Number.NaN, Number.POSITIVE_INFINITY * 0]) expect(loyaltyStatus(value).sessions).toBe(0);
    expect(loyaltyStatus(12.9).sessions).toBe(12);
  });
});

// ---------------------------------------------------------------- demonstration activity

const TODAY = "2026-11-30";

describe("the demonstration week", () => {
  const week = demoWeek(TODAY);
  it("is seven consecutive days, oldest first, ending today", () => {
    expect(week.map((day) => day.key)).toEqual(["2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30"]);
  });
  it("crosses a month and a year without skipping a day", () => {
    expect(demoWeek("2027-01-02").map((day) => day.key)).toEqual(["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
  it("shows the prototype's figures for today and yesterday", () => {
    expect(week[6]).toEqual({ key: TODAY, steps: 6842, kcal: 312, minutes: 48 });
    expect(week[5]).toMatchObject({ steps: 9124, kcal: 421, minutes: 62 });
    expect(demoToday(TODAY)).toEqual(week[6]);
  });
  it("is the same whenever it is asked (no clock, no randomness)", () => {
    expect(demoWeek(TODAY)).toEqual(week);
  });
  it("sums and averages the week", () => {
    const summary = weekSummary(week);
    expect(summary.totals).toEqual({ steps: 51876, kcal: 2398, minutes: 355 });
    expect(summary.averages).toEqual({ steps: 7411, kcal: 343, minutes: 51 });
    expect(summary.activeDays).toBe(6);
    expect(summary.bestDay).toBe("2026-11-27"); // 11 250 steps
    expect(weekSummary([])).toMatchObject({ totals: { steps: 0, kcal: 0, minutes: 0 }, activeDays: 0, bestDay: null });
  });
});

describe("the streak of active days", () => {
  const day = (minutes: number, index: number): ActivityDay => ({ key: `2026-11-${String(10 + index).padStart(2, "0")}`, steps: 0, kcal: 0, minutes });
  const days = (...minutes: number[]) => minutes.map(day);
  it("counts back from today until the first day under the threshold", () => {
    expect(activeStreak(demoWeek(TODAY))).toBe(4); // 48, 62, 31, 74, then 22 breaks it
    expect(activeStreak(days(40, 10, 35, 30))).toBe(2);
  });
  it("uses the threshold inclusively", () => {
    expect(activeStreak(days(ACTIVE_DAY_MINUTES))).toBe(1);
    expect(activeStreak(days(ACTIVE_DAY_MINUTES - 1))).toBe(0);
  });
  it("does not break on a today that is not active yet: the day is not over", () => {
    expect(activeStreak(days(45, 50, 5))).toBe(2);
    // but yesterday missing does break it
    expect(activeStreak(days(45, 5, 5))).toBe(0);
  });
  it("is zero with no history, and can be asked with another threshold", () => {
    expect(activeStreak([])).toBe(0);
    expect(activeStreak(demoWeek(TODAY), 60)).toBe(1); // only yesterday (62); today's 48 is still in progress
  });
});

describe("goals", () => {
  it("measures progress without ever overfilling a ring", () => {
    expect(goalRatio(6842, 10000)).toBeCloseTo(0.6842, 10);
    expect(goalRatio(12000, 10000)).toBe(1);
    expect(goalRatio(0, 10000)).toBe(0);
    expect(goalRatio(500, 0)).toBe(0);
    expect(goalPercent(6842, 10000)).toBe(68);
    expect(goalPercent(6842, 11000)).toBe(62);
    expect(goalPercent(12000, 10000)).toBe(120);
    expect(goalPercent(100, 0)).toBe(0);
  });
  it("keeps a goal inside its limits and on its step", () => {
    expect(clampGoal("steps", 10240)).toBe(10000);
    expect(clampGoal("steps", 10260)).toBe(10500);
    expect(clampGoal("steps", 50)).toBe(GOAL_LIMITS.steps.min);
    expect(clampGoal("steps", 1e9)).toBe(GOAL_LIMITS.steps.max);
    expect(clampGoal("kcal", 512)).toBe(500);
    expect(clampGoal("minutes", 3)).toBe(GOAL_LIMITS.minutes.min);
    expect(clampGoal("minutes", Number.NaN)).toBe(DEFAULT_GOALS.minutes);
  });
  it("moves by one step per tap and stops at the limits", () => {
    expect(stepGoal("steps", 10000, 1)).toBe(10500);
    expect(stepGoal("steps", 10000, -1)).toBe(9500);
    expect(stepGoal("steps", GOAL_LIMITS.steps.max, 1)).toBe(GOAL_LIMITS.steps.max);
    expect(stepGoal("kcal", GOAL_LIMITS.kcal.min, -1)).toBe(GOAL_LIMITS.kcal.min);
    expect(stepGoal("minutes", 60, 1)).toBe(65);
  });
  it("reads what the browser kept, and falls back to the defaults on anything else", () => {
    expect(parseGoals(JSON.stringify({ steps: 11000, kcal: 500, minutes: 60 }))).toEqual({ steps: 11000, kcal: 500, minutes: 60 });
    expect(parseGoals(JSON.stringify({ steps: 8000 }))).toEqual({ ...DEFAULT_GOALS, steps: 8000 });
    expect(parseGoals(JSON.stringify({ steps: "8000", kcal: -40, minutes: 9999 }))).toEqual({ steps: DEFAULT_GOALS.steps, kcal: GOAL_LIMITS.kcal.min, minutes: GOAL_LIMITS.minutes.max });
    for (const raw of [null, undefined, "", "not json", "42", "null", "[]"]) expect(parseGoals(raw), String(raw)).toEqual(DEFAULT_GOALS);
  });
  it("estimates a distance from steps", () => {
    expect(stepsToKm(6842)).toBe(4.9);
    expect(stepsToKm(0)).toBe(0);
    expect(stepsToKm(-10)).toBe(0);
  });
});

describe("the demonstration weather", () => {
  it("gives the same sky for the same date", () => {
    expect(demoWeather(TODAY)).toEqual({ kind: "drizzle", tempC: 7 });
    expect(demoWeather(TODAY)).toEqual(demoWeather(TODAY));
  });
  it("only uses known skies, with a temperature that fits the season", () => {
    for (let month = 1; month <= 12; month += 1) {
      for (const day of [1, 9, 17, 28]) {
        const key = `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        const weather = demoWeather(key);
        expect(WEATHER_KINDS, key).toContain(weather.kind);
        expect(weather.tempC, key).toBeGreaterThanOrEqual(-5);
        expect(weather.tempC, key).toBeLessThanOrEqual(25);
        if (weather.kind === "snow") expect(weather.tempC, key).toBeLessThanOrEqual(1);
        if (month >= 6 && month <= 9) expect(weather.kind, key).not.toBe("snow");
      }
    }
  });
});

// ---------------------------------------------------------------- the on-device training profile

describe("body mass index", () => {
  it("computes the prototype's example", () => {
    expect(bodyMassIndex(168, 58)).toEqual({ value: 20.5, band: "normal" });
  });
  it("uses the four bands at their boundaries", () => {
    // 2 m tall: the index is a quarter of the weight
    expect(bodyMassIndex(200, 73)).toEqual({ value: 18.3, band: "under" });
    expect(bodyMassIndex(200, 74)).toEqual({ value: 18.5, band: "normal" });
    expect(bodyMassIndex(200, 99)).toEqual({ value: 24.8, band: "normal" });
    expect(bodyMassIndex(200, 100)).toEqual({ value: 25, band: "over" });
    expect(bodyMassIndex(200, 120)).toEqual({ value: 30, band: "obese" });
  });
  it("says nothing when a value is missing or outside the accepted bounds", () => {
    expect(bodyMassIndex(Number.NaN, 58)).toBeNull();
    expect(bodyMassIndex(168, Number.NaN)).toBeNull();
    expect(bodyMassIndex(99, 58)).toBeNull();
    expect(bodyMassIndex(251, 58)).toBeNull();
    expect(bodyMassIndex(168, 29)).toBeNull();
    expect(bodyMassIndex(168, 301)).toBeNull();
    expect(bodyMassIndex(toNumber(""), toNumber(""))).toBeNull(); // empty fields
  });
  it("accepts a decimal comma", () => {
    expect(toNumber("58,5")).toBe(58.5);
    expect(bodyMassIndex(toNumber("168"), toNumber("58,5"))?.value).toBe(20.7);
  });
});

describe("the training profile kept in the browser", () => {
  it("reads back what was stored", () => {
    const stored = { birthDate: "1998-03-15", sex: "female", height: "168", weight: "58", perWeek: "2" };
    expect(parseTrainingProfile(JSON.stringify(stored))).toEqual(stored);
    expect(isEmptyTrainingProfile(parseTrainingProfile(JSON.stringify(stored)))).toBe(false);
  });
  it("drops anything it does not recognise", () => {
    expect(parseTrainingProfile(JSON.stringify({ birthDate: "15/03/1998", sex: "robot", height: "tall", weight: 58, perWeek: "12" }))).toEqual(EMPTY_TRAINING_PROFILE);
    for (const raw of [null, undefined, "", "{", "7", "null"]) expect(parseTrainingProfile(raw), String(raw)).toEqual(EMPTY_TRAINING_PROFILE);
    expect(isEmptyTrainingProfile(EMPTY_TRAINING_PROFILE)).toBe(true);
  });
});
