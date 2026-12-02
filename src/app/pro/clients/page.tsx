import type { Metadata } from "next";
import { ChevronDown, MessageCircle, UsersRound } from "lucide-react";
import { clientSummaries, type StatSession } from "@/components/pro/stats";
import { Avatar } from "@/components/ui/misc";
import { messageClientAction } from "@/lib/actions/bookings";
import { requireActiveCoach } from "@/lib/auth/session";
import { listBookings } from "@/lib/data/bookings";
import { formatDayShort, formatTime } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.clients.title };
}

const SESSIONS_SHOWN = 8;

/** The coach's clients: everyone with a session held or confirmed, their sessions, and a message. */
export default async function ProClientsPage() {
  const user = await requireActiveCoach("/pro/clients");
  const [{ t, locale }, bookings] = await Promise.all([getI18n(), listBookings("coach", user.id)]);
  const c = t.pro.clients;
  const now = new Date();
  const held = bookings.filter((booking) => booking.status === "accepted" || booking.status === "completed");
  const sessions: StatSession[] = held.map((booking) => ({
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
  const cities = new Map(held.map((booking) => [booking.customer.id, booking.customer.city]));
  const clients = clientSummaries(sessions, now);
  const when = (iso: string) => `${formatDayShort(iso, locale)} · ${formatTime(iso, locale)}`;

  return (
    <div className="mx-auto max-w-[760px]">
      <h1 className="display text-[36px] text-ink md:text-[54px]">{c.title}</h1>
      <p className="mt-2.5 text-[15px] leading-relaxed text-muted">{c.text}</p>

      {clients.length === 0 ? (
        <div className="mt-20 flex flex-col items-center text-center" data-testid="clients-empty">
          <UsersRound size={40} strokeWidth={1.5} className="text-faint" aria-hidden />
          <p className="mt-5 text-[18px] font-semibold text-ink">{c.empty}</p>
          <p className="mt-1.5 max-w-sm text-[14px] leading-relaxed text-muted">{c.emptyText}</p>
        </div>
      ) : (
        <ul className="stagger mt-8 divide-y divide-line border-y border-line">
          {clients.map((client) => {
            const own = sessions.filter((session) => session.customerId === client.id).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
            const next = [...own].reverse().find((session) => new Date(session.startsAt) > now);
            const last = own.find((session) => new Date(session.startsAt) <= now);
            return (
              <li key={client.id} className="py-5" data-testid="client-row">
                <div className="flex items-center gap-3.5">
                  <Avatar name={client.name} size={48} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-semibold text-ink">{client.name}</p>
                    <p className="text-[13px] leading-snug text-muted">
                      {[cities.get(client.id), c.done(client.sessions), client.upcoming ? c.upcoming(client.upcoming) : null].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <form action={messageClientAction}>
                    <input type="hidden" name="customerId" value={client.id} />
                    <button
                      type="submit"
                      aria-label={c.messageTo(client.name)}
                      className="press inline-flex h-11 items-center gap-2 rounded-full border border-line2 px-3.5 text-[13.5px] font-semibold text-ink hover:border-ink"
                      data-testid="client-message"
                    >
                      <MessageCircle size={17} aria-hidden />
                      <span className="max-sm:hidden">{c.message}</span>
                    </button>
                  </form>
                </div>
                <details className="group mt-2 pl-[62px]">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[13.5px] text-muted hover:text-ink [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1 truncate tabular">{next ? <span className="text-ink2">{c.next(when(next.startsAt))}</span> : last ? c.last(when(last.startsAt)) : null}</span>
                    <span className="shrink-0 font-semibold max-sm:sr-only">{c.sessions}</span>
                    <ChevronDown size={16} aria-hidden className="shrink-0 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <ul className="animate-fade-up space-y-2 pb-1 pt-2">
                    {own.slice(0, SESSIONS_SHOWN).map((session) => (
                      <li key={session.id} className="flex items-baseline justify-between gap-3 text-[13.5px]">
                        <span className="min-w-0 truncate text-ink2">{session.service}</span>
                        <span className="shrink-0 tabular text-muted">{when(session.startsAt)}</span>
                      </li>
                    ))}
                    {own.length > SESSIONS_SHOWN ? <li className="text-[12.5px] tabular text-faint">{t.calendar.sessions.more(own.length - SESSIONS_SHOWN)}</li> : null}
                  </ul>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
