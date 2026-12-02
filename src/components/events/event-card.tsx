import Link from "next/link";
import { clsx } from "clsx";
import { ArrowUpRight, Clock, MapPin } from "lucide-react";
import { EventIcon } from "@/components/brand/kind-icon";
import { DemoBadge } from "@/components/ui/badge";
import { formatDistance, formatPrice } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import type { EventCard as EventItem } from "@/lib/search";
import { countdownLabel, dateTile, eventCountdown, eventDateLabel } from "./utils";

/**
 * The date of an event as a page torn from a calendar: month, day number, weekday.
 * It is the one white block of an event card, so a date is what the eye finds first.
 */
export function DateTile({ dateKey, locale, size = "md", className }: { dateKey: string; locale: Locale; size?: "md" | "lg"; className?: string }) {
  const { day, month, weekday } = dateTile(dateKey, locale);
  return (
    <span
      className={clsx(
        "flex shrink-0 flex-col items-center justify-center bg-ink text-paper",
        size === "lg" ? "h-[104px] w-[92px] gap-1 rounded-[22px]" : "h-[72px] w-[62px] gap-0.5 rounded-[18px]",
        className,
      )}
    >
      <span className={clsx("font-bold uppercase leading-none tracking-[0.14em] text-paper/55", size === "lg" ? "text-[12px]" : "text-[10px]")}>{month}</span>
      <span className={clsx("stat", size === "lg" ? "text-[44px]" : "text-[30px]")}>{day}</span>
      <span className={clsx("font-semibold uppercase leading-none tracking-[0.08em] text-paper/55", size === "lg" ? "text-[11px]" : "text-[9.5px]")}>{weekday}</span>
    </span>
  );
}

