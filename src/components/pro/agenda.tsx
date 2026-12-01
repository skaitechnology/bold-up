"use client";

import { clsx } from "clsx";
import { ArrowRight, CalendarOff, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type CSSProperties } from "react";
import { PeriodNav, ViewSwitch } from "@/components/calendar/controls";
import { dayLabel, dayNumber, periodLabel, weekdayNarrow, weekdayShort } from "@/components/calendar/labels";
import { Avatar } from "@/components/ui/misc";
import { CountUp } from "@/components/ui/motion";
import { toast } from "@/components/ui/toast";
import { toggleBlockAction } from "@/lib/actions/pro";
import { groupByParisDay, monthGrid, periodRange, sameMonth, shiftPeriod, weekDays, type CalendarView, type DateKey } from "@/lib/calendar";
import { estimateEarnings } from "@/lib/domain";
import { formatDuration, formatPrice, formatTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { gridHours, isOpenHour, overlapsHour, parisDateKey, parisInstant, parisMinutes, type Rule } from "./agenda-utils";
import { ImprintButton, ImprintLegend, type ImprintPolicy } from "./imprint";
import { RequestRow } from "./request-row";

export type AgendaSession = {
  id: string;
  startsAt: string;
  endsAt: string;
  durationMin: number;
  priceCents: number;
  status: "requested" | "accepted" | "completed";
  /** A request nobody answered before its start time. */
  expired: boolean;
  customerId: string;
  customerName: string;
  service: string;
  /** Where, already translated. */
  location: string;
  message: string | null;
};

type Props = {
  /** Today in Paris and "now", both from the server so the two renders agree. */
  today: DateKey;
  nowIso: string;
  sessions: AgendaSession[];
  blocks: { id: string; starts_at: string; ends_at: string }[];
  daysOff: { from: DateKey; to: DateKey }[];
  rules: Rule[];
  policy: ImprintPolicy;
  initialView: CalendarView;
  initialDate: DateKey | null;
};

const ROW = 44; // height of one hour in the week grid, in pixels (a comfortable tap target)
const HOUR_MS = 3_600_000;
// Hatching for a closed hour: grey lines, no colour.
const HATCH: CSSProperties = { backgroundImage: "repeating-linear-gradient(135deg, var(--color-line2) 0 1.5px, transparent 1.5px 7px)" };

const isLive = (session: AgendaSession) => session.status === "accepted" || (session.status === "requested" && !session.expired);
const isHeld = (session: AgendaSession) => session.status === "accepted" || session.status === "completed";

/**
 * « Mon agenda »: Jour / Semaine / Mois. The week is an hour grid where a tap closes or
 * reopens an hour; the day lists the sessions, the requests to answer and what the day earns.
 */
export function Agenda({ today, nowIso, sessions, blocks, daysOff, rules, policy, initialView, initialDate }: Props) {
  const { t, locale } = useI18n();
  const p = t.pro.planning;
  const c = t.calendar;
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [view, setView] = useState<CalendarView>(initialView);
  const [cursor, setCursor] = useState<DateKey>(initialDate ?? today);
  // what the coach just toggled, shown at once; the server's list takes over on refresh
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const now = new Date(nowIso).getTime();

  const byDay = useMemo(() => groupByParisDay(sessions, (session) => session.startsAt), [sessions]);
  const sessionsOf = (key: DateKey) => byDay.get(key) ?? [];
  const blockedStarts = useMemo(() => new Set(blocks.map((block) => new Date(block.starts_at).toISOString())), [blocks]);
  const isBlocked = (iso: string) => overrides[iso] ?? blockedStarts.has(iso);
  const isOff = (key: DateKey) => daysOff.some((off) => off.from <= key && key <= off.to);

  const range = periodRange(view, cursor);
  const week = weekDays(cursor);
  const weekSessions = week.flatMap(sessionsOf);
  const hours = useMemo(() => {
    const { first, last } = gridHours(rules, weekSessions);
    return Array.from({ length: last - first + 1 }, (_, index) => first + index);
    // the week on screen decides the range
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rules, sessions, week[0]]);
  const weekHeld = weekSessions.filter(isHeld);
  const weekPending = weekSessions.filter((session) => session.status === "requested" && !session.expired);
  const weekNet = estimateEarnings(weekHeld.map((session) => ({ duration_min: session.durationMin, price_cents: session.priceCents }))).netCents;

  // an empty week points to the next day that holds a session or a request still to come
  const nextKey = weekSessions.some(isLive) ? null : (sessions.filter((session) => isLive(session) && parisDateKey(session.startsAt) > week[6]!).map((session) => parisDateKey(session.startsAt)).sort()[0] ?? null);

  const showsToday = today >= range.from && today <= range.to;
  const hint = view === "week" && showsToday ? c.thisWeek : view === "day" && cursor === today ? c.today : null;
  const openDay = (key: DateKey) => {
    setCursor(key);
    setView("day");
  };

  const toggleBlock = (key: DateKey, hour: number) => {
    const start = parisInstant(key, hour);
    const iso = start.toISOString();
    if (start.getTime() + HOUR_MS <= now) return;
    if (sessionsOf(key).some((session) => isLive(session) && overlapsHour(session.startsAt, session.endsAt, start))) {
      toast.error(p.busy);
      return;
    }
    const next = !isBlocked(iso);
    setOverrides((current) => ({ ...current, [iso]: next }));
    startTransition(async () => {
      const result = await toggleBlockAction(iso);
      if (!result.ok) {
        setOverrides((current) => ({ ...current, [iso]: !next }));
        toast.error(result.error === "slot_unavailable" ? p.busy : t.common.errors[result.error]);
        return;
      }
      toast.success(result.data.blocked ? p.blocked : p.reopened);
      router.refresh();
    });
  };

  const blockStyle = (session: AgendaSession) =>
    session.status === "accepted"
      ? "border-l-[3px] border-volt bg-volt-soft text-ink"
      : session.status === "requested" && !session.expired
        ? "border border-dashed border-ink3 bg-black text-ink"
        : "bg-sand2 text-muted";
  const dotStyle = (session: AgendaSession) =>
    session.status === "accepted" ? "bg-volt" : session.status === "requested" && !session.expired ? "border border-volt" : "bg-faint";

  // ------------------------------------------------------------------ one day
  const dayView = (key: DateKey) => {
    const list = sessionsOf(key);
    const held = list.filter(isHeld);
    const earnings = estimateEarnings(held.map((session) => ({ duration_min: session.durationMin, price_cents: session.priceCents })));
    const blockedHours = Array.from({ length: 24 }, (_, hour) => hour).filter((hour) => isBlocked(parisInstant(key, hour).toISOString()));
    const visible = list.filter((session) => isHeld(session) || session.status === "requested");
    return (
      <div key={key} className="animate-fade mt-6 grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-14" data-day={key}>
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h2 className="display text-[22px] text-ink md:text-[26px]" data-testid="agenda-day-count">
              {p.dayCount(visible.filter((session) => !session.expired).length)}
            </h2>
            {isOff(key) ? (
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-ink2">
                <CalendarOff size={14} aria-hidden />
                {p.dayOff}
              </span>
            ) : null}
          </div>
          {visible.length === 0 ? (
            <p className="mt-4 text-[15px] leading-relaxed text-muted">{key < today ? p.dayEmptyPast : p.dayEmpty}</p>
          ) : (
            <ul className="mt-2 divide-y divide-line border-b border-line">
              {visible.map((session) =>
                session.status === "requested" && !session.expired ? (
                  <li key={session.id} data-testid="agenda-session" data-status="requested">
                    <div className="flex items-center gap-2 pt-3.5">
                      <span className="stat text-[18px] text-ink">{formatTime(session.startsAt, locale)}</span>
                      <span className="inline-flex h-6 items-center rounded-full border border-dashed border-ink3 px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink2">{p.toConfirm}</span>
                    </div>
                    <RequestRow
                      className="!pt-2.5"
                      request={{
                        id: session.id,
                        customerName: session.customerName,
                        line: `${session.service} · ${session.location} · ${formatDuration(session.durationMin)}`,
                        price: formatPrice(session.priceCents, locale),
                        message: session.message,
                      }}
                    />
                  </li>
                ) : (
                  <li key={session.id} className="flex items-center gap-3.5 py-4" data-testid="agenda-session" data-status={session.expired ? "expired" : session.status}>
                    <div className="w-[62px] shrink-0">
                      <p className={clsx("stat text-[21px]", session.expired ? "text-faint" : "text-ink")}>{formatTime(session.startsAt, locale)}</p>
                      <p className="mt-1 text-[12px] tabular text-muted">{formatDuration(session.durationMin)}</p>
                    </div>
                    <Avatar name={session.customerName} size={42} />
                    <div className="min-w-0 flex-1">
                      <p className={clsx("truncate text-[15.5px] font-semibold", session.expired ? "text-muted" : "text-ink")}>{session.customerName}</p>
                      <p className="truncate text-[13px] text-muted">
                        {session.service} · {session.location}
                        {session.expired ? ` · ${p.expired}` : session.status === "completed" ? ` · ${p.legend.done}` : ""}
                      </p>
                    </div>
                    <p className={clsx("stat shrink-0 text-[18px]", session.expired ? "text-faint line-through" : "text-ink")}>{formatPrice(session.priceCents, locale)}</p>
                    {session.expired ? null : <ImprintButton clientId={session.customerId} clientName={session.customerName} policy={policy} />}
                  </li>
                ),
              )}
            </ul>
          )}
          {held.length ? <ImprintLegend className="mt-4" /> : null}

          {blockedHours.length ? (
            <div className="mt-6 flex flex-wrap items-center gap-2" data-testid="agenda-blocked">
              <span className="text-[13.5px] font-semibold text-ink2">{p.blockedHours}</span>
              {blockedHours.map((hour) => (
                <button
                  key={hour}
                  type="button"
                  onClick={() => toggleBlock(key, hour)}
                  aria-label={p.reopenLabel(dayLabel(key, locale), p.hour(hour))}
                  title={p.reopen}
                  className="press inline-flex h-10 items-center gap-1.5 rounded-full bg-sand2 pl-3.5 pr-2.5 text-[13px] font-semibold tabular text-ink hover:bg-line2"
                >
                  {p.hour(hour)}
                  <X size={14} aria-hidden className="text-muted" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* what the day earns: an estimate, always labelled as such */}
        {held.length ? (
          <section className="self-start rounded-[24px] bg-sand p-5 md:p-6" data-testid="agenda-earnings">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-[15px] font-semibold text-ink">{p.earnings.title}</h3>
              <span className="shrink-0 rounded-full border border-line2 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-ink3">{p.estimate}</span>
            </div>
            <p className="stat mt-5 whitespace-nowrap text-[52px] text-volt" data-testid="earnings-net">
              <CountUp value={Math.round(earnings.netCents / 100)} locale={locale} />
              <span className="ml-1.5 text-[0.45em] text-ink2">€</span>
            </p>
            <p className="mt-1.5 text-[13px] text-muted">{p.earnings.net}</p>
            <dl className="mt-5 space-y-3 border-t border-line2 pt-4 text-[14px]">
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink2">{p.earnings.gross}</dt>
                <dd className="font-semibold tabular text-ink" data-testid="earnings-gross">
                  {formatPrice(Math.round(earnings.grossCents / 100) * 100, locale)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <dt className="text-ink2">{p.earnings.contributions}</dt>
                <dd className="font-semibold tabular text-ink" data-testid="earnings-contributions">
                  − {formatPrice(Math.round(earnings.contributionsCents / 100) * 100, locale)}
                </dd>
              </div>
              {earnings.hourlyNetCents != null ? (
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-ink2">{p.earnings.hourly(formatDuration(earnings.totalMinutes))}</dt>
                  <dd className="whitespace-nowrap font-semibold tabular text-ink" data-testid="earnings-hourly">
                    {formatPrice(Math.round(earnings.hourlyNetCents / 100) * 100, locale)}
                    {p.earnings.perHour}
                  </dd>
                </div>
              ) : null}
            </dl>
            <p className="mt-4 text-[12.5px] leading-relaxed text-muted">{p.earnings.note}</p>
          </section>
        ) : null}
      </div>
    );
  };

  return (
    <div data-testid="agenda" data-view={view}>
      {/* ------------------------------------------------ the week in three figures */}
      <dl className="grid grid-cols-3 divide-x divide-line border-y border-line py-5" data-testid="agenda-tiles">
        <div className="pr-3">
          <dd className="stat text-[34px] text-ink md:text-[46px]">
            <CountUp value={weekHeld.length} locale={locale} />
          </dd>
          <dt className="mt-1.5 text-[12.5px] leading-snug text-muted">{p.tiles.sessions(weekHeld.length)}</dt>
        </div>
        <div className="px-3 md:px-6">
          <dd className={clsx("stat text-[34px] md:text-[46px]", weekPending.length ? "text-volt" : "text-ink")}>
            <CountUp value={weekPending.length} locale={locale} />
          </dd>
          <dt className="mt-1.5 text-[12.5px] leading-snug text-muted">{p.tiles.pending}</dt>
        </div>
        <div className="pl-3 md:pl-6">
          <dd className="stat whitespace-nowrap text-[34px] text-ink md:text-[46px]">
            <CountUp value={Math.round(weekNet / 100)} locale={locale} />
            <span className="ml-1 text-[0.5em] text-muted">€</span>
          </dd>
          <dt className="mt-1.5 text-[12.5px] leading-snug text-muted">
            {p.tiles.net}
            <span className="block text-faint">{p.estimate}</span>
          </dt>
        </div>
      </dl>

      <div className="mt-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <ViewSwitch value={view} onChange={setView} className="w-full md:w-[300px]" />
        <div className="flex items-center gap-2 md:w-[360px]">
          <PeriodNav
            view={view}
            label={periodLabel(view, cursor, locale, c.weekRange)}
            hint={hint}
            onPrevious={() => setCursor(shiftPeriod(view, cursor, -1))}
            onNext={() => setCursor(shiftPeriod(view, cursor, 1))}
            className="flex-1"
          />
          {!showsToday ? (
            <button type="button" onClick={() => setCursor(today)} title={c.backToToday} className="press inline-flex h-10 shrink-0 items-center rounded-full border border-line2 px-3.5 text-[13px] font-semibold text-ink hover:border-ink" data-testid="calendar-today">
              {c.today}
            </button>
          ) : null}
        </div>
      </div>

      {/* ------------------------------------------------ week: the hour grid */}
      {view === "week" ? (
        <div key={week[0]} className="animate-fade mt-6">
          <div className="grid grid-cols-[30px_repeat(7,minmax(0,1fr))] gap-x-[3px] md:grid-cols-[44px_repeat(7,minmax(0,1fr))] md:gap-x-1.5" data-testid="agenda-week">
            <span />
            {week.map((key) => {
              const isToday = key === today;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => openDay(key)}
                  aria-label={p.openDay(dayLabel(key, locale))}
                  className={clsx("press flex h-[52px] min-w-0 flex-col items-center justify-center rounded-2xl", isToday ? "bg-sand2" : "hover:bg-sand")}
                  data-day={key}
                >
                  <span className={clsx("text-[10.5px] font-semibold uppercase tracking-[0.06em]", isToday ? "text-volt" : "text-faint")}>
                    <span className="md:hidden">{weekdayNarrow(key, locale)}</span>
                    <span className="max-md:hidden">{weekdayShort(key, locale)}</span>
                  </span>
                  <span className={clsx("stat mt-0.5 text-[17px]", isOff(key) ? "text-faint line-through" : "text-ink")}>{dayNumber(key)}</span>
                </button>
              );
            })}

            {/* hour labels */}
            <div className="mt-2">
              {hours.map((hour) => (
                <div key={hour} className="relative text-right" style={{ height: ROW }}>
                  <span className="absolute -top-[7px] right-0.5 whitespace-nowrap text-[10px] tabular text-faint md:right-1 md:text-[10.5px]">{p.hour(hour)}</span>
                </div>
              ))}
            </div>

            {week.map((key) => {
              const list = sessionsOf(key);
              return (
                <div key={key} className="relative mt-2" data-day={key}>
                  {hours.map((hour) => {
                    const start = parisInstant(key, hour);
                    const iso = start.toISOString();
                    const past = start.getTime() + HOUR_MS <= now;
                    const blocked = isBlocked(iso);
                    const open = isOpenHour(rules, key, hour) && !isOff(key);
                    const label = blocked ? p.reopenLabel(dayLabel(key, locale), p.hour(hour)) : open ? p.blockLabel(dayLabel(key, locale), p.hour(hour)) : p.closedLabel(dayLabel(key, locale), p.hour(hour));
                    return (
                      <div key={hour} className="border-t border-line p-[1.5px]" style={{ height: ROW }}>
                        <button
                          type="button"
                          disabled={past || (!open && !blocked)}
                          onClick={() => toggleBlock(key, hour)}
                          aria-pressed={blocked}
                          aria-label={label}
                          title={label}
                          data-testid="agenda-cell"
                          data-state={blocked ? "blocked" : open ? "open" : "closed"}
                          data-past={past ? "true" : undefined}
                          style={blocked ? HATCH : undefined}
                          className={clsx(
                            "block h-full w-full rounded-[7px] transition-colors duration-150",
                            blocked ? "bg-sand" : open && !past ? "bg-sand hover:bg-line2" : open ? "bg-paper" : "bg-transparent",
                            past && "opacity-60",
                          )}
                        />
                      </div>
                    );
                  })}
                  {list.map((session) => {
                    const first = hours[0] ?? 8;
                    const top = ((parisMinutes(session.startsAt) - first * 60) / 60) * ROW;
                    const height = Math.max(19, (session.durationMin / 60) * ROW - 3);
                    return (
                      <button
                        key={session.id}
                        type="button"
                        onClick={() => openDay(key)}
                        data-testid="agenda-session"
                        data-status={session.expired ? "expired" : session.status}
                        title={`${formatTime(session.startsAt, locale)} · ${session.customerName} · ${session.service}`}
                        style={{ top: top + 1.5, height }}
                        className={clsx("press absolute inset-x-[1.5px] overflow-hidden rounded-[7px] px-1 py-[3px] text-left md:px-2", blockStyle(session))}
                      >
                        {session.durationMin <= 30 ? (
                          <span className="block truncate text-[10px] font-medium leading-tight md:text-[11.5px]">
                            <span className="font-bold tabular">{formatTime(session.startsAt, locale)}</span> {session.customerName}
                          </span>
                        ) : (
                          <>
                            <span className="block text-[10px] font-bold leading-tight tabular md:text-[11.5px]">{formatTime(session.startsAt, locale)}</span>
                            <span className="block truncate text-[10px] font-medium leading-tight md:text-[12px]">{session.customerName}</span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {nextKey ? (
            <button
              type="button"
              onClick={() => setCursor(nextKey)}
              className="press mt-5 inline-flex min-h-11 items-center gap-2 rounded-full border border-line2 px-4 py-2 text-left text-[13.5px] font-semibold text-ink hover:border-ink"
              data-testid="agenda-next-session"
            >
              <span className="capitalize-first">{c.sessions.nextSession(dayLabel(nextKey, locale))}</span>
              <ArrowRight size={15} aria-hidden className="shrink-0" />
            </button>
          ) : null}

          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-muted" aria-label={c.sessions.legend}>
            <li className="inline-flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 rounded-[4px] border-l-[3px] border-volt bg-volt-soft" />
              {p.legend.confirmed}
            </li>
            <li className="inline-flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 rounded-[4px] border border-dashed border-ink3" />
              {p.legend.pending}
            </li>
            <li className="inline-flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 rounded-[4px] bg-sand" style={HATCH} />
              {p.legend.blocked}
            </li>
            <li className="inline-flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 rounded-[4px] border border-line" />
              {p.legend.closed}
            </li>
          </ul>
          <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-muted">{p.blockNote}</p>

          {/* phones: the same week as a readable list */}
          <section className="mt-9 lg:hidden">
            <h2 className="eyebrow text-muted">{p.weekList}</h2>
            {weekSessions.length === 0 ? (
              <p className="mt-3 text-[14.5px] text-muted">{p.weekEmpty}</p>
            ) : (
              <ul className="mt-2 divide-y divide-line border-y border-line">
                {weekSessions.map((session) => (
                  <li key={session.id}>
                    <button type="button" onClick={() => openDay(week.find((key) => sessionsOf(key).includes(session)) ?? cursor)} className="press flex w-full items-center gap-3 py-3.5 text-left" data-testid="agenda-session" data-status={session.expired ? "expired" : session.status}>
                      <span aria-hidden className={clsx("h-2.5 w-2.5 shrink-0 rounded-full", dotStyle(session))} />
                      <span className="w-[86px] shrink-0">
                        <span className="block text-[12px] capitalize-first text-muted">{weekdayShort(week.find((key) => sessionsOf(key).includes(session)) ?? cursor, locale)}</span>
                        <span className="stat block text-[17px] text-ink">{formatTime(session.startsAt, locale)}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold text-ink">{session.customerName}</span>
                        <span className="block truncate text-[13px] text-muted">
                          {session.status === "requested" && !session.expired ? `${p.toConfirm} · ` : ""}
                          {session.service}
                        </span>
                      </span>
                      <span className="stat shrink-0 text-[16px] text-ink2">{formatPrice(session.priceCents, locale)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}

      {/* ------------------------------------------------ day */}
      {view === "day" ? dayView(cursor) : null}

      {/* ------------------------------------------------ month */}
      {view === "month" ? (
        <div key={range.from} className="animate-fade mt-6">
          <div className="grid grid-cols-7 gap-1 pb-2" aria-hidden>
            {week.map((key) => (
              <span key={key} className="text-center text-[10.5px] font-semibold uppercase tracking-[0.06em] text-faint">
                <span className="sm:hidden">{weekdayNarrow(key, locale)}</span>
                <span className="max-sm:hidden">{weekdayShort(key, locale)}</span>
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1" data-testid="agenda-month">
            {monthGrid(cursor)
              .flat()
              .map((key) => {
                const list = sessionsOf(key).filter((session) => !session.expired);
                const inMonth = sameMonth(key, cursor);
                const isToday = key === today;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => openDay(key)}
                    aria-label={c.sessions.dayLabel(dayLabel(key, locale), c.sessions.count(list.length))}
                    className={clsx(
                      "press flex min-h-[60px] min-w-0 flex-col items-center gap-1.5 rounded-2xl px-1 py-2 sm:min-h-[84px]",
                      isToday ? "bg-sand2" : "bg-paper hover:bg-sand",
                      !inMonth && "opacity-35",
                    )}
                    data-day={key}
                  >
                    <span className={clsx("stat text-[15px] sm:text-[17px]", isToday ? "text-volt" : isOff(key) ? "text-faint line-through" : "text-ink")}>{dayNumber(key)}</span>
                    <span className="flex flex-wrap justify-center gap-[3px]" aria-hidden>
                      {list.slice(0, 4).map((session) => (
                        <span key={session.id} className={clsx("h-[7px] w-[7px] rounded-full", dotStyle(session))} />
                      ))}
                    </span>
                    {list.length > 4 ? <span className="text-[10px] font-semibold tabular text-muted">{c.sessions.more(list.length - 4)}</span> : null}
                  </button>
                );
              })}
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] text-muted" aria-label={c.sessions.legend}>
            <li className="inline-flex items-center gap-2">
              <span aria-hidden className="h-[7px] w-[7px] rounded-full bg-volt" />
              {p.monthLegend.confirmed}
            </li>
            <li className="inline-flex items-center gap-2">
              <span aria-hidden className="h-[7px] w-[7px] rounded-full border border-volt" />
              {p.monthLegend.pending}
            </li>
            <li className="inline-flex items-center gap-2">
              <span aria-hidden className="h-[7px] w-[7px] rounded-full bg-faint" />
              {p.monthLegend.done}
            </li>
          </ul>
        </div>
      ) : null}
    </div>
  );
}
