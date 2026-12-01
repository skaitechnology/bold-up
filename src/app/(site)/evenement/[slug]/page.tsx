import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, CalendarDays, CalendarPlus, Info, MapPin, Navigation } from "lucide-react";
import type { ReactNode } from "react";
import { EventIcon } from "@/components/brand/kind-icon";
import { SportIcon } from "@/components/brand/sport-icon";
import { CoachCard } from "@/components/coach/coach-card";
import { ShareButton } from "@/components/coach/share-button";
import { CountdownPill, DateTile, EventCardView } from "@/components/events/event-card";
import { listEventWebsites } from "@/components/events/links";
import { eventCountdown, eventDateLabel, fullDate, isMultiDay } from "@/components/events/utils";
import { PinMap } from "@/components/map/area-map";
import { SiteFooter } from "@/components/site/site-footer";
import { DemoBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { getSessionUser } from "@/lib/auth/session";
import { getFavoriteCoachIds, listPublicCoaches, listSports } from "@/lib/data/coaches";
import { getEventBySlug, listPublicEvents } from "@/lib/data/events";
import type { EventKind, EventLevel } from "@/lib/domain";
import { formatPrice, parisDateKey } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { searchCoaches, searchEvents } from "@/lib/search";
import { buildSearchUrl } from "@/lib/search-params";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const [event, { t }] = await Promise.all([getEventBySlug(slug), getI18n()]);
  if (!event) return { title: t.common.notFound.title, robots: { index: false } };
  return {
    title: `${event.name} — ${t.events.kinds[event.kind as EventKind]}${event.city ? ` · ${event.city}` : ""}`,
    description: event.summary || t.events.metaDescription,
    alternates: { canonical: `/evenement/${event.slug}` },
    // fictional or unpublished content has no business in a search engine
    robots: event.is_demo || !event.is_published ? { index: false } : undefined,
  };
}

