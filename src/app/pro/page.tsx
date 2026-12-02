import { CalendarCheck2 } from "lucide-react";
import { SessionRow, type SheetSession } from "@/components/pro/session-sheet";
import { ButtonLink } from "@/components/ui/button";
import { requireActiveCoach } from "@/lib/auth/session";
import { listBookings } from "@/lib/data/bookings";
import { getOwnCoach } from "@/lib/data/pro";
import { firstName, formatDayLong, formatTime, parisDateKey } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

/** « Aujourd'hui »: the sessions of the current day in Paris, and nothing else. */
export default async function ProTodayPage() {
  const user = await requireActiveCoach("/pro");
  const [{ t, locale }, coach, bookings] = await Promise.all([getI18n(), getOwnCoach(user.id), listBookings("coach", user.id)]);
  if (!coach) return null;
  const h = t.pro.home;
  const now = new Date();
  const todayKey = parisDateKey(now);
  const held = bookings.filter((booking) => booking.status === "accepted" || booking.status === "completed");
  const today = held.filter((booking) => parisDateKey(booking.starts_at) === todayKey);
  const upNext = today.find((booking) => booking.status === "accepted" && new Date(booking.ends_at) > now);
  const later = held.find((booking) => booking.status === "accepted" && parisDateKey(booking.starts_at) > todayKey);
  const me = { id: coach.id!, name: coach.display_name || user.fullName };

  return (
    <div className="mx-auto max-w-[720px]">
      <header>
        <p className="text-[15px] font-medium text-muted" data-testid="pro-greeting">
          {t.pro.dashboard.hello(firstName(coach.display_name || user.fullName))}
        </p>
        <h1 className="display mt-2 text-[44px] text-ink md:text-[64px]">{h.title}</h1>
        <p className="mt-3 text-[15px] text-muted">
          <span className="inline-block capitalize-first">{formatDayLong(now, locale)}</span>
          {today.length ? <span data-testid="today-count"> · {h.count(today.length)}</span> : null}
        </p>
      </header>

      {today.length ? (
        <ul className="stagger mt-10 divide-y divide-line border-y border-line md:mt-14">
          {today.map((booking) => {
            const session: SheetSession = {
              id: booking.id,
              startsAt: booking.starts_at,
              endsAt: booking.ends_at,
              durationMin: booking.duration_min,
              priceCents: booking.price_cents,
              status: booking.status as SheetSession["status"],
              customerId: booking.customer.id,
              customerName: booking.customer.name,
              service: booking.service_name,
              location: booking.location_kind === "to_agree" ? t.pro.session.toAgree : t.common.locations[booking.location_kind],
              message: booking.message,
            };
            const over = new Date(booking.ends_at) <= now;
            const highlight = booking === upNext;
            const badge = booking.status === "completed" ? h.done : over ? h.toClose : highlight ? (new Date(booking.starts_at) <= now ? h.now : h.next) : null;
            return (
              <li key={booking.id}>
                <SessionRow session={session} coach={me} nowIso={now.toISOString()} badge={badge} highlight={highlight} dimmed={booking.status === "completed"} testId="today-session" status={booking.status} />
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="flex flex-col items-center py-24 text-center md:py-32" data-testid="today-empty">
          <CalendarCheck2 size={48} strokeWidth={1.4} className="animate-scale-in text-faint" aria-hidden />
          <p className="display mt-7 text-[28px] text-ink">{h.emptyTitle}</p>
          <p className="mt-2 text-[15px] text-muted">{later ? h.nextSession(formatDayLong(later.starts_at, locale), formatTime(later.starts_at, locale)) : h.emptyText}</p>
          <ButtonLink href="/pro/agenda" variant="secondary" className="mt-8">
            {t.pro.shell.agenda}
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
