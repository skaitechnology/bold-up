"use client";

import { clsx } from "clsx";
import { Dumbbell, Flame, Footprints, Minus, Plus, RotateCcw, Timer, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Chip } from "@/components/ui/chip";
import { ActivityRing, BarChart, CountUp, Meter, Reveal } from "@/components/ui/motion";
import {
  ACTIVE_DAY_MINUTES,
  ACTIVITY_METRICS,
  activeStreak,
  GOAL_LIMITS,
  goalPercent,
  isActiveDay,
  stepGoal,
  stepsToKm,
  weekSummary,
  type ActivityDay,
  type ActivityMetric,
} from "@/lib/demo/activity";
import { addDaysToKey, formatDateKey } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { intlLocale } from "@/lib/i18n/config";
import { useActivityGoals } from "./use-goals";

const ICONS: Record<ActivityMetric, LucideIcon> = { steps: Footprints, kcal: Flame, minutes: Timer };

/**
 * The activity screen's moving parts: today's rings, the streak, a week of history and the
 * goals. `week` is DEMONSTRATION data (oldest first, ending today); the goals are the
 * person's own, kept in their browser. `coachedDays` are the Paris days of this week on
 * which a real session with a coach took place or is confirmed: the only real data here.
 */
export function ActivityView({ week, coachedDays }: { week: ActivityDay[]; coachedDays: string[] }) {
  const { t, locale } = useI18n();
  const a = t.athlete.activity;
  const { goals, setGoal, resetGoals, customised } = useActivityGoals();
  const [metric, setMetric] = useState<ActivityMetric>("steps");

  const today = week[week.length - 1]!;
  const summary = weekSummary(week);
  const streak = activeStreak(week);
  const number = (value: number) => new Intl.NumberFormat(intlLocale(locale)).format(value);
  const withUnit = (key: ActivityMetric, value: number) => `${number(value)} ${a.units[key]}`;
  const dayName = (key: string) => (key === today.key ? a.week.today : key === addDaysToKey(today.key, -1) ? a.week.yesterday : formatDateKey(key, locale, "short"));
  const weekday = (key: string) => new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`)).replace(".", "");
  const status = (key: ActivityMetric) => {
    const left = goals[key] - today[key];
    return left <= 0 ? a.reached : a.remaining(withUnit(key, left));
  };

  return (
    <>
      {/* ------------------------------------------------------------ today: one ring that matters, two that follow */}
      <section aria-label={a.title} className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center lg:gap-16">
        <div className="flex justify-center">
          <ActivityRing value={today.steps} max={goals.steps} size={264} stroke={20} label={a.ringLabel(a.metrics.steps, goalPercent(today.steps, goals.steps))}>
            <Footprints size={22} className="text-volt" aria-hidden />
            <CountUp value={today.steps} locale={locale} duration={1500} className="stat mt-3 text-[58px] text-ink" />
            <span className="mt-2 text-[13px] font-medium text-muted">
              {a.units.steps} · {a.goal(number(goals.steps))}
            </span>
          </ActivityRing>
        </div>

        <div>
          <p className="text-[15px] font-semibold text-ink" data-testid="activity-steps-status">
            {status("steps")}
          </p>
          <p className="mt-1 text-[13.5px] text-muted">
            {a.distance} : <span className="tabular text-ink2">{new Intl.NumberFormat(intlLocale(locale), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(stepsToKm(today.steps))} km</span>
          </p>
          <ul className="mt-7 divide-y divide-line border-y border-line">
            {(["kcal", "minutes"] as const).map((key) => {
              const Icon = ICONS[key];
              return (
                <li key={key} className="flex items-center gap-5 py-5">
                  <ActivityRing value={today[key]} max={goals[key]} size={84} stroke={9} label={a.ringLabel(a.metrics[key], goalPercent(today[key], goals[key]))}>
                    <Icon size={20} className="text-ink2" aria-hidden />
                  </ActivityRing>
                  <div className="min-w-0 flex-1">
                    <p className="eyebrow text-muted">{a.metrics[key]}</p>
                    <p className="mt-1.5 flex items-baseline gap-2">
                      <CountUp value={today[key]} locale={locale} duration={1200} className="stat text-[38px] text-ink" />
                      <span className="text-[13px] text-muted">
                        {a.units[key]} · {a.goal(number(goals[key]))}
                      </span>
                    </p>
                    <p className="mt-1 text-[13px] text-muted">{status(key)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ streak */}
      <Reveal>
        <section aria-labelledby="activity-streak" className="mt-14 border-t border-line pt-10 md:mt-20 md:pt-14">
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 id="activity-streak" className="eyebrow text-muted">
                {a.streak.title}
              </h2>
              <p className="mt-3 flex items-baseline gap-3">
                <CountUp value={streak} locale={locale} className="stat text-[72px] text-ink md:text-[96px]" />
                <span className="display text-[22px] text-ink2">{a.streak.unit(streak)}</span>
              </p>
              <p className="mt-2 text-[14px] text-muted">
                {a.streak.days(streak)} · {a.streak.activeDays(summary.activeDays, week.length)}
              </p>
            </div>
            <div>
              {/* seven dots must fit a 360 px screen: they share the row instead of keeping a fixed size */}
              <ol className="flex max-w-[340px] gap-1.5 sm:gap-2.5" aria-label={a.week.title}>
                {week.map((day) => {
                  const active = isActiveDay(day);
                  const isToday = day.key === today.key;
                  return (
                    <li key={day.key} className="flex min-w-0 flex-1 flex-col items-center gap-2" title={`${dayName(day.key)} : ${withUnit("minutes", day.minutes)}`}>
                      <span
                        className={clsx(
                          "relative flex aspect-square w-full max-w-10 items-center justify-center rounded-full text-[12px] font-semibold tabular",
                          active ? (isToday ? "bg-volt text-black" : "bg-white text-black") : "border border-line2 text-faint",
                        )}
                      >
                        {day.minutes}
                        {/* a real session with a coach that day */}
                        {coachedDays.includes(day.key) ? (
                          <span className="absolute -right-1 -top-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-black text-volt ring-1 ring-volt-line" title={a.week.withCoach}>
                            <Dumbbell size={10} aria-hidden />
                            <span className="sr-only">{a.week.withCoach}</span>
                          </span>
                        ) : null}
                      </span>
                      <span className={clsx("text-[10.5px] font-semibold uppercase tracking-[0.06em]", isToday ? "text-volt" : "text-faint")}>{weekday(day.key)}</span>
                    </li>
                  );
                })}
              </ol>
              <p className="mt-4 text-[12.5px] text-faint">{a.streak.rule(ACTIVE_DAY_MINUTES)}</p>
            </div>
          </div>
        </section>
      </Reveal>

      {/* ------------------------------------------------------------ a week of history */}
      <Reveal>
        <section aria-labelledby="activity-week" className="mt-14 border-t border-line pt-10 md:mt-20 md:pt-14">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <h2 id="activity-week" className="display text-[30px] text-ink md:text-[40px]">
              {a.week.title}
            </h2>
            <div className="no-scrollbar -mx-6 flex gap-2 overflow-x-auto px-6 md:mx-0 md:px-0" role="group" aria-label={a.week.show}>
              {ACTIVITY_METRICS.map((key) => (
                <Chip key={key} active={metric === key} onClick={() => setMetric(key)} data-testid={`activity-metric-${key}`}>
                  {a.metrics[key]}
                </Chip>
              ))}
            </div>
          </div>

          <div className="mt-9 grid gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] lg:gap-16">
            <div className="min-w-0">
              <BarChart
                key={metric}
                data={week.map((day) => ({ key: day.key, label: weekday(day.key), value: day[metric] }))}
                highlight={today.key}
                height={168}
                format={(value) => withUnit(metric, value)}
              />
              <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-line pt-6">
                <div>
                  <dt className="eyebrow text-muted">{a.week.average}</dt>
                  <dd className="mt-2 flex items-baseline gap-1.5">
                    <span className="stat text-[30px] text-ink">{number(summary.averages[metric])}</span>
                    <span className="text-[13px] text-muted">{a.units[metric]}</span>
                  </dd>
                </div>
                <div>
                  <dt className="eyebrow text-muted">{a.week.total}</dt>
                  <dd className="mt-2 flex items-baseline gap-1.5">
                    <span className="stat text-[30px] text-ink">{number(summary.totals[metric])}</span>
                    <span className="text-[13px] text-muted">{a.units[metric]}</span>
                  </dd>
                </div>
              </dl>
            </div>

            {/* the same week, day by day, newest first */}
            <ol className="min-w-0 divide-y divide-line border-y border-line">
              {[...week].reverse().map((day) => (
                <li key={day.key} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="min-w-0">
                    <p className={clsx("truncate text-[14.5px] font-semibold capitalize-first", day.key === today.key ? "text-volt" : "text-ink")}>{dayName(day.key)}</p>
                    <p className="mt-0.5 text-[12.5px] text-muted">
                      {withUnit("kcal", day.kcal)} · {withUnit("minutes", day.minutes)}
                      {day.key === summary.bestDay ? ` · ${a.week.best}` : ""}
                    </p>
                  </div>
                  <p className="shrink-0 text-right">
                    <span className="stat text-[20px] text-ink">{number(day.steps)}</span>
                    <span className="ml-1.5 text-[12px] text-muted">{a.units.steps}</span>
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </Reveal>

      {/* ------------------------------------------------------------ goals, the person's own */}
      <Reveal>
        <section aria-labelledby="activity-goals" className="mt-14 border-t border-line pt-10 md:mt-20 md:pt-14">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 id="activity-goals" className="display text-[30px] text-ink md:text-[40px]">
                {a.goals.title}
              </h2>
              <p className="mt-3 max-w-md text-[14.5px] leading-relaxed text-muted">{a.goals.text}</p>
            </div>
            {customised ? (
              <button type="button" onClick={resetGoals} className="press inline-flex h-11 items-center gap-2 self-start rounded-full px-1 text-[13.5px] font-semibold text-ink2 hover:text-ink md:self-auto" data-testid="activity-goals-reset">
                <RotateCcw size={15} aria-hidden />
                {a.goals.reset}
              </button>
            ) : null}
          </div>
          <ul className="mt-8 divide-y divide-line border-y border-line md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
            {ACTIVITY_METRICS.map((key) => {
              const limits = GOAL_LIMITS[key];
              const label = a.goals.perDay[key];
              return (
                <li key={key} className="py-6 md:px-8 md:py-8 md:first:pl-0 md:last:pr-0">
                  <p className="eyebrow text-muted">{label}</p>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      aria-label={a.goals.less(label)}
                      disabled={goals[key] <= limits.min}
                      onClick={() => setGoal(key, stepGoal(key, goals[key], -1))}
                      className="press flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-line2 text-ink hover:border-ink disabled:opacity-35"
                      data-testid={`activity-goal-${key}-less`}
                    >
                      <Minus size={18} aria-hidden />
                    </button>
                    <output className="stat text-[36px] text-ink" aria-live="polite" data-testid={`activity-goal-${key}`}>
                      {number(goals[key])}
                    </output>
                    <button
                      type="button"
                      aria-label={a.goals.more(label)}
                      disabled={goals[key] >= limits.max}
                      onClick={() => setGoal(key, stepGoal(key, goals[key], 1))}
                      className="press flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-line2 text-ink hover:border-ink disabled:opacity-35"
                      data-testid={`activity-goal-${key}-more`}
                    >
                      <Plus size={18} aria-hidden />
                    </button>
                  </div>
                  <Meter value={today[key]} max={goals[key]} label={a.ringLabel(a.metrics[key], goalPercent(today[key], goals[key]))} tone={key === "steps" ? "volt" : "white"} className="mt-5 !h-1.5" />
                  <p className="mt-2.5 text-[12.5px] text-muted">
                    {a.week.today} : {withUnit(key, today[key])} · {goalPercent(today[key], goals[key])} %
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      </Reveal>
    </>
  );
}
