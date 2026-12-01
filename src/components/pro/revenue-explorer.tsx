"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Avatar } from "@/components/ui/misc";
import { BarChart, CountUp } from "@/components/ui/motion";
import { SegmentedControl } from "@/components/ui/segmented";
import { estimateNetCents } from "@/lib/domain";
import { formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { intlLocale } from "@/lib/i18n/config";

export type ExplorerDay = {
  key: string;
  revenueCents: number;
  sessions: { id: string; time: string; customerName: string; service: string; priceCents: number }[];
};

type View = "day" | "week" | "month";

const arrow = "press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line2 text-ink hover:border-ink disabled:cursor-not-allowed disabled:border-line disabled:text-line2";

/**
 * « Mes revenus »: the last seven days as bars (tap one to open that day), the last four
 * weeks, or one day in detail with its estimated net. `days` covers four calendar weeks,
 * Monday first, the current week last; every amount is a real session carried out.
 */
export function RevenueExplorer({ days, today }: { days: ExplorerDay[]; today: string }) {
  const { t, locale } = useI18n();
  const r = t.pro.revenue;
  const [view, setView] = useState<View>("week");
  const todayIndex = Math.max(0, days.findIndex((day) => day.key === today));
  const [dayIndex, setDayIndex] = useState(todayIndex);

  const label = (key: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale(locale), { timeZone: "UTC", ...options }).format(new Date(`${key}T12:00:00Z`));
  const money = (cents: number) => formatPrice(Math.round(cents / 100) * 100, locale);

  const last7 = days.slice(Math.max(0, todayIndex - 6), todayIndex + 1);
  const weeks = [0, 1, 2, 3].map((index) => days.slice(index * 7, index * 7 + 7)).filter((week) => week.length === 7);
  const day = days[dayIndex] ?? days[todayIndex]!;
  const total = view === "week" ? last7.reduce((sum, item) => sum + item.revenueCents, 0) : view === "month" ? days.reduce((sum, item) => sum + item.revenueCents, 0) : day.revenueCents;

  return (
    <section data-testid="revenue-explorer" data-view={view}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="display text-[24px] text-ink md:text-[28px]">{r.explorerTitle}</h2>
        <SegmentedControl
          label={r.explorerLabel}
          value={view}
          onChange={setView}
          tone="white"
          size="sm"
          className="w-full sm:w-[280px]"
          options={[
            { value: "day", label: r.day, testId: "revenue-view-day" },
            { value: "week", label: r.week, testId: "revenue-view-week" },
            { value: "month", label: r.month, testId: "revenue-view-month" },
          ]}
        />
      </div>

      {view === "day" ? (
        <div className="mt-5 flex items-center gap-2">
          <button type="button" className={arrow} onClick={() => setDayIndex((index) => Math.max(0, index - 1))} disabled={dayIndex <= 0} aria-label={r.previousDay}>
            <ChevronLeft size={18} aria-hidden />
          </button>
          <p className="min-w-0 flex-1 text-center text-[15px] font-semibold capitalize-first text-ink" aria-live="polite" data-testid="revenue-day-label">
            {label(day.key, { weekday: "long", day: "numeric", month: "long" })}
            {day.key === today ? <span className="font-normal text-muted"> · {r.today}</span> : null}
          </p>
          <button type="button" className={arrow} onClick={() => setDayIndex((index) => Math.min(todayIndex, index + 1))} disabled={dayIndex >= todayIndex} aria-label={r.nextDay}>
            <ChevronRight size={18} aria-hidden />
          </button>
        </div>
      ) : null}

      <p className="stat mt-6 whitespace-nowrap text-[56px] text-ink md:text-[72px]" data-testid="revenue-total">
        <CountUp key={`${view}-${day.key}`} value={Math.round(total / 100)} locale={locale} duration={600} />
        <span className="ml-2 text-[0.42em] text-muted">€</span>
      </p>
      <p className="mt-1.5 text-[13.5px] text-muted">{view === "week" ? r.last7 : view === "month" ? r.last4 : r.daySessions(day.sessions.length)}</p>

      {view === "week" ? (
        <div key="week" className="animate-fade mt-6">
          <div className="relative">
            <BarChart
              height={132}
              highlight={today}
              format={money}
              data={last7.map((item) => ({ key: item.key, label: label(item.key, { weekday: "narrow" }), value: item.revenueCents }))}
            />
            {/* one invisible button per bar, laid out exactly like the chart's columns */}
            <div className="absolute inset-0 flex gap-2">
              {last7.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setDayIndex(days.findIndex((candidate) => candidate.key === item.key));
                    setView("day");
                  }}
                  aria-label={r.barLabel(label(item.key, { weekday: "long", day: "numeric", month: "long" }), money(item.revenueCents))}
                  title={money(item.revenueCents)}
                  className="min-w-0 flex-1 rounded-xl hover:bg-white/5"
                  data-testid="revenue-bar"
                  data-day={item.key}
                />
              ))}
            </div>
          </div>
          <p className="mt-4 text-[13px] text-muted">{r.weekNote}</p>
        </div>
      ) : null}

      {view === "month" ? (
        <div key="month" className="animate-fade mt-6">
          <BarChart
            height={132}
            highlight={`w${weeks.length - 1}`}
            format={money}
            data={weeks.map((week, index) => ({ key: `w${index}`, label: r.weekShort(index + 1), value: week.reduce((sum, item) => sum + item.revenueCents, 0) }))}
          />
          <p className="mt-4 text-[13px] text-muted">{r.monthNote}</p>
        </div>
      ) : null}

      {view === "day" ? (
        <div key={day.key} className="animate-fade mt-5">
          {day.sessions.length === 0 ? (
            <p className="border-y border-line py-5 text-[14.5px] text-muted">{r.dayNone}</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {day.sessions.map((session) => (
                <li key={session.id} className="flex items-center gap-3.5 py-3.5">
                  <span className="stat w-[58px] shrink-0 text-[18px] text-ink">{session.time}</span>
                  <Avatar name={session.customerName} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-ink">{session.customerName}</span>
                    <span className="block truncate text-[13px] text-muted">{session.service}</span>
                  </span>
                  <span className="stat shrink-0 text-[17px] text-ink">{formatPrice(session.priceCents, locale)}</span>
                </li>
              ))}
            </ul>
          )}
          <dl className="mt-4 space-y-2.5 text-[14px]">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink2">{r.dayRevenue}</dt>
              <dd className="font-semibold tabular text-ink">{money(day.revenueCents)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink2">{r.dayNet}</dt>
              <dd className="font-semibold tabular text-volt" data-testid="revenue-day-net">
                {money(estimateNetCents(day.revenueCents))}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-[12.5px] text-muted">{r.dayNote}</p>
        </div>
      ) : null}
    </section>
  );
}
