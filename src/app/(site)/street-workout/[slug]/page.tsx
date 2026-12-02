import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight, Clock, HandCoins, Trees } from "lucide-react";
import { CoachCard } from "@/components/coach/coach-card";
import { splitFacilities, SPOT_EQUIPMENT } from "@/components/places/params";
import { listPartnerExtras } from "@/components/places/partners";
import { FeatureGrid } from "@/components/places/place-bits";
import { HeroBadge, isPartner, ListedNote, NearbyPlaces, PartnerPanel, PlaceHero, PlaceLocationCard, SectionLabel, SectionTitle } from "@/components/places/place-detail";
import { SpotReviews } from "@/components/reviews/spot-reviews";
import { RatingLine } from "@/components/reviews/stars";
import { SiteFooter } from "@/components/site/site-footer";
import { ButtonLink } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/session";
import { getFavoriteCoachIds, listPublicCoaches } from "@/lib/data/coaches";
import { getMySpotReview, getSpotReviews } from "@/lib/data/reviews";
import { getVenueBySlug, listPublicVenues } from "@/lib/data/venues";
import { formatDistance } from "@/lib/format";
import { distanceKm } from "@/lib/geo";
import { getI18n } from "@/lib/i18n/server";
import { searchCoaches, searchVenues } from "@/lib/search";
import { buildSearchUrl, DEFAULT_SEARCH_PLACE } from "@/lib/search-params";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const [venue, { t }] = await Promise.all([getVenueBySlug(slug), getI18n()]);
  if (!venue || venue.category !== "street_workout") return { title: t.common.notFound.title, robots: { index: false } };
  return {
    title: `${venue.name} — ${t.common.venueCategories.street_workout}${venue.city ? ` · ${venue.city}` : ""}`,
    description: venue.description || t.places.spots.metaDescription,
    alternates: { canonical: `/street-workout/${venue.slug}` },
    robots: venue.is_demo ? { index: false } : undefined,
  };
}

