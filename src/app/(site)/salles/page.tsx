import type { Metadata } from "next";
import { Building2, ShoppingBag } from "lucide-react";
import { PlaceIcon } from "@/components/brand/kind-icon";
import { ListingHero } from "@/components/places/listing-hero";
import { listPartnerExtras } from "@/components/places/partners";
import { AlsoRow } from "@/components/places/place-detail";
import { HomeMap } from "@/components/site/home-map";
import { SiteFooter } from "@/components/site/site-footer";
import { VenueCard } from "@/components/site/venue-card";
import { PartnerBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { ChipLink } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/misc";
import { listPublicVenues } from "@/lib/data/venues";
import { GYM_CATEGORIES } from "@/lib/domain";
import { getI18n } from "@/lib/i18n/server";
import { searchVenues } from "@/lib/search";
import { DEFAULT_SEARCH_PLACE } from "@/lib/search-params";

type Category = (typeof GYM_CATEGORIES)[number];
/** Always offered, even when empty: a visitor looks for these by name. The rest appears only when it has something. */
const MAIN_KINDS: readonly Category[] = ["gym", "studio", "shop"];

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ type?: string }> }): Promise<Metadata> {
  const [{ t }, params] = await Promise.all([getI18n(), searchParams]);
  const shops = params.type === "shop";
  return { title: shops ? `${t.places.also.shops} · ${DEFAULT_SEARCH_PLACE.name}` : t.site.venues.metaTitle, description: t.site.venues.metaDescription };
}

export default async function VenuesPage({ searchParams }: { searchParams: Promise<{ type?: string; partenaires?: string }> }) {
  const [params, { t, locale }, all, partners] = await Promise.all([searchParams, getI18n(), listPublicVenues(), listPartnerExtras()]);
  const v = t.places.venues;
  // Clubs and street workout spots have their own listings (/clubs, /street-workout).
  const partnersOnly = params.partenaires === "1";
  const everything = all.filter((venue) => (GYM_CATEGORIES as readonly string[]).includes(venue.category));
  const kinds = GYM_CATEGORIES.filter((item) => MAIN_KINDS.includes(item) || everything.some((venue) => venue.category === item));
  // only a category that has its chip can be selected: anything else shows everything
  const category = kinds.find((item) => item === params.type) ?? null;
  const inCategory = searchVenues(all, { center: DEFAULT_SEARCH_PLACE, category, categories: GYM_CATEGORIES });
  const venues = partnersOnly ? inCategory.filter((venue) => venue.partner) : inCategory;
  const partnerVenues = venues.filter((venue) => venue.partner);
  const listedVenues = venues.filter((venue) => !venue.partner);
  const countOf = (item: Category) => everything.filter((venue) => venue.category === item).length;
  const url = (next: { type?: Category | null; partners?: boolean }) => {
    const query = new URLSearchParams();
    const type = next.type === undefined ? category : next.type;
    if (type) query.set("type", type);
    if (next.partners ?? partnersOnly) query.set("partenaires", "1");
    const text = query.toString();
    return text ? `/salles?${text}` : "/salles";
  };
  const shops = category === "shop";

  return (
    <>
      <ListingHero
        category={shops ? "shop" : "gym"}
        eyebrow={v.eyebrow}
        headline={v.headline}
        accent={v.headlineAccent}
        text={v.text}
        stats={[v.results(everything.length), v.partnersCount(everything.filter((venue) => venue.partner).length)]}
      />
      <div className="mx-auto max-w-[1320px] px-6 py-8 md:px-8 md:py-10">
        <nav aria-label={t.places.filters.title} className="no-scrollbar -mx-6 flex items-center gap-2 overflow-x-auto px-6 md:mx-0 md:flex-wrap md:px-0" data-testid="venue-filters">
          <ChipLink href={url({ type: null })} active={!category} quiet data-testid="venue-type-all">
            {v.all}
            <span className="tabular opacity-60">{everything.length}</span>
          </ChipLink>
          {kinds.map((item) => (
            <ChipLink key={item} href={url({ type: category === item ? null : item })} active={category === item} data-testid={`venue-type-${item}`}>
              <PlaceIcon category={item} size={15} className={category === item ? undefined : "text-muted"} />
              {v.kinds[item]}
              <span className="tabular opacity-60">{countOf(item)}</span>
            </ChipLink>
          ))}
          <span aria-hidden className="mx-1.5 h-6 w-px shrink-0 bg-line2" />
          <ChipLink href={url({ partners: !partnersOnly })} active={partnersOnly} tone="partner" data-testid="venue-partners-only">
            {v.partnersOnly}
          </ChipLink>
        </nav>

        <p className="mt-9 font-display text-[22px] font-extrabold tracking-[-0.02em] text-ink md:text-[26px]" data-testid="venue-count" aria-live="polite">
          {v.results(venues.length)} <span className="mt-1 block font-sans text-[15px] font-normal tracking-normal text-muted md:mt-0 md:inline">{t.places.list.near(DEFAULT_SEARCH_PLACE.name)}</span>
        </p>

        {venues.length === 0 ? (
          <EmptyState
            className="mt-6"
            icon={shops ? ShoppingBag : Building2}
            title={shops && !partnersOnly ? v.emptyShops : v.empty}
            text={v.emptyText}
            action={
              <ButtonLink href="/salles" variant="secondary">
                {v.showAll}
              </ButtonLink>
            }
          />
        ) : (
          <>
            <div className="mt-6 h-[280px] overflow-hidden rounded-[28px] border border-line bg-sand md:h-[400px]">
              <HomeMap center={DEFAULT_SEARCH_PLACE} coaches={[]} venues={venues} />
            </div>

            {partnerVenues.length ? (
              <section className="mt-12" aria-labelledby="venues-partners">
                <h2 id="venues-partners" className="flex flex-wrap items-center gap-3">
                  <PartnerBadge label={v.partnersTitle} />
                  <span className="text-[13.5px] font-medium text-muted">{v.partnersCount(partnerVenues.length)}</span>
                </h2>
                <div className="stagger mt-5 grid gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-3">
                  {partnerVenues.map((venue) => (
                    <VenueCard key={venue.id} venue={venue} t={t} locale={locale} partner={partners[venue.id]} />
                  ))}
                </div>
              </section>
            ) : null}

            {listedVenues.length ? (
              <section className="mt-12" aria-labelledby="venues-listed">
                <h2 id="venues-listed" className="eyebrow text-ink2">
                  {v.listedTitle} <span className="tabular ml-1.5 text-faint">{listedVenues.length}</span>
                </h2>
                <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">{v.listedText}</p>
                <ul className="stagger mt-4 grid gap-x-12 border-t border-line md:grid-cols-2">
                  {listedVenues.map((venue) => (
                    <li key={venue.id} className="border-b border-line">
                      <VenueCard venue={venue} t={t} locale={locale} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}

        <p className="mt-8 text-[12px] text-faint">{t.site.venues.osmSource}</p>
        <AlsoRow current={shops ? "shops" : "venues"} t={t} />
      </div>
      <SiteFooter />
    </>
  );
}
