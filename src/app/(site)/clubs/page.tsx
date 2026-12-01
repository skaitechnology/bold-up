import type { Metadata } from "next";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { ListingHero } from "@/components/places/listing-hero";
import { buildClubUrl, clubFilters, countClubFilters, parseClubParams } from "@/components/places/params";
import { listPartnerExtras } from "@/components/places/partners";
import { PlaceCard } from "@/components/places/place-card";
import { AlsoRow } from "@/components/places/place-detail";
import { ClubFilterBar } from "@/components/places/place-filters";
import { HomeMap } from "@/components/site/home-map";
import { SiteFooter } from "@/components/site/site-footer";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { listSports } from "@/lib/data/coaches";
import { listPublicVenues } from "@/lib/data/venues";
import { localizedName } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { searchVenues } from "@/lib/search";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const [{ t, locale }, params, sports] = await Promise.all([getI18n(), searchParams, listSports()]);
  const state = parseClubParams(params);
  const sport = sports.find((item) => item.slug === state.sport);
  return {
    title: sport ? `${t.places.clubs.title} · ${localizedName(sport, locale)} · ${state.place.name}` : `${t.places.clubs.metaTitle} · ${state.place.name}`,
    description: t.places.clubs.metaDescription,
  };
}

export default async function ClubsPage({ searchParams }: PageProps) {
  const [params, { t, locale }, all, sports, partners] = await Promise.all([searchParams, getI18n(), listPublicVenues(), listSports(), listPartnerExtras()]);
  const c = t.places.clubs;
  const state = parseClubParams(params);
  const everyClub = all.filter((place) => place.category === "club");
  // only the disciplines that at least one club offers
  const present = sports.filter((sport) => everyClub.some((club) => club.sports.includes(sport.slug)));
  const clubs = searchVenues(all, clubFilters(state));
  const filtered = countClubFilters(state) > 0;

  return (
    <>
      <ListingHero
        category="club"
        eyebrow={c.eyebrow}
        headline={c.headline}
        accent={c.headlineAccent}
        text={c.text}
        stats={[c.results(everyClub.length), c.disciplinesCount(present.length)]}
      />
      <div className="mx-auto max-w-[1320px] px-6 py-8 md:px-8 md:py-10">
        <ClubFilterBar state={state} sports={present} t={t} locale={locale} />

        <div className="mt-9 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-ink md:text-[26px]" data-testid="place-count" aria-live="polite">
            {c.results(clubs.length)} <span className="mt-1 block font-sans text-[15px] font-normal tracking-normal text-muted md:mt-0 md:inline">{t.places.list.near(state.place.name)}</span>
          </p>
          <p className="hidden text-[12.5px] text-faint sm:block">{t.places.list.sortedByDistance}</p>
        </div>
        <div className={clubs.length ? "mt-5 grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(380px,42%)] lg:gap-10" : "mt-5"}>
          <div className="order-2 min-w-0 lg:order-1">
            {clubs.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title={c.empty}
                text={c.emptyText}
                action={
                  filtered ? (
                    <Link href={buildClubUrl({ place: state.place })} scroll={false} className={buttonClass({ variant: "secondary" })}>
                      {t.places.filters.reset}
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <ul className="stagger divide-y divide-line border-y border-line">
                {clubs.map((club) => (
                  <li key={club.id}>
                    <PlaceCard place={club} sports={sports} t={t} locale={locale} partner={partners[club.id]} layout="row" />
                  </li>
                ))}
              </ul>
            )}
          </div>
          {/* no result, no map: an empty map would only push the explanation down */}
          {clubs.length ? (
            <div className="order-1 lg:order-2">
              <div className="h-[280px] overflow-hidden rounded-[28px] border border-line bg-sand md:h-[380px] lg:sticky lg:top-[96px] lg:h-[calc(100dvh-128px)] lg:min-h-[420px]">
                <HomeMap center={state.place} coaches={[]} venues={clubs} />
              </div>
            </div>
          ) : null}
        </div>

        <AlsoRow current="clubs" t={t} />
      </div>
      <SiteFooter />
    </>
  );
}