export default async function StreetWorkoutSpotPage({ params }: PageProps) {
  const { slug } = await params;
  const [venue, { t, locale }, user, allCoaches, allPlaces, partners] = await Promise.all([getVenueBySlug(slug), getI18n(), getSessionUser(), listPublicCoaches(), listPublicVenues(), listPartnerExtras()]);
  if (!venue || venue.category !== "street_workout") notFound();
  const [{ rating, reviews }, mine] = await Promise.all([getSpotReviews(venue.id), user ? getMySpotReview(venue.id, user.id) : null]);
  const s = t.places.spots;
  const center = { lat: venue.lat, lng: venue.lng };
  const { known, other } = splitFacilities(venue.facilities);
  const isApparatus = (item: string) => (SPOT_EQUIPMENT as readonly string[]).includes(item);
  const features = [...known.filter(isApparatus), ...known.filter((item) => !isApparatus(item)), ...other];
  const partner = isPartner(venue);

  const away = distanceKm(DEFAULT_SEARCH_PLACE, center);
  const where = [venue.address, venue.city, t.places.list.fromCity(formatDistance(away, locale), DEFAULT_SEARCH_PLACE.name)].filter(Boolean).join(" · ");

  // coaches who run outdoor sessions around this spot
  const coaches = searchCoaches(allCoaches, { center, radiusKm: 10, location: "outdoor" }).slice(0, 4);
  const others = searchVenues(allPlaces, { categories: ["street_workout"], center })
    .filter((place) => place.id !== venue.id)
    .slice(0, 3);
  const favorites = user && coaches.length ? await getFavoriteCoachIds(user.id) : [];
  const coachSearch = buildSearchUrl({ location: "outdoor", place: { name: venue.city ?? DEFAULT_SEARCH_PLACE.name, lat: venue.lat, lng: venue.lng } });

  const facts = [venue.is_free ? { icon: HandCoins, text: s.accessFree } : null, { icon: Clock, text: venue.always_open ? s.accessAlways : s.accessPark }].filter(
    (fact): fact is NonNullable<typeof fact> => Boolean(fact),
  );

  return (
    <>
      <PlaceHero
        place={venue}
        where={where}
        t={t}
        back={{ href: "/street-workout", label: s.back }}
        badges={
          <>
            {venue.is_free ? <HeroBadge solid>{s.free}</HeroBadge> : null}
            <HeroBadge>
              <Clock size={13} aria-hidden />
              {venue.always_open ? s.alwaysOpen : s.parkHours}
            </HeroBadge>
            <HeroBadge>
              <Trees size={13} aria-hidden />
              {s.outdoors}
            </HeroBadge>
            {rating ? (
              <a href="#avis" className="press inline-flex min-h-9 items-center rounded-full focus-visible:!rounded-full">
                <RatingLine rating={rating} t={t} locale={locale} />
              </a>
            ) : null}
          </>
        }
      />

      <div className="mx-auto max-w-[1320px] px-6 py-9 md:px-8 md:py-14">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-16">
          <div className="min-w-0 space-y-11">
            {venue.description ? (
              <section>
                <SectionLabel>{s.about}</SectionLabel>
                <p className="mt-4 max-w-2xl whitespace-pre-line text-[16.5px] leading-[1.75] text-ink2">{venue.description}</p>
              </section>
            ) : null}

            {features.length ? (
              <section>
                <SectionLabel>{s.equipmentTitle}</SectionLabel>
                <div className="mt-4">
                  <FeatureGrid features={features} t={t} />
                </div>
              </section>
            ) : null}

            <section>
              <SectionLabel>{s.goodToKnow}</SectionLabel>
              <ul className="mt-4 border-t border-line">
                {facts.map((fact) => (
                  <li key={fact.text} className="flex items-center gap-3.5 border-b border-line py-4 text-[14.5px] font-medium text-ink">
                    <fact.icon size={18} aria-hidden className="shrink-0 text-muted" />
                    {fact.text}
                  </li>
                ))}
              </ul>
              {venue.is_demo ? <p className="mt-4 text-[12.5px] text-faint">{s.demoHint}</p> : null}
            </section>
          </div>

          <aside className="space-y-6">
            {partner ? <PartnerPanel place={venue} t={t} /> : null}
            <PlaceLocationCard place={venue} t={t} />
            {partner ? null : <ListedNote place={venue} t={t} />}
            {/* with coaches to show, the invitation moves down to their section */}
            {coaches.length ? null : (
              <section className="border-t border-line pt-7">
                <p className="eyebrow inline-flex items-center gap-2 text-volt">
                  <Trees size={14} aria-hidden />
                  {s.outdoors}
                </p>
                <h2 className="display mt-3 text-[24px] text-ink">{s.nearbyCoaches}</h2>
                <p className="mt-2.5 text-[14px] leading-relaxed text-muted">{s.nearbyCoachesText}</p>
                <ButtonLink href={coachSearch} variant="secondary" block iconRight={ArrowRight} className="mt-5" data-testid="spot-find-coach">
                  {s.findOutdoorCoach}
                </ButtonLink>
              </section>
            )}
          </aside>
        </div>

        <SpotReviews venueId={venue.id} userId={user?.id ?? null} rating={rating} reviews={reviews} mine={mine} />

        {coaches.length ? (
          <section className="mt-16 border-t border-line pt-12 md:mt-20 md:pt-16">
            <SectionTitle
              title={s.nearbyCoaches}
              text={s.nearbyCoachesText}
              action={
                <ButtonLink href={coachSearch} variant="secondary" iconRight={ArrowRight} data-testid="spot-find-coach">
                  {s.findOutdoorCoach}
                </ButtonLink>
              }
            />
            <div className="stagger mt-8 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
              {coaches.map((coach) => (
                <CoachCard key={coach.id} coach={coach} t={t} locale={locale} favorite={favorites.includes(coach.id)} signedIn={Boolean(user)} />
              ))}
            </div>
          </section>
        ) : null}

        <NearbyPlaces title={s.others} places={others} sports={[]} allHref="/street-workout" allLabel={s.back} t={t} locale={locale} partners={partners} />
      </div>
      <SiteFooter />
    </>
  );
}
