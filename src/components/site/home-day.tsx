"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { ArrowRight, ChevronRight } from "lucide-react";
import { useActivityGoals } from "@/components/activity/use-goals";
import { WeatherIcon } from "@/components/activity/weather";
import { DemoBadge } from "@/components/ui/badge";
import { ActivityRing, CountUp, Meter } from "@/components/ui/motion";
import { goalPercent, type ActivityDay, type DemoWeather } from "@/lib/demo/activity";
import { useI18n } from "@/lib/i18n/client";
import { intlLocale } from "@/lib/i18n/config";

type Props = {
  /** Today's figures: demonstration data from `src/lib/demo/activity.ts`. */
  day: ActivityDay;
  weather: DemoWeather;
  /** "lun. 30 nov." */
  dateLabel: string;
  className?: string;
};

/**
 * The day at a glance, on the home page: steps towards the daily goal, calories, active
 * minutes and the weather. All of it is demonstration data and says so; the whole block
 * leads to the activity page. `compact` is the one-line strip of the phone layout.
 */
export function HomeDay({ day, weather, dateLabel, compact, className }: Props & { compact?: boolean }) {
  const { t, locale } = useI18n();
  const a = t.athlete.day;
  const { goals } = useActivityGoals();
  const percent = goalPercent(day.steps, goals.steps);
  const number = (value: number) => new Intl.NumberFormat(intlLocale(locale)).format(value);
  const sky = (
    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink2" title={a.weather[weather.kind]}>
      <WeatherIcon kind={weather.kind} size={16} className="text-muted" />
      <span className="tabular">{weather.tempC}°</span>
      <span className="sr-only">{a.weather[weather.kind]}</span>
    </span>
  );

  if (compact) {
    return (
      <Link href="/activite" className={clsx("press group block", className)} data-testid="home-day">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow truncate text-muted">
            {a.today} · {dateLabel}
          </p>
          <div className="flex shrink-0 items-center gap-2.5">
            {sky}
            <DemoBadge label={t.common.demo} />
          </div>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <ActivityRing value={day.steps} max={goals.steps} size={76} stroke={8} label={a.ringLabel(percent)}>
            <span className="stat text-[19px] text-ink">
              {percent}
              <span className="text-[11px] text-muted"> %</span>
            </span>
          </ActivityRing>
          <div className="min-w-0 flex-1">
            <p className="flex items-baseline gap-2">
              <CountUp value={day.steps} locale={locale} duration={1400} className="stat text-[40px] text-ink" />
              <span className="text-[13px] font-medium text-muted">{a.steps}</span>
            </p>
            <p className="mt-1.5 flex items-center gap-3 whitespace-nowrap text-[13px] text-muted">
              <span>
                <span className="tabular font-semibold text-ink2">{number(day.kcal)}</span> {a.kcal}
              </span>
              <span aria-hidden className="h-3 w-px bg-line2" />
              <span>
                <span className="tabular font-semibold text-ink2">{day.minutes}</span> {a.minutesShort}
              </span>
            </p>
          </div>
          <ChevronRight size={20} className="shrink-0 text-faint transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
        </div>
        <span className="sr-only">{a.open}</span>
      </Link>
    );
  }

  return (
    <Link
      href="/activite"
      className={clsx("press group block rounded-[28px] border border-line bg-paper/80 p-7 backdrop-blur-md transition-colors duration-300 hover:border-line2", className)}
      data-testid="home-day"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow text-muted">
          {a.today} · {dateLabel}
        </p>
        <div className="flex items-center gap-3">
          {sky}
          <DemoBadge label={t.common.demo} />
        </div>
      </div>
      <div className="mt-7 flex items-center gap-8">
        <ActivityRing value={day.steps} max={goals.steps} size={176} stroke={14} label={a.ringLabel(percent)}>
          <CountUp value={day.steps} locale={locale} duration={1400} className="stat text-[36px] text-ink" />
          <span className="mt-1.5 text-[12px] font-medium text-muted">
            {a.steps} · {a.ofGoal(percent)}
          </span>
        </ActivityRing>
        <div className="min-w-0 flex-1 space-y-5">
          {(
            [
              { key: "kcal", value: day.kcal, goal: goals.kcal, unit: a.kcal },
              { key: "minutes", value: day.minutes, goal: goals.minutes, unit: a.minutesShort },
            ] as const
          ).map((row) => (
            <div key={row.key}>
              <p className="flex items-baseline justify-between gap-3">
                <span className="flex items-baseline gap-1.5">
                  <CountUp value={row.value} locale={locale} duration={1200} className="stat text-[28px] text-ink" />
                  <span className="text-[13px] text-muted">{row.unit}</span>
                </span>
                <span className="tabular text-[12px] text-faint">{a.goalOf(number(row.goal))}</span>
              </p>
              <Meter value={row.value} max={row.goal} label={`${row.unit} ${a.goalOf(number(row.goal))}`} tone="white" className="mt-2.5 !h-1.5" />
            </div>
          ))}
        </div>
      </div>
      <p className="mt-7 flex items-center justify-between gap-3 border-t border-line pt-5 text-[14px] font-semibold text-ink">
        {a.open}
        <ArrowRight size={18} className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
      </p>
    </Link>
  );
}