/** Countdown pill: "Aujourd'hui", "Demain", "J-12", "En cours". Volt within a week, grey before. Renders nothing once the event is over. */
export function CountdownPill({ event, today, t, className }: { event: Pick<EventItem, "startsOn" | "endsOn">; today: string; t: Dictionary; className?: string }) {
  const countdown = eventCountdown(event, today);
  const label = countdownLabel(countdown, t.events.countdown);
  if (!label) return null;
  const soon = countdown.state !== "upcoming" || countdown.days <= 7;
  return (
    <span
      className={clsx(
        "inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12px] font-bold tabular",
        soon ? "bg-volt text-black" : "text-ink2 ring-1 ring-inset ring-line2",
        className,
      )}
    >
      {soon ? <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-black" /> : null}
      {label}
    </span>
  );
}

/**
 * One event: its date on a white tile, then what, when, where and how much. The whole
 * card opens the event page; when the organiser has a website, a second action
 * (« S'informer et s'inscrire ») opens it in a new tab.
 */
export function EventCardView({
  event,
  t,
  locale,
  today,
  website,
  className,
}: {
  event: EventItem;
  t: Dictionary;
  locale: Locale;
  today: string;
  /** The organiser's site (events.website). Only real links: nothing is shown without one. */
  website?: string | null;
  className?: string;
}) {
  const e = t.events;
  const where = [event.placeName, event.city].filter(Boolean).join(" · ");
  const formats = event.formats.slice(0, 3);
  const moreFormats = event.formats.length - formats.length;

  return (
    <article className={clsx("hover-lift group relative flex h-full flex-col rounded-[24px] border border-line bg-paper p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <DateTile dateKey={event.startsOn} locale={locale} />
        <CountdownPill event={event} today={today} t={t} />
      </div>

      <p className="eyebrow mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
        <EventIcon kind={event.kind} size={13} className="shrink-0" />
        {e.kinds[event.kind]}
        {event.isDemo ? <DemoBadge label={t.common.demo} className="!tracking-[0.08em]" /> : null}
      </p>
      <h3 className="display mt-2.5 text-[21px] leading-[1.08] text-ink">
        <Link href={`/evenement/${event.slug}`} className="line-clamp-2 outline-none after:absolute after:inset-0 after:rounded-[24px] focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-volt" data-testid="event-card">
          {event.name}
        </Link>
      </h3>

      <p className="mt-3.5 flex items-center gap-2 text-[13.5px] text-ink2">
        <Clock size={14} aria-hidden className="shrink-0 text-faint" />
        <span className="capitalize-first truncate">
          {eventDateLabel(event, locale, e.dateRange)}
          {event.startTime ? ` · ${event.startTime}` : ""}
        </span>
      </p>
      <p className="mt-1.5 flex items-center gap-2 text-[13.5px] text-muted">
        <MapPin size={14} aria-hidden className="shrink-0 text-faint" />
        <span className="truncate">
          {where}
          {event.distanceKm != null ? ` · ${formatDistance(event.distanceKm, locale)}` : ""}
        </span>
      </p>

      {formats.length ? (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {formats.map((format) => (
            <li key={format} className="inline-flex h-6 items-center rounded-full px-2.5 text-[11.5px] font-medium text-ink2 ring-1 ring-inset ring-line2">
              {format}
            </li>
          ))}
          {moreFormats > 0 ? <li className="inline-flex h-6 items-center px-1 text-[11.5px] font-semibold text-faint">{e.moreFormats(moreFormats)}</li> : null}
        </ul>
      ) : null}

      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        {event.isFree ? (
          <span className="text-[14px] font-bold uppercase tracking-[0.08em] text-volt">{e.free}</span>
        ) : event.priceFromCents != null ? (
          <span className="text-[12.5px] text-muted">
            {t.common.from} <span className="stat ml-0.5 text-[20px] text-ink">{formatPrice(event.priceFromCents, locale)}</span>
          </span>
        ) : (
          <span />
        )}
        {website ? null : (
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line2 text-ink transition-[background-color,border-color,color,translate] duration-300 ease-out-soft group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:border-volt group-hover:bg-volt group-hover:text-black">
            <ArrowUpRight size={17} />
          </span>
        )}
      </div>

      {website ? (
        <a
          href={website}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="press relative z-10 mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line2 text-[13.5px] font-semibold text-ink transition-colors hover:border-volt hover:bg-volt hover:text-black focus-visible:!rounded-full"
          data-testid="event-register"
        >
          {e.detail.register}
          <ArrowUpRight size={15} aria-hidden />
        </a>
      ) : null}
    </article>
  );
}

/** An event in two columns: the date, the name, where and how far. Reads well at half a phone's width. */
export function EventTile({ event, t, locale }: { event: EventItem; t: Dictionary; locale: Locale }) {
  return (
    <Link href={`/evenement/${event.slug}`} data-testid="event-card" className="press group flex h-full flex-col rounded-[22px] border border-line bg-paper p-4 transition-colors hover:border-line2 md:p-6">
      <span className="flex items-start justify-between gap-2">
        <DateTile dateKey={event.startsOn} locale={locale} />
        {event.isDemo ? <DemoBadge label={t.common.demo} /> : null}
      </span>
      <span className="display mt-4 line-clamp-3 text-[17px] leading-[1.12] text-ink md:text-[22px]">{event.name}</span>
      <span className="mt-2 flex items-center gap-1.5 text-[12.5px] text-muted">
        <EventIcon kind={event.kind} size={13} className="shrink-0" />
        <span className="truncate">{t.events.kinds[event.kind]}</span>
      </span>
      <span className="mt-auto flex items-center gap-1.5 pt-3 text-[12.5px] text-muted">
        <MapPin size={13} aria-hidden className="shrink-0" />
        <span className="truncate">{[event.city, event.distanceKm != null ? formatDistance(event.distanceKm, locale) : null].filter(Boolean).join(" · ")}</span>
      </span>
    </Link>
  );
}

/**
 * One event as a line of the agenda: the date tile, what and where, then the countdown and
 * the price. Lines are separated by hairlines (put them in a `divide-y divide-line` list).
 * The whole line opens the event page; « S'informer et s'inscrire » is added when the
 * organiser has a website.
 */
export function EventRow({
  event,
  t,
  locale,
  today,
  website,
}: {
  event: EventItem;
  t: Dictionary;
  locale: Locale;
  today: string;
  /** The organiser's site (events.website). Only real links: nothing is shown without one. */
  website?: string | null;
}) {
  const e = t.events;
  const where = [event.placeName, event.city].filter(Boolean).join(" · ");
  const price = event.isFree ? (
    <span className="text-[13px] font-bold uppercase tracking-[0.08em] text-volt">{e.free}</span>
  ) : event.priceFromCents != null ? (
    <span className="whitespace-nowrap text-[12px] text-muted">
      {t.common.from} <span className="stat ml-0.5 text-[18px] text-ink md:text-[20px]">{formatPrice(event.priceFromCents, locale)}</span>
    </span>
  ) : null;
  return (
    <article className="group relative flex items-start gap-4 py-5 md:items-center md:gap-6 md:py-6">
      <DateTile dateKey={event.startsOn} locale={locale} className="transition-transform duration-300 ease-out-soft group-hover:-translate-y-0.5" />
      <div className="min-w-0 flex-1">
        <p className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
          <EventIcon kind={event.kind} size={13} className="shrink-0" />
          {e.kinds[event.kind]}
          {event.isDemo ? <DemoBadge label={t.common.demo} className="!tracking-[0.08em]" /> : null}
        </p>
        <h3 className="display mt-2 text-[18.5px] leading-[1.1] text-ink md:text-[23px]">
          <Link href={`/evenement/${event.slug}`} className="outline-none after:absolute after:inset-0 focus-visible:after:rounded-2xl focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-volt" data-testid="event-card">
            {event.name}
          </Link>
        </h3>
        <p className="capitalize-first mt-2 text-[13.5px] text-ink2">
          {eventDateLabel(event, locale, e.dateRange)}
          {event.startTime ? <span className="tabular text-muted"> · {event.startTime}</span> : null}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[13.5px] text-muted">
          <MapPin size={13} aria-hidden className="shrink-0 text-faint" />
          <span className="truncate">
            {where}
            {event.distanceKm != null ? ` · ${formatDistance(event.distanceKm, locale)}` : ""}
          </span>
        </p>
        {/* phones: the countdown and the price sit under the text instead of squeezing it */}
        <div className="mt-3 flex items-center gap-3 md:hidden">
          <CountdownPill event={event} today={today} t={t} />
          {price}
        </div>
        {website ? (
          <a
            href={website}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="press relative z-10 mt-3.5 inline-flex h-10 items-center gap-2 rounded-full border border-line2 px-4 text-[13px] font-semibold text-ink transition-colors hover:border-volt hover:bg-volt hover:text-black focus-visible:!rounded-full"
            data-testid="event-register"
          >
            {e.detail.register}
            <ArrowUpRight size={15} aria-hidden />
          </a>
        ) : null}
      </div>
      <div className="hidden shrink-0 items-center gap-5 md:flex">
        <CountdownPill event={event} today={today} t={t} />
        <span className="w-[84px] text-right">{price}</span>
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line2 text-ink transition-[background-color,border-color,color] duration-300 ease-out-soft group-hover:border-volt group-hover:bg-volt group-hover:text-black">
          <ArrowUpRight size={17} />
        </span>
      </div>
    </article>
  );
}