/** One line of the practical information: the label on the left, the fact on the right, a hairline under it. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-line py-4">
      <dt className="eyebrow shrink-0 text-faint">{label}</dt>
      <dd className="min-w-0 text-right text-[15px] font-medium leading-snug text-ink">{children}</dd>
    </div>
  );
}

export default async function EventPage({ params }: PageProps) {
  const { slug } = await params;
  const [event, { t, locale }, user, allCoaches, allEvents, sports, websites] = await Promise.all([
    getEventBySlug(slug),
    getI18n(),
    getSessionUser(),
    listPublicCoaches(),
    listPublicEvents(),
    listSports(),
    listEventWebsites(),
  ]);
  if (!event) notFound();

  const e = t.events;
  const d = e.detail;
  const kind = event.kind as EventKind;
  const today = parisDateKey(new Date());
  const dated = { startsOn: event.starts_on, endsOn: event.ends_on };
  const over = eventCountdown(dated, today).state === "past";
  const startTime = event.start_time ? event.start_time.slice(0, 5) : null;
  const center = { lat: event.lat, lng: event.lng };
  const address = [event.address, [event.postal_code, event.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const price = event.is_free ? e.free : event.price_from_cents != null ? e.priceFrom(formatPrice(event.price_from_cents, locale)) : e.priceUnknown;
  // only a real link leaves the site: registration happens on the organiser's own pages
  const website = event.website && /^https?:\/\//i.test(event.website) ? event.website : null;

  const sport = event.sport_slug ? (sports.find((item) => item.slug === event.sport_slug) ?? null) : null;
  // coaches of the event's discipline first, then the nearest ones to fill the row
  const sportCoaches = sport ? searchCoaches(allCoaches, { sport: sport.slug, center }).slice(0, 4) : [];
  const nearest = searchCoaches(allCoaches, { center, radiusKm: 20 }).filter((coach) => !sportCoaches.some((item) => item.id === coach.id));
  const coaches = [...sportCoaches, ...nearest].slice(0, 4);
  // the wording only names the discipline when every coach shown practises it
  const coachesMatchSport = sport !== null && sportCoaches.length > 0 && sportCoaches.length === coaches.length;
  const sportHasCoaches = sport !== null && sportCoaches.length > 0;
  const favorites = user && coaches.length ? await getFavoriteCoachIds(user.id) : [];
  const others = searchEvents(allEvents, { today, center })
    .filter((item) => item.id !== event.id)
    .slice(0, 3);

  const registerLink = website ? (
    <a
      href={website}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="press inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-volt text-[15.5px] font-semibold text-black hover:brightness-110 focus-visible:!rounded-full"
      data-testid="event-register"
    >
      {d.register}
      <ArrowUpRight size={18} aria-hidden />
    </a>
  ) : null;
  const calendarClass = website
    ? "press inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-line2 text-[14.5px] font-semibold text-ink transition-colors hover:border-faint hover:bg-sand focus-visible:!rounded-full"
    : "press inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-volt text-[15.5px] font-semibold text-black hover:brightness-110 focus-visible:!rounded-full";

  return (
    <>
      {/* ------------------------------------------------------------ hero */}
      <header className="bg-night relative isolate overflow-hidden border-b border-line">
        <EventIcon kind={kind} size={460} className="absolute -right-20 -top-16 -z-10 hidden -rotate-12 text-white/[0.045] md:block" />
        <div className="mx-auto max-w-[1320px] px-6 pb-9 pt-6 md:px-8 md:pb-14 md:pt-9">
          <Link href="/evenements" className="press inline-flex min-h-9 items-center gap-2 text-[14px] font-medium text-muted transition-colors hover:text-ink">
            <ArrowLeft size={16} aria-hidden />
            {d.back}
          </Link>

          {!event.is_published ? (
            <Notice tone="warn" icon={Info} className="mt-4">
              {d.unpublished}
            </Notice>
          ) : null}

          <div className="mt-8 flex flex-col gap-7 md:mt-14 md:flex-row md:items-end md:gap-10">
            <DateTile dateKey={event.starts_on} locale={locale} size="lg" className="animate-scale-in" />
            <div className="min-w-0 flex-1">
              <div className="animate-fade-up flex flex-wrap items-center gap-2.5">
                <span className="eyebrow inline-flex items-center gap-2 text-ink2">
                  <EventIcon kind={kind} size={14} className="text-volt" />
                  {e.kinds[kind]}
                </span>
                <CountdownPill event={dated} today={today} t={t} />
                {event.is_demo ? <DemoBadge label={t.common.demo} className="!h-7 !px-2.5" /> : null}
              </div>
              <h1 className="display animate-fade-up mt-5 max-w-[20ch] text-[38px] text-ink sm:text-[48px] md:text-[68px]" style={{ animationDelay: "60ms" }} data-testid="event-name">
                {event.name}
              </h1>
              <p className="animate-fade-up capitalize-first mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] text-ink2 md:text-[16.5px]" style={{ animationDelay: "120ms" }}>
                <span className="inline-flex items-center gap-2">
                  <CalendarDays size={17} aria-hidden className="text-muted" />
                  {eventDateLabel(dated, locale, e.dateRange)}
                  {startTime ? <span className="tabular text-muted">· {startTime}</span> : null}
                </span>
                {event.city ? (
                  <span className="inline-flex items-center gap-2">
                    <MapPin size={17} aria-hidden className="text-muted" />
                    {[event.place_name, event.city].filter(Boolean).join(" · ")}
                  </span>
                ) : null}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-6 py-9 md:px-8 md:py-14">
        {/* On phones: what to do first, then the facts, then where. On desktop the actions and the map sit in the right column. */}
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-8">
          {/* ------------------------------------------------------------ actions */}
          <div className="space-y-3 lg:col-start-2 lg:row-start-1">
              {!over ? registerLink : null}
              {!over ? (
                <a href={`/api/events/${event.slug}/ics`} download={`${event.slug}.ics`} className={calendarClass} data-testid="event-ics">
                  <CalendarPlus size={18} aria-hidden />
                  {d.addToCalendar}
                </a>
              ) : null}
              {!over ? <p className="px-2 text-center text-[12.5px] leading-snug text-faint">{website ? d.registerNote : d.calendarNote}</p> : null}
              <div className="flex justify-center pt-1">
                <ShareButton url={`/evenement/${event.slug}`} title={d.shareTitle(event.name)} variant="full" />
              </div>
            </div>

          {/* ------------------------------------------------------------ main column */}
          <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
            {event.is_demo ? (
              <div className="mb-8" data-testid="event-demo-notice">
                <Notice tone="neutral" icon={Info} title={d.demoTitle}>
                  {d.demoText}
                </Notice>
              </div>
            ) : null}
            {over ? (
              <Notice tone="warn" icon={Info} className="mb-8">
                {d.past}
              </Notice>
            ) : null}

            {event.summary ? <p className="max-w-2xl font-display text-[22px] font-bold leading-[1.25] tracking-[-0.015em] text-ink md:text-[27px]">{event.summary}</p> : null}

            <section className="mt-10">
              <h2 className="eyebrow text-volt">{d.infoTitle}</h2>
              <dl className="mt-3 border-t border-line">
                <Fact label={d.facts.date}>
                  <span className="capitalize-first block">
                    {isMultiDay(dated) ? e.dateRange(fullDate(event.starts_on, locale), fullDate(event.ends_on as string, locale)) : fullDate(event.starts_on, locale)}
                  </span>
                </Fact>
                {startTime ? (
                  <Fact label={d.facts.time}>
                    <span className="tabular">{startTime}</span> <span className="text-[13px] font-normal text-muted">· {d.parisTime}</span>
                  </Fact>
                ) : null}
                <Fact label={d.facts.place}>
                  {event.place_name || event.city}
                  {event.place_name && event.city ? <span className="block text-[13.5px] font-normal text-muted">{address || event.city}</span> : null}
                </Fact>
                <Fact label={d.facts.price}>
                  <span className={event.is_free ? "capitalize-first block text-volt" : "capitalize-first block"}>{price}</span>
                </Fact>
                <Fact label={d.facts.level}>{e.levels[event.level as EventLevel]}</Fact>
                {event.organizer ? <Fact label={d.facts.organizer}>{event.organizer}</Fact> : null}
              </dl>
            </section>

            {event.formats.length ? (
              <section className="mt-10">
                <h2 className="eyebrow text-volt">{d.facts.formats}</h2>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {event.formats.map((format) => (
                    <li key={format} className="inline-flex h-10 items-center rounded-full px-4 text-[14px] font-semibold text-ink ring-1 ring-inset ring-line2">
                      {format}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {event.description ? (
              <section className="mt-10">
                <h2 className="eyebrow text-volt">{d.about}</h2>
                <p className="mt-4 max-w-2xl whitespace-pre-line text-[16px] leading-[1.75] text-ink2">{event.description}</p>
              </section>
            ) : null}
          </div>

          {/* ------------------------------------------------------------ where */}
          <aside className="overflow-hidden rounded-[24px] border border-line lg:col-start-2 lg:row-start-2 lg:self-start">
              <div className="h-[260px] bg-sand">
                <PinMap center={center} title={event.name} kind="event" tone={kind} fallback={t.site.search.mapUnavailable} className="h-full w-full" />
              </div>
              <div className="space-y-4 p-5">
                <h2 className="eyebrow text-faint">{d.whereTitle}</h2>
                <p className="flex items-start gap-3 text-[14.5px] leading-relaxed text-ink2">
                  <MapPin size={17} aria-hidden className="mt-1 shrink-0 text-muted" />
                  <span>
                    {event.place_name ? <span className="block font-semibold text-ink">{event.place_name}</span> : null}
                    {address || event.city}
                  </span>
                </p>
                <a
                  href={`https://www.openstreetmap.org/directions?to=${event.lat}%2C${event.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="press inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line2 text-[14.5px] font-semibold text-ink transition-colors hover:border-faint hover:bg-sand focus-visible:!rounded-full"
                  data-testid="event-directions"
                >
                  <Navigation size={16} aria-hidden />
                  {d.directions}
                </a>
              </div>
            </aside>
        </div>

        {/* ------------------------------------------------------------ prepare with a coach */}
        {coaches.length ? (
          <section className="mt-16 border-t border-line pt-12 md:mt-20 md:pt-16">
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div>
                {coachesMatchSport && sport ? (
                  <p className="eyebrow inline-flex items-center gap-2 text-volt">
                    <SportIcon icon={sport.icon} size={14} />
                    {localizedName(sport, locale)}
                  </p>
                ) : null}
                <h2 className="display mt-3 text-[30px] text-ink md:text-[44px]">{d.prepareTitle}</h2>
                <p className="mt-3 max-w-xl text-[15.5px] leading-relaxed text-muted">
                  {coachesMatchSport && sport ? d.prepareSportText(localizedName(sport, locale).toLowerCase()) : d.prepareText}
                </p>
              </div>
              <ButtonLink href={buildSearchUrl({ sport: sportHasCoaches && sport ? sport.slug : null })} variant="secondary" iconRight={ArrowRight} className="shrink-0 self-start md:self-auto">
                {sportHasCoaches && sport ? d.prepareSportCta(localizedName(sport, locale)) : d.prepareCta}
              </ButtonLink>
            </div>
            <div className="mt-8 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
              {coaches.map((coach) => (
                <CoachCard key={coach.id} coach={coach} t={t} locale={locale} favorite={favorites.includes(coach.id)} signedIn={Boolean(user)} />
              ))}
            </div>
          </section>
        ) : null}

        {/* ------------------------------------------------------------ other events */}
        {others.length ? (
          <section className="mt-16 border-t border-line pt-12 md:mt-20 md:pt-16">
            <div className="flex items-end justify-between gap-4">
              <h2 className="display text-[30px] text-ink md:text-[44px]">{d.otherTitle}</h2>
              <Link href="/evenements" className="group hidden shrink-0 items-center gap-2 text-[14.5px] font-semibold text-ink underline decoration-line2 underline-offset-[6px] transition-colors hover:decoration-volt sm:inline-flex">
                {d.seeAll}
                <ArrowRight size={16} aria-hidden className="transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>
            <ul className="stagger mt-8 grid gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-3">
              {others.map((item) => (
                <li key={item.id} className="min-w-0">
                  <EventCardView event={item} t={t} locale={locale} today={today} website={websites[item.id]} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      <SiteFooter />
    </>
  );
}
