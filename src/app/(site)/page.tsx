import Link from "next/link";
import { clsx } from "clsx";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { CoachCard } from "@/components/coach/coach-card";
import { HomeEvents } from "@/components/events/home-events";
import { HomeDay } from "@/components/site/home-day";
import { HomeFinder, type FinderSport } from "@/components/site/home-finder";
import { HomeMapTeaser } from "@/components/site/home-map-teaser";
import { HomePlaces, type HomePlace, type HomePlaceGroup } from "@/components/site/home-places";
import { SiteFooter } from "@/components/site/site-footer";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/session";
import { weekdayOf } from "@/lib/calendar";
import { getFavoriteCoachIds, listPublicCoaches, listSports } from "@/lib/data/coaches";
import { listPublicEvents } from "@/lib/data/events";
import { listPublicVenues } from "@/lib/data/venues";
import { demoToday, demoWeather } from "@/lib/demo/activity";
import { mapHref } from "@/lib/explore";
import { formatDateKey, parisDateKey } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { searchCoaches, searchEvents, searchVenues, type VenueCard } from "@/lib/search";
import { DEFAULT_SEARCH_PLACE } from "@/lib/search-params";

/** How far around the default town the home page looks for places. */
const NEARBY_KM = 15;
/** Rows shown per kind of place (the featured partner comes on top of them). */
const PLACE_ROWS = 6;
/** Partners leading « Tout »: first, but not to the point of hiding every other place. */
const LEADING_PARTNERS = 3;

// `partnerOffer` and `brandInitials` reach the card type with the map work; until then they are simply absent.
type VenueExtras = { partnerOffer?: string | null; brandInitials?: string | null };

function toHomePlace(venue: VenueCard): HomePlace {
  const extras = venue as VenueCard & VenueExtras;
  return {
    id: venue.id,
    slug: venue.slug,
    name: venue.name,
    category: venue.category,
    city: venue.city,
    distanceKm: venue.distanceKm,
    partner: venue.partner === true,
    offer: extras.partnerOffer?.trim() || null,
    monogram: extras.brandInitials?.trim() || null,
    isDemo: venue.isDemo,
    photoPath: venue.photoPath,
  };
}

/** One of each kind in turn, nearest first: « Tout » must not be six gyms in a row. */
function interleave<T>(lists: T[][], limit: number): T[] {
  const out: T[] = [];
  for (let index = 0; out.length < limit && lists.some((list) => index < list.length); index += 1) {
    for (const list of lists) if (index < list.length && out.length < limit) out.push(list[index]!);
  }
  return out;
}

