import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Lock, Sparkles, Star } from "lucide-react";
import { MoneyBars } from "@/components/pro/money-bars";
import { RevenueExplorer, type ExplorerDay } from "@/components/pro/revenue-explorer";
import { dailyFigures, explorerWindow, isCarriedOut, monthFigures, monthlyFigures, recentTransactions, type StatSession } from "@/components/pro/stats";
import { Avatar } from "@/components/ui/misc";
import { CountUp, Meter } from "@/components/ui/motion";
import { requireActiveCoach } from "@/lib/auth/session";
import { listBookings } from "@/lib/data/bookings";
import { getOwnCoach, listDaysOff } from "@/lib/data/pro";
import { demoPayout } from "@/lib/demo/pro";
import { coachPlan, estimateNetCents } from "@/lib/domain";
import { formatDateKey, formatPrice, formatTime, parisDateKey } from "@/lib/format";
import { intlLocale } from "@/lib/i18n/config";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.settings.menuItems.revenue };
}

/** « Mes revenus »: figures computed from the coach's real sessions. Private. */
export default async function ProRevenuePage() {
  const user = await requireActiveCoach("/pro/revenus");
  const [{ t, locale }, coach, bookings, daysOff] = await Promise.all([getI18n(), getOwnCoach(user.id), listBookings("coach", user.id), listDaysOff(user.id)]);
  if (!coach) return null;
  const r = t.pro.revenue;
  const now = new Date();
  const todayKey = parisDateKey(now);
  const plan = coachPlan(coach.plan);
  const sessions: StatSession[] = bookings.map((booking) => ({
    id: booking.id,
    startsAt: booking.starts_at,
    endsAt: booking.ends_at,
    durationMin: booking.duration_min,
    priceCents: booking.price_cents,
    status: booking.status,
    customerId: booking.customer.id,
    customerName: booking.customer.name,
    service: booking.service_name,
  }));
  const rules = coach.availability_rules.map((rule) => ({ weekday: rule.weekday, start_time: rule.start_time, end_time: rule.end_time }));
  const figures = monthFigures(
    sessions,
    todayKey,
    now,
    rules,
    daysOff.map((item) => ({ from: item.starts_on, to: item.ends_on })),
  );
  const window = explorerWindow(todayKey);
  const days: ExplorerDay[] = dailyFigures(sessions, window.from, window.to, now).map((day) => ({
    key: day.key,
    revenueCents: day.revenueCents,
    sessions: day.sessions.map((session) => ({ id: session.id, time: formatTime(session.startsAt, locale), customerName: session.customerName, service: session.service, priceCents: session.priceCents })),
  }));
  const months = monthlyFigures(sessions, todayKey, now);
  const transactions = recentTransactions(sessions, now, 8);
  const payout = demoPayout(
    sessions.filter((session) => isCarriedOut(session, now)).map((session) => ({ price_cents: session.priceCents, ends_at: session.endsAt })),
    todayKey,
    now,
  );
  const money = (cents: number) => formatPrice(Math.round(cents / 100) * 100, locale);
  const monthName = (key: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale(locale), { timeZone: "UTC", ...options }).format(new Date(`${key}T12:00:00Z`));
  const hasHistory = months.some((month) => month.revenueCents > 0);
  const current = months[months.length - 1];

  return (
    <div className="space-y-14">
      <h1 className="display text-[36px] text-ink md:text-[54px]">{t.pro.settings.menuItems.revenue}</h1>
      {/* ------------------------------------------------ the month in four figures */}
      <section data-testid="revenue-month">
        <h2 className="display text-[26px] text-ink md:text-[32px]">{r.monthTitle}</h2>
        <dl className="stagger mt-6 grid grid-cols-2 gap-x-6 gap-y-9 border-y border-line py-7 lg:grid-cols-4 lg:gap-x-0 lg:divide-x lg:divide-line">
          <div className="lg:pr-6">
            <dt className="eyebrow text-muted">{r.sessions}</dt>
            <dd className="stat mt-3 text-[52px] text-ink md:text-[64px]" data-testid="kpi-sessions">
              <CountUp value={figures.month.sessions} locale={locale} />
            </dd>
            <dd className="mt-2 text-[13px] text-muted">{r.sessionsDelta(figures.sessionsDelta)}</dd>
            {figures.upcoming > 0 ? <dd className="text-[13px] text-faint">{r.sessionsUpcoming(figures.upcoming)}</dd> : null}
          </div>
          <div className="lg:px-6">
            <dt className="eyebrow text-muted">{r.revenue}</dt>
            <dd className="stat mt-3 whitespace-nowrap text-[52px] text-volt md:text-[64px]" data-testid="kpi-revenue">
              <CountUp value={Math.round(figures.month.revenueCents / 100)} locale={locale} />
              <span className="ml-1.5 text-[0.42em] text-ink2">€</span>
            </dd>
            <dd className="mt-2 text-[13px] text-muted">
              {figures.revenueChange != null ? `${r.revenueChange(figures.revenueChange)} · ` : ""}
              {r.revenueNet(money(estimateNetCents(figures.month.revenueCents)))}
            </dd>
          </div>
          <div className="lg:px-6">
            <dt className="eyebrow text-muted">{r.fill}</dt>
            <dd className="stat mt-3 whitespace-nowrap text-[52px] text-ink md:text-[64px]" data-testid="kpi-fill">
              {figures.fillRate == null ? (
                "—"
              ) : (
                <>
                  <CountUp value={figures.fillRate} locale={locale} />
                  <span className="ml-1 text-[0.42em] text-ink2">%</span>
                </>
              )}
            </dd>
            {figures.fillRate == null ? (
              <dd className="mt-2 text-[13px] text-muted">
                <Link href="/pro/agenda?vue=disponibilites" className="underline underline-offset-4">
                  {r.fillNone}
                </Link>
              </dd>
            ) : (
              <>
                <dd className="mt-3 max-w-[150px]">
                  <Meter value={figures.fillRate} label={r.fill} className="!h-1.5" />
                </dd>
                <dd className="mt-2 text-[13px] text-muted">{r.fillNote}</dd>
              </>
            )}
          </div>
          <div className="lg:pl-6">
            <dt className="eyebrow text-muted">{r.reviews}</dt>
            <dd className="mt-3 flex h-[52px] items-center md:h-[64px]" data-testid="kpi-reviews">
              <span className="inline-flex h-9 items-center rounded-full border border-dashed border-line2 px-3.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink2">{r.soon}</span>
            </dd>
            <dd className="mt-2 text-[13px] text-muted">{r.reviewsNote}</dd>
          </div>
        </dl>
        <p className="mt-4 flex items-start gap-2.5 text-[12.5px] leading-relaxed text-muted">
          <Lock size={14} className="mt-0.5 shrink-0" aria-hidden />
          <span>
            {r.privacy} {r.source}
          </span>
        </p>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* ------------------------------------------------ next payout: a demonstration */}
        <section className="rounded-[28px] bg-ink p-6 text-paper md:p-7" data-testid="payout-demo">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-paper/60">{r.payoutTitle}</h2>
            <span className="inline-flex h-5 items-center rounded-md border border-dashed border-paper/40 px-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-paper/70">{t.common.demo}</span>
          </div>
          <p className="stat mt-4 whitespace-nowrap text-[60px] md:text-[72px]">
            <CountUp value={Math.round(payout.amountCents / 100)} locale={locale} />
            <span className="ml-1.5 text-[0.42em] text-paper/55">€</span>
          </p>
          <p className="mt-2 text-[14px] leading-relaxed text-paper/70">{payout.sessions > 0 ? r.payoutLine(payout.sessions, formatDateKey(payout.dateKey, locale)) : r.payoutNone}</p>
          <p className="mt-3 text-[14px] font-semibold">{r.noCommission}</p>
          <p className="mt-4 border-t border-paper/15 pt-3 text-[12.5px] leading-relaxed text-paper/60">{r.payoutDemo}</p>
        </section>

        {/* ------------------------------------------------ reviews: not yet, and nothing invented */}
        <section className="rounded-[28px] border border-line p-6 md:p-7" data-testid="reviews-soon">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sand2 text-ink2">
            <Sparkles size={20} aria-hidden />
          </span>
          <h2 className="display mt-5 text-[24px] text-ink">{r.reviewsTitle}</h2>
          <p className="mt-3 text-[14.5px] leading-relaxed text-muted">{r.reviewsText}</p>
        </section>
      </div>

      {/* ------------------------------------------------ explorer */}
      <RevenueExplorer days={days} today={todayKey} />

      {/* ------------------------------------------------ six months */}
      <section data-testid="revenue-six-months">
        <h2 className="display text-[24px] text-ink md:text-[28px]">{r.sixMonths}</h2>
        {hasHistory && current ? (
          <>
            <p className="stat mt-6 whitespace-nowrap text-[44px] text-ink md:text-[56px]">
              <CountUp value={Math.round(current.revenueCents / 100)} locale={locale} />
              <span className="ml-1.5 text-[0.42em] text-muted">€</span>
            </p>
            <p className="mt-1.5 text-[13.5px] capitalize-first text-muted">{monthName(current.from, { month: "long", year: "numeric" })}</p>
            <MoneyBars
              className="mt-6"
              height={150}
              highlight={current.key}
              data={months.map((month) => ({ key: month.key, label: monthName(month.from, { month: "short" }).replace(".", ""), value: month.revenueCents }))}
            />
          </>
        ) : (
          <p className="mt-4 text-[14.5px] text-muted">{r.sixMonthsEmpty}</p>
        )}
      </section>

      {/* ------------------------------------------------ the plan */}
      <Link href="/pro/abonnement" className="press flex items-center gap-4 rounded-[24px] bg-sand p-5 hover:bg-sand2" data-testid="plan-box">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-volt-soft text-volt">
          <Star size={20} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold text-ink">{r.planTitle(plan.name)}</span>
          <span className="block truncate text-[13.5px] text-muted">{`${formatPrice(plan.priceCents, locale)}${t.pro.settings.plan.perMonth} · ${plan.description[locale]}`}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-ink">
          {r.manage}
          <ArrowRight size={15} aria-hidden />
        </span>
      </Link>

      {/* ------------------------------------------------ transactions, from the sessions carried out */}
      <section data-testid="transactions">
        <h2 className="display text-[24px] text-ink md:text-[28px]">{r.transactions}</h2>
        {transactions.length === 0 ? (
          <p className="mt-4 text-[14.5px] text-muted">{r.transactionsNone}</p>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {transactions.map((session) => {
              const done = session.status === "completed";
              return (
                <li key={session.id} className="flex items-center gap-3.5 py-3.5" data-testid="transaction">
                  <Avatar name={session.customerName} size={42} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-ink">{session.customerName}</span>
                    <span className="block truncate text-[13px] text-muted">
                      {session.service} · {formatDateKey(parisDateKey(session.startsAt), locale, "short")}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="stat block text-[18px] text-ink">+{formatPrice(session.priceCents, locale)}</span>
                    <span className={done ? "mt-1 block text-[11.5px] font-semibold text-volt" : "mt-1 block text-[11.5px] font-semibold text-muted"}>{done ? r.done : r.toClose}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-4 max-w-2xl text-[12.5px] leading-relaxed text-muted">{r.transactionsNote}</p>
      </section>
    </div>
  );
}
