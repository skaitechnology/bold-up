import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck, Search, Watch } from "lucide-react";
import { ActivityView } from "@/components/activity/activity-view";
import { WeatherIcon } from "@/components/activity/weather";
import { CoachPortrait } from "@/components/coach/coach-portrait";
import { DemoBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/session";
import { weekDays } from "@/lib/calendar";
import { listBookings } from "@/lib/data/bookings";
import { demoWeather, demoWeek } from "@/lib/demo/activity";
import { formatDateKey, formatDayShort, formatDuration, formatTime, parisDateKey } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { isSessionConfirmedAhead, isSessionDone } from "@/lib/loyalty";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.athlete.activity.metaTitle };
}

/**
 * Daily activity. Steps, calories, active minutes and weather are DEMONSTRATION data
 * (`src/lib/demo/activity.ts`), labelled as such on the screen. The sessions with a coach
 * are the one real thing here: they are read from the person's bookings when signed in.
 * The page works signed out too.
 */
export default async function ActivityPage() {
  const [{ t, locale }, user] = await Promise.all([getI18n(), getSessionUser()]);
  const a = t.athlete.activity;
  const now = new Date();
  const todayKey = parisDateKey(now);
  const weather = demoWeather(todayKey);

  // real data: this week's sessions with a coach (Monday to Sunday, Paris time)
  const bookings = user ? await listBookings("customer", user.id) : [];
  const thisWeek = new Set(weekDays(todayKey));
  const state = (booking: (typeof bookings)[number]) =>
    isSessionDone(booking, now) ? ("done" as const) : isSessionConfirmedAhead(booking, now) ? ("confirmed" as const) : booking.status === "requested" && new Date(booking.ends_at) > now ? ("pending" as const) : null;
  const sessions = bookings.flatMap((booking) => {
    const kind = state(booking);
    return kind && thisWeek.has(parisDateKey(booking.starts_at)) ? [{ booking, kind }] : [];
  });
  const counted = sessions.filter((session) => session.kind !== "pending");
  const coachedMinutes = counted.reduce((total, session) => total + session.booking.duration_min, 0);
  const coachedDays = [...new Set(bookings.filter((booking) => isSessionDone(booking, now) || isSessionConfirmedAhead(booking, now)).map((booking) => parisDateKey(booking.starts_at)))];

  return (
    <div className="mx-auto max-w-[1320px] px-6 pb-16 pt-8 md:px-8 md:pb-24 md:pt-14">
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="eyebrow flex flex-wrap items-center gap-x-3 gap-y-2 text-muted">
            <span className="capitalize-first">{formatDateKey(todayKey, locale)}</span>
            <DemoBadge label={t.common.demo} />
          </p>
          <h1 className="display mt-3 text-[44px] text-ink md:text-[72px]">{a.title}</h1>
        </div>
        <p className="flex items-center gap-2.5 text-[15px] font-semibold text-ink2" title={t.athlete.day.weather[weather.kind]}>
          <WeatherIcon kind={weather.kind} size={20} className="text-muted" />
          <span className="tabular">{weather.tempC}°</span>
          <span className="font-normal text-muted">{t.athlete.day.weather[weather.kind]}</span>
        </p>
      </header>
      {/* one honest line: what is demonstration, and what is planned */}
      <p className="mt-5 max-w-2xl text-[13.5px] leading-relaxed text-muted" data-testid="activity-demo-note">
        {a.demoNote}
      </p>

      <div className="mt-10 md:mt-14">
        <ActivityView week={demoWeek(todayKey)} coachedDays={coachedDays} />
      </div>

      {/* ------------------------------------------------------------ real data: sessions with a coach this week */}
      <section aria-labelledby="activity-sessions" className="mt-14 border-t border-line pt-10 md:mt-20 md:pt-14" data-testid="activity-sessions">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="eyebrow text-volt">{a.sessions.real}</p>
            <h2 id="activity-sessions" className="display mt-3 text-[30px] text-ink md:text-[40px]">
              {a.sessions.title}
            </h2>
          </div>
          {user && counted.length > 0 ? (
            <p className="text-[14px] text-muted">
              <span className="font-semibold text-ink">{a.sessions.count(counted.length)}</span> · {a.sessions.minutes(formatDuration(coachedMinutes))}
            </p>
          ) : null}
        </div>

        {!user ? (
          <div className="mt-8 border-y border-line py-9">
            <p className="max-w-md text-[17px] font-semibold tracking-tight text-ink">{a.sessions.signedOut}</p>
            <p className="mt-2 max-w-md text-[14px] leading-relaxed text-muted">{a.sessions.signedOutText}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <ButtonLink href="/connexion?next=%2Factivite" variant="secondary">
                {a.sessions.login}
              </ButtonLink>
              <ButtonLink href="/recherche" icon={Search}>
                {a.sessions.find}
              </ButtonLink>
            </div>
          </div>
        ) : sessions.length === 0 ? (
          <div className="mt-8 border-y border-line py-9">
            <p className="max-w-md text-[17px] font-semibold tracking-tight text-ink">{a.sessions.empty}</p>
            <p className="mt-2 max-w-md text-[14px] leading-relaxed text-muted">{a.sessions.emptyText}</p>
            <div className="mt-6">
              <ButtonLink href="/recherche" icon={Search}>
                {a.sessions.find}
              </ButtonLink>
            </div>
          </div>
        ) : (
          <>
            <ul className="mt-8 divide-y divide-line border-y border-line">
              {sessions.map(({ booking, kind }) => (
                <li key={booking.id}>
                  <Link href="/reservations" className="press group flex items-center gap-4 py-4">
                    <span className="h-14 w-14 shrink-0 overflow-hidden rounded-[18px] bg-sand2 grayscale">
                      <CoachPortrait photoPath={booking.coach.photoPath} name={booking.coach.name} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[16px] font-semibold tracking-tight text-ink">{booking.coach.name}</span>
                      <span className="mt-0.5 block truncate text-[13.5px] text-muted">
                        {booking.service_name} · {formatDuration(booking.duration_min)}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="tabular block text-[14px] font-semibold capitalize-first text-ink">
                        {formatDayShort(booking.starts_at, locale)} · {formatTime(booking.starts_at, locale)}
                      </span>
                      <span className={kind === "pending" ? "mt-0.5 block text-[12.5px] text-muted" : "mt-0.5 block text-[12.5px] font-semibold text-volt"}>{a.sessions.status[kind]}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-6">
              <ButtonLink href="/reservations" variant="secondary" icon={CalendarCheck} iconRight={ArrowRight}>
                {a.sessions.agenda}
              </ButtonLink>
            </div>
          </>
        )}
      </section>

      {/* ------------------------------------------------------------ what is planned, said plainly */}
      <section aria-labelledby="activity-connect" className="mt-14 flex items-start gap-5 border-t border-line pt-10 md:mt-20 md:pt-14">
        <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-sand text-ink2">
          <Watch size={24} />
        </span>
        <div className="min-w-0">
          <h2 id="activity-connect" className="flex flex-wrap items-center gap-3 text-[17px] font-semibold tracking-tight text-ink">
            {a.connect.title}
            <span className="rounded-full border border-line2 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{a.connect.soon}</span>
          </h2>
          <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-muted">{a.connect.text}</p>
        </div>
      </section>
    </div>
  );
}
