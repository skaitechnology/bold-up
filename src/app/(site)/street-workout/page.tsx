import type { Metadata } from "next";
import Link from "next/link";
import { SearchX, Sun } from "lucide-react";
import { ListingHero } from "@/components/places/listing-hero";
import { buildSpotUrl, countSpotFilters, parseSpotParams, spotFilters } from "@/components/places/params";
import { listPartnerExtras } from "@/components/places/partners";
import { PlaceCard } from "@/components/places/place-card";
import { AlsoRow } from "@/components/places/place-detail";
import { SpotFilterBar } from "@/components/places/place-filters";
import { HomeMap } from "@/components/site/home-map";
import { SiteFooter } from "@/components/site/site-footer";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { listPublicVenues } from "@/lib/data/venues";
import { getI18n } from "@/lib/i18n/server";
import { searchVenues } from "@/lib/search";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const [{ t }, params] = await Promise.all([getI18n(), searchParams]);
  const state = parseSpotParams(params);
  return { title: `${t.places.spots.metaTitle} · ${state.place.name}`, description: t.places.spots.metaDescription };
}

export default async function StreetWorkoutPage({ searchParams }: PageProps) {
  const [params, { t, locale }, all, partners] = await Promise.all([searchParams, getI18n(), listPublicVenues(), listPartnerExtras()]);
  const s = t.places.spots;
  const state = parseSpotParams(params);
  const everySpot = all.filter((place) => place.category === "street_workout");
  const spots = searchVenues(all, spotFilters(state));
  const filtered = countSpotFilters(state) > 0;

  return (
    <>
      <ListingHero
        category="street_workout"
        eyebrow={s.eyebrow}
        headline={s.headline}
        accent={s.headlineAccent}
        text={s.text}
        stats={[s.results(everySpot.length), s.freeCount(everySpot.filter((spot) => spot.isFree).length), s.alwaysOpenCount(everySpot.filter((spot) => spot.alwaysOpen).length)]}
        note={
          <p className="inline-flex items-center gap-2 text-[13.5px] font-medium text-muted">
            <Sun size={15} aria-hidden className="shrink-0 text-volt" />
            {s.freeNote}
          </p>
        }
      />
      <div className="mx-auto max-w-[1320px] px-6 py-8 md:px-8 md:py-10">
        <SpotFilterBar state={state} t={t} />

        <div className="mt-9 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-ink md:text-[26px]" data-testid="place-count" aria-live="polite">
            {s.results(spots.length)} <span className="mt-1 block font-sans text-[15px] font-normal tracking-normal text-muted md:mt-0 md:inline">{t.places.list.near(state.place.name)}</span>
          </p>
          <p className="hidden text-[12.5px] text-faint sm:block">{t.places.list.sortedByDistance}</p>
        </div>
        <div className={spots.length ? "mt-5 grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(380px,42%)] lg:gap-10" : "mt-5"}>
          <div className="order-2 min-w-0 lg:order-1">
            {spots.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title={s.empty}
                text={s.emptyText}
                action={
                  filtered ? (
                    <Link href={buildSpotUrl({ place: state.place })} scroll={false} className={buttonClass({ variant: "secondary" })}>
                      {t.places.filters.reset}
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <ul className="stagger divide-y divide-line border-y border-line">
                {spots.map((spot) => (
                  <li key={spot.id}>
                    <PlaceCard place={spot} sports={[]} t={t} locale={locale} partner={partners[spot.id]} layout="row" />
                  </li>
                ))}
              </ul>
            )}
          </div>
          {/* no result, no map: an empty map would only push the explanation down */}
          {spots.length ? (
            <div className="order-1 lg:order-2">
              <div className="h-[280px] overflow-hidden rounded-[28px] border border-line bg-sand md:h-[380px] lg:sticky lg:top-[96px] lg:h-[calc(100dvh-128px)] lg:min-h-[420px]">
                <HomeMap center={state.place} coaches={[]} venues={spots} />
              </div>
            </div>
          ) : null}
        </div>

        <AlsoRow current="spots" t={t} />
      </div>
      <SiteFooter />
    </>
  );
}
