import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CoachCard } from "@/components/coach/coach-card";
import { isPartner, ListedNote, PartnerPanel, PlaceHero, PlaceInquiryCard, PlaceLocationCard, SectionLabel, SectionTitle } from "@/components/places/place-detail";
import { SiteFooter } from "@/components/site/site-footer";
import { getSessionUser } from "@/lib/auth/session";
import { getFavoriteCoachIds, listPublicCoaches } from "@/lib/data/coaches";
import { getVenueBySlug } from "@/lib/data/venues";
import { isGymCategory, placeHref } from "@/lib/domain";
import { formatDistance } from "@/lib/format";
import { distanceKm } from "@/lib/geo";
import { getI18n } from "@/lib/i18n/server";
import { mediaUrl } from "@/lib/media";
import { searchCoaches } from "@/lib/search";
import { DEFAULT_SEARCH_PLACE } from "@/lib/search-params";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const [venue, { t }] = await Promise.all([getVenueBySlug(slug), getI18n()]);
  if (!venue) return { title: t.common.notFound.title, robots: { index: false } };
  return {
    title: `${venue.name} — ${t.common.venueCategories[venue.category]}${venue.city ? ` · ${venue.city}` : ""}`,
    description: venue.description || t.site.venues.metaDescription,
    alternates: { canonical: placeHref(venue) },
    // fictional listings stay out of search engines
    robots: venue.is_demo ? { index: false } : undefined,
  };
}

/** A gym, a studio or a shop. A partner gets the enhanced page; any other place stays a sober public listing. */
export default async function VenuePage({ params }: PageProps) {
  const { slug } = await params;
  const [venue, { t, locale }, user, allCoaches] = await Promise.all([getVenueBySlug(slug), getI18n(), getSessionUser(), listPublicCoaches()]);
  if (!venue) notFound();
  // Clubs and street workout spots live under their own routes.
  if (!isGymCategory(venue.category)) permanentRedirect(placeHref(venue));
  const v = t.site.venues;
  const p = t.places.venues;
  const partner = isPartner(venue);
  const shop = venue.category === "shop";
  const center = { lat: venue.lat, lng: venue.lng };
  const nearby = searchCoaches(allCoaches, { center, radiusKm: 8 }).slice(0, 4);
  const favorites = user && nearby.length ? await getFavoriteCoachIds(user.id) : [];
  const away = distanceKm(DEFAULT_SEARCH_PLACE, center);
  const where = [venue.address, [venue.postal_code, venue.city].filter(Boolean).join(" "), venue.city !== DEFAULT_SEARCH_PLACE.name ? t.places.list.fromCity(formatDistance(away, locale), DEFAULT_SEARCH_PLACE.name) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <PlaceHero
        place={venue}
        where={where || (venue.city ?? "")}
        t={t}
        back={shop ? { href: "/salles?type=shop", label: t.places.also.shops } : { href: "/salles", label: p.back }}
        // only a partner's page is illustrated: a public listing has no photo of its own
        photo={partner ? mediaUrl(venue.photo_path, "venue-media") : null}
        nameTestId="venue-name"
      />

      <div className="mx-auto max-w-[1320px] px-6 py-9 md:px-8 md:py-14">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-16">
          <div className="min-w-0 space-y-11">
            {venue.description ? (
              <section>
                <SectionLabel>{p.about}</SectionLabel>
                <p className="mt-4 max-w-2xl whitespace-pre-line text-[16.5px] leading-[1.75] text-ink2">{venue.description}</p>
                {venue.is_demo ? <p className="mt-4 text-[12.5px] text-faint">{v.demoHint}</p> : null}
              </section>
            ) : venue.is_demo ? (
              <p className="text-[12.5px] text-faint">{v.demoHint}</p>
            ) : null}

            {venue.facilities.length ? (
              <section>
                <SectionLabel>{p.facilities}</SectionLabel>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {venue.facilities.map((facility) => (
                    <li key={facility} className="inline-flex h-10 items-center rounded-full px-4 text-[14px] font-medium text-ink ring-1 ring-inset ring-line2">
                      {facility}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/* a public listing has little to say: it states what it is in plain words, then offers its manager a way in */}
            {partner ? null : (
              <div className="max-w-xl space-y-8">
                <ListedNote place={venue} t={t} />
                <PlaceInquiryCard venueId={venue.id} t={t} />
              </div>
            )}
          </div>

          <aside className="space-y-6">
            {partner ? <PartnerPanel place={venue} t={t} /> : null}
            <PlaceLocationCard place={venue} t={t} source={venue.source === "osm" ? v.osmSource : undefined} />
          </aside>
        </div>

        {nearby.length ? (
          <section className="mt-16 border-t border-line pt-12 md:mt-20 md:pt-16">
            <SectionTitle title={v.nearbyCoaches} />
            <div className="stagger mt-8 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
              {nearby.map((coach) => (
                <CoachCard key={coach.id} coach={coach} t={t} locale={locale} favorite={favorites.includes(coach.id)} signedIn={Boolean(user)} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
      <SiteFooter />
    </>
  );
}
