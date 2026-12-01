import type { Metadata } from "next";
import Link from "next/link";
import { clsx } from "clsx";
import { CalendarCheck, History, Search } from "lucide-react";
import { BookingCard } from "@/components/booking/booking-card";
import { BOOKING_TONES } from "@/components/booking/tones";
import { BookingsCalendar, type CalendarSession } from "@/components/calendar/bookings-calendar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { CountUp } from "@/components/ui/motion";
import { requireUser } from "@/lib/auth/session";
import { bookingAnchor, parseCalendarView, parseDateKey } from "@/lib/calendar";
import { listBookings, partitionBookings } from "@/lib/data/bookings";
import { formatDayShort, formatTime, parisDateKey } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { daysUntil } from "@/lib/search";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.site.agenda.metaTitle, robots: { index: false } };
}

/** « Mon agenda »: the athlete's sessions on a calendar (Jour / Semaine / Mois, and a door to « Activité »), then one card per session. */
export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ vue?: string; cal?: string; date?: string }> }) {
  const user = await requireUser("/reservations");
  const [params, { t, locale }, bookings] = await Promise.all([searchParams, getI18n(), listBookings("customer", user.id)]);
  const a = t.site.agenda;
  const now = new Date();
  const today = parisDateKey(now);
  const { upcoming, past } = partitionBookings(bookings, now);
  const view = params.vue === "passees" ? "past" : "upcoming";
  const list = view === "upcoming" ? upcoming : past;

  // Figures read from the athlete's own bookings, nothing else.
  const next = upcoming[0] ?? null;
  const pendingCount = upcoming.filter((booking) => booking.status === "requested").length;
  const doneCount = bookings.filter((booking) => booking.status === "completed").length;
  const figures = [
    { value: upcoming.length, label: a.countUpcoming(upcoming.length) },
    { value: pendingCount, label: a.countPending(pendingCount) },
    { value: doneCount, label: a.countDone(doneCount) },
  ];

  // The calendar shows what took or will take place; each session points to its card below,
  // on whichever tab that card is.
  const sessions: CalendarSession[] = bookings
    .filter((booking) => booking.status === "requested" || booking.status === "accepted" || booking.status === "completed")
    .map((booking) => {
      const tabOfCard = upcoming.includes(booking) ? "upcoming" : "past";
      const anchor = `#${bookingAnchor(booking.id)}`;
      return {
        id: booking.id,
        startsAt: booking.starts_at,
        endsAt: booking.ends_at,
        durationMin: booking.duration_min,
        status: booking.status,
        expired: booking.status === "requested" && new Date(booking.starts_at) <= now,
        title: `${a.with} ${booking.coach.name}`,
        subtitle: booking.service_name,
        location: t.common.locations[booking.location_kind],
        href: tabOfCard === view ? anchor : `/reservations${tabOfCard === "past" ? "?vue=passees" : ""}${anchor}`,
        hrefLabel: t.calendar.sessions.seeBooking,
      };
    });

  const tab = (active: boolean) => clsx("press inline-flex h-10 items-center gap-2 rounded-full px-5 text-[14px] font-semibold transition-colors", active ? "bg-ink text-black" : "text-muted hover:text-ink");

  return (
    <div className="mx-auto max-w-[1040px] px-6 py-10 md:px-8 md:py-14">
      <header className="stagger">
        <h1 className="display text-[length:min(52px,13vw)] uppercase leading-[0.92] text-ink md:text-[64px]">{a.title}</h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">{a.text}</p>
      </header>

      {/* ------------------------------------------------ the next session, said big, and three counts */}
      <section className="animate-fade-up mt-9 grid gap-8 border-y border-line py-7 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:gap-12" data-testid="agenda-summary">
        <div className="min-w-0">
          <p className="eyebrow flex flex-wrap items-center gap-x-3 gap-y-1 text-volt">
            {a.nextSession}
            {next ? <span className="text-muted">{a.inDays(Math.max(0, daysUntil(parisDateKey(next.starts_at), today)))}</span> : null}
          </p>
          {next ? (
            <>
              <p className="display mt-3 text-[length:min(34px,8.6vw)] uppercase leading-none text-ink md:text-[42px]" data-testid="agenda-next">
                {formatDayShort(next.starts_at, locale).replace(/\./g, "")} <span className="text-muted">·</span> <span className="tabular">{formatTime(next.starts_at, locale)}</span>
              </p>
              <p className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[15px] text-ink2">
                <span className="min-w-0">
                  {next.service_name} {a.with} <span className="font-semibold text-ink">{next.coach.name}</span>
                </span>
                <Badge tone={BOOKING_TONES[next.status]} size="sm">
                  {t.common.bookingStatus[next.status]}
                </Badge>
              </p>
            </>
          ) : (
            <>
              <p className="display mt-3 text-[26px] leading-tight text-ink md:text-[32px]">{a.noNext}</p>
              <p className="mt-2 text-[14.5px] text-muted">{a.emptyUpcomingText}</p>
            </>
          )}
        </div>
        <dl className="flex gap-7 md:gap-9">
          {figures.map((figure, index) => (
            <div key={index} className="min-w-0">
              <dd className={clsx("stat text-[38px] md:text-[46px]", figure.value > 0 ? "text-ink" : "text-faint")}>
                <CountUp value={figure.value} locale={locale} />
              </dd>
              <dt className="mt-2 max-w-[12ch] text-[10.5px] font-semibold uppercase leading-[1.3] tracking-[0.12em] text-muted">{figure.label}</dt>
            </div>
          ))}
        </dl>
      </section>

      <BookingsCalendar
        className="mt-8"
        sessions={sessions}
        today={today}
        initialView={parseCalendarView(params.cal)}
        initialDate={parseDateKey(params.date)}
        extraTab={{ href: "/activite", label: t.calendar.activity, title: t.calendar.activityHint, testId: "agenda-activity" }}
      />

      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full bg-sand p-1" role="tablist">
          <Link href="/reservations" role="tab" aria-selected={view === "upcoming"} className={tab(view === "upcoming")} scroll={false}>
            {a.upcoming} <span className="tabular text-[12.5px] opacity-60">{upcoming.length}</span>
          </Link>
          <Link href="/reservations?vue=passees" role="tab" aria-selected={view === "past"} className={tab(view === "past")} scroll={false}>
            {a.past} <span className="tabular text-[12.5px] opacity-60">{past.length}</span>
          </Link>
        </div>
        <ButtonLink href="/coachs" variant="secondary" size="sm" icon={Search}>
          {a.findCoach}
        </ButtonLink>
      </div>

      <div className="stagger mt-5 space-y-3">
        {list.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-14 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sand text-ink2">{view === "upcoming" ? <CalendarCheck size={26} aria-hidden /> : <History size={26} aria-hidden />}</span>
            <h2 className="display mt-5 text-[24px] text-ink">{view === "upcoming" ? a.emptyUpcoming : a.emptyPast}</h2>
            {view === "upcoming" ? (
              <>
                <p className="mt-2 max-w-sm text-[14.5px] leading-relaxed text-muted">{a.emptyUpcomingText}</p>
                <ButtonLink href="/coachs" variant="accent" icon={Search} className="mt-6">
                  {a.findCoach}
                </ButtonLink>
              </>
            ) : null}
          </div>
        ) : (
          list.map((booking) => <BookingCard key={booking.id} booking={booking} as="customer" />)
        )}
      </div>
    </div>
  );
}