export default async function HomePage() {
  const [{ t, locale }, user, sports, allCoaches, allVenues, allEvents] = await Promise.all([
    getI18n(),
    getSessionUser(),
    listSports(),
    listPublicCoaches(),
    listPublicVenues(),
    listPublicEvents(),
  ]);
  const a = t.athlete.home;
  const nav = t.common.nav;
  const place = DEFAULT_SEARCH_PLACE;
  const todayKey = parisDateKey(new Date());

  const coaches = searchCoaches(allCoaches, { center: place });
  const events = searchEvents(allEvents, { center: place, today: todayKey });
  const favorites = user ? await getFavoriteCoachIds(user.id) : [];
  const coachHref = user?.role === "coach" ? "/pro" : user ? "/devenir-coach" : "/inscription?role=coach";
  const finderSports: FinderSport[] = sports.map((sport) => ({
    id: sport.id,
    slug: sport.slug,
    name_fr: sport.name_fr,
    name_en: sport.name_en,
    icon: sport.icon,
    group_key: (sport as { group_key?: string | null }).group_key ?? null,
  }));

  // local recommendations: partners first (searchVenues sorts them so), then the nearest
  const nearby = searchVenues(allVenues, { center: place, radiusKm: NEARBY_KM });
  const byKind = {
    gyms: nearby.filter((venue) => venue.category !== "club" && venue.category !== "street_workout" && venue.category !== "shop"),
    clubs: nearby.filter((venue) => venue.category === "club"),
    spots: nearby.filter((venue) => venue.category === "street_workout"),
    shops: nearby.filter((venue) => venue.category === "shop"),
  };
  const partners = nearby.filter((venue) => venue.partner);
  const leading = partners.slice(0, LEADING_PARTNERS);
  const mixed = [...leading, ...interleave([byKind.gyms, byKind.clubs, byKind.spots, byKind.shops].map((list) => list.filter((venue) => !venue.partner)), PLACE_ROWS + 1 - leading.length)];
  const group = (key: HomePlaceGroup["key"], list: VenueCard[], href: string, shown: VenueCard[] = list): HomePlaceGroup => ({
    key,
    count: list.length,
    items: shown.slice(0, PLACE_ROWS + 1).map(toHomePlace),
    href,
  });
  const placeGroups = [
    group("all", nearby, "/carte", mixed),
    group("partners", partners, mapHref({ partners: true })),
    group("gyms", byKind.gyms, "/salles"),
    group("clubs", byKind.clubs, "/clubs"),
    group("spots", byKind.spots, "/street-workout"),
    group("shops", byKind.shops, mapHref({ layer: "shops" })),
  ];

  // what the map holds: its legend, and as many ways into it
  const layers = [
    { key: "coaches" as const, label: nav.coaches, count: coaches.length },
    { key: "venues" as const, label: nav.venues, count: byKind.gyms.length },
    { key: "clubs" as const, label: nav.clubs, count: byKind.clubs.length },
    { key: "spots" as const, label: nav.streetWorkout, count: byKind.spots.length },
    { key: "shops" as const, label: a.places.tabs.shops, count: byKind.shops.length },
    { key: "events" as const, label: nav.events, count: events.length },
  ];

  return (
    <>
      {/* ------------------------------------------------------------ the day, and the one question */}
      <section className="relative isolate overflow-hidden">
        <img src="/demo/gym.jpg" alt="" fetchPriority="high" className="absolute inset-0 -z-20 h-full w-full object-cover object-[70%_30%] opacity-[0.32] grayscale" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-black/70 via-black/55 to-black" />
        <div className="mx-auto max-w-[1320px] px-6 pb-12 pt-6 md:px-8 md:pb-20 md:pt-12 lg:pt-16">
          <div className="animate-fade-up lg:hidden">
            <HomeDay compact day={demoToday(todayKey)} weather={demoWeather(todayKey)} dateLabel={formatDateKey(todayKey, locale, "short")} />
          </div>
          <div className="animate-fade-up mt-10 lg:mt-0" style={{ animationDelay: "80ms" }}>
            <HomeFinder
              sports={finderSports}
              coaches={allCoaches}
              todayWeekday={weekdayOf(todayKey)}
              lead={`${a.lead} · ${t.explore.home.eyebrow}`}
              aside={<HomeDay day={demoToday(todayKey)} weather={demoWeather(todayKey)} dateLabel={formatDateKey(todayKey, locale, "short")} />}
            />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ events, right under the search */}
      <HomeEvents events={events} t={t} locale={locale} />

      {/* ------------------------------------------------------------ local recommendations, partners first */}
      <section aria-labelledby="home-places-title" className="mx-auto max-w-[1320px] px-6 py-14 md:px-8 md:py-20" data-testid="home-places">
        <p className="eyebrow text-muted">{a.places.eyebrow}</p>
        <h2 id="home-places-title" className="display mt-3 text-[34px] text-ink md:text-[48px]">
          {a.places.title}
        </h2>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">{a.places.text}</p>
        <HomePlaces groups={placeGroups} />
      </section>

      {/* ------------------------------------------------------------ coaches nearby */}
      <section aria-labelledby="home-coaches-title" className="border-t border-line">
        <div className="mx-auto max-w-[1320px] px-6 py-14 md:px-8 md:py-20">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <p className="eyebrow text-muted">{a.coaches.eyebrow}</p>
              <h2 id="home-coaches-title" className="display mt-3 text-[34px] text-ink md:text-[48px]">
                {a.coaches.title(place.name)}
              </h2>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">{a.coaches.text}</p>
            </div>
            {/* a wrapper decides the breakpoint: the button's own display class would win over `hidden` */}
            <div className="hidden shrink-0 md:block">
              <ButtonLink href="/coachs" variant="secondary" iconRight={ArrowRight}>
                {a.coaches.seeAll}
              </ButtonLink>
            </div>
          </div>
          {coaches.length === 0 ? (
            <p className="mt-8 border-y border-line py-10 text-[15px] text-muted">{a.coaches.empty}</p>
          ) : (
            <ul className="no-scrollbar stagger -mx-6 mt-8 flex snap-x snap-mandatory scroll-px-6 gap-4 overflow-x-auto px-6 pb-2 md:mx-0 md:grid md:grid-cols-2 md:gap-x-5 md:gap-y-9 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-4">
              {coaches.slice(0, 6).map((coach, index) => (
                <li key={coach.id} className={clsx("w-[70vw] max-w-[290px] shrink-0 snap-start md:w-auto md:max-w-none", index >= 4 && "md:hidden")}>
                  <CoachCard coach={coach} t={t} locale={locale} favorite={favorites.includes(coach.id)} signedIn={Boolean(user)} eager={index < 2} />
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-8 flex flex-wrap gap-x-7 gap-y-2 text-[13.5px] text-ink2">
            {[a.coaches.checks.card, a.coaches.checks.insurance, a.coaches.checks.human].map((text) => (
              <li key={text} className="flex items-center gap-2">
                <Check size={15} aria-hidden className="text-volt" />
                {text}
              </li>
            ))}
          </ul>
          <div className="mt-6 md:hidden">
            <ButtonLink href="/coachs" variant="secondary" block iconRight={ArrowRight}>
              {a.coaches.seeAll}
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ the map: a window onto it */}
      <section aria-labelledby="home-map-title" className="relative isolate overflow-hidden border-y border-line" data-testid="home-map">
        <div className="relative h-[560px] md:h-[620px]">
          <HomeMapTeaser center={place} coaches={coaches} venues={nearby} events={events} />
          {/* black holds under the headline, clears over the pins, and returns under the buttons */}
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,var(--color-black)_0%,var(--color-black)_27%,transparent_42%,transparent_58%,var(--color-black)_73%)] md:bg-[linear-gradient(to_right,var(--color-black)_0%,rgb(0_0_0/0.82)_34%,transparent_62%)]" />
          <Link href="/carte" aria-label={a.map.cta} tabIndex={-1} className="absolute inset-0" />
          <div className="pointer-events-none relative mx-auto flex h-full max-w-[1320px] flex-col justify-between px-6 py-12 md:px-8 md:py-16">
            <div>
              <p className="eyebrow text-muted">{a.map.eyebrow}</p>
              <h2 id="home-map-title" className="display mt-3 max-w-[14ch] text-[38px] text-ink md:text-[64px]">
                {a.map.title}
              </h2>
              <p className="mt-4 hidden max-w-md text-[15px] leading-relaxed text-ink2 md:block">{a.map.text}</p>
            </div>
            <div className="pointer-events-auto">
              <ul className="no-scrollbar -mx-6 flex gap-2 overflow-x-auto px-6 md:mx-0 md:flex-wrap md:px-0" aria-label={a.map.legend}>
                {layers
                  .filter((layer) => layer.count > 0)
                  .map((layer) => (
                    <li key={layer.key} className="shrink-0">
                      <Link href={mapHref({ layer: layer.key })} className="press inline-flex h-10 items-center gap-2 rounded-full border border-line2 bg-black/70 px-4 text-[13.5px] font-medium text-ink2 backdrop-blur hover:border-ink">
                        {layer.label}
                        <span className="tabular text-[12px] text-faint">{layer.count}</span>
                      </Link>
                    </li>
                  ))}
              </ul>
              <ButtonLink href="/carte" size="lg" variant="inverse" iconRight={ArrowUpRight} className="mt-5 max-md:w-full" data-testid="home-map-cta">
                {a.map.cta}
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ how it works */}
      <section aria-labelledby="home-how-title" className="mx-auto max-w-[1320px] px-6 py-14 md:px-8 md:py-20">
        <h2 id="home-how-title" className="display text-[34px] text-ink md:text-[48px]">
          {a.how.title}
        </h2>
        <ol className="mt-8 divide-y divide-line border-y border-line md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
          {[a.how.one, a.how.two, a.how.three].map((step, index) => (
            <li key={step.title} className="flex gap-5 py-6 md:flex-col md:gap-8 md:px-8 md:py-9 md:first:pl-0 md:last:pr-0">
              <span aria-hidden className="stat w-14 shrink-0 text-[40px] text-faint md:w-auto md:text-[64px]">
                0{index + 1}
              </span>
              <div>
                <h3 className="text-[18px] font-semibold tracking-tight text-ink">{step.title}</h3>
                <p className="mt-1.5 max-w-sm text-[14.5px] leading-relaxed text-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------------------------------------ BoldUP Pro: the invitation to coaches */}
      <section aria-labelledby="home-pro-title" className="mx-auto max-w-[1320px] px-6 pb-16 md:px-8 md:pb-24" data-testid="home-pro">
        <div className="grid gap-10 rounded-[28px] bg-white px-6 py-10 text-black md:px-14 md:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
          <div>
            <p className="eyebrow flex items-center gap-2.5">
              <LogoMark size={28} />
              BoldUP Pro
            </p>
            <h2 id="home-pro-title" className="display mt-6 max-w-[13ch] text-[38px] md:text-[60px]">
              {a.pro.title}
            </h2>
            <p className="mt-4 max-w-md text-[15.5px] leading-relaxed text-black/70">{a.pro.text}</p>
            <Link href={coachHref} className={buttonClass({ size: "lg", className: "mt-8 !bg-black !text-white hover:!brightness-125 max-md:w-full" })} data-testid="home-pro-cta">
              {user?.role === "coach" ? a.pro.ctaCoach : a.pro.cta}
              <ArrowRight size={17} aria-hidden />
            </Link>
          </div>
          <ul className="divide-y divide-black/10 border-y border-black/10 text-[15px] font-medium">
            {[a.pro.points.profile, a.pro.points.requests, a.pro.points.agenda].map((text) => (
              <li key={text} className="flex items-center gap-3 py-4">
                <Check size={17} aria-hidden className="shrink-0" />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
