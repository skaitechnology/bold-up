import type { Metadata } from "next";
import { Discovery } from "@/components/site/discovery";
import { getSessionUser } from "@/lib/auth/session";
import { getFavoriteCoachIds, listPublicCoaches, listSports } from "@/lib/data/coaches";
import { listPublicVenues } from "@/lib/data/venues";
import { familyName, familySports, findFamily } from "@/lib/disciplines";
import { GYM_CATEGORIES } from "@/lib/domain";
import { parisDateKey } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { listLanguages, searchCoaches, searchVenues, type CoachFilters } from "@/lib/search";
import { availabilityWeekdays, parseSearchParams } from "@/lib/search-params";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const [{ t, locale }, params, sports] = await Promise.all([getI18n(), searchParams, listSports()]);
  const state = parseSearchParams(params);
  const sport = sports.find((item) => item.slug === state.sport);
  const family = findFamily(state.family);
  const subject = sport ? localizedName(sport, locale) : family ? familyName(family, locale) : t.site.search.metaTitle;
  return { title: `${subject} · ${state.place.name}`, description: t.site.search.metaDescription };
}

export default async function CoachesPage({ searchParams }: PageProps) {
  const [params, user, sports, allCoaches, allVenues] = await Promise.all([searchParams, getSessionUser(), listSports(), listPublicCoaches(), listPublicVenues()]);
  const state = parseSearchParams(params);
  // "Today" is today in Paris, whatever the server's clock zone.
  const todayWeekday = new Date(`${parisDateKey(new Date())}T12:00:00Z`).getUTCDay() || 7;

  // Everything but the discipline: what the discipline tiles and chips count against.
  const base: CoachFilters = {
    center: state.place,
    radiusKm: state.radiusKm,
    maxPriceCents: state.maxPrice ? state.maxPrice * 100 : null,
    weekdays: availabilityWeekdays(state.availability, todayWeekday),
    location: state.location,
    language: state.language,
    sapOnly: state.sap,
    diplomaOnly: state.diploma,
    monthlyOnly: state.monthly,
    sort: state.sort,
  };
  const around = searchCoaches(allCoaches, base);
  const coaches = searchCoaches(allCoaches, { ...base, sport: state.sport, sports: state.family ? familySports(sports, state.family) : null });

  const tally = (list: typeof allCoaches) => {
    const counts: Record<string, number> = {};
    for (const coach of list) for (const sport of coach.sports) counts[sport.slug] = (counts[sport.slug] ?? 0) + 1;
    return counts;
  };

  // The "Salles" tab keeps to indoor venues; clubs and street workout spots have their own pages and map layers.
  const venues = state.showVenues ? searchVenues(allVenues, { center: state.place, radiusKm: state.radiusKm ?? 12, categories: GYM_CATEGORIES }) : [];
  const favoriteIds = user ? await getFavoriteCoachIds(user.id) : [];

  return (
    <Discovery
      state={state}
      sports={sports}
      coaches={coaches}
      venues={venues}
      favoriteIds={favoriteIds}
      signedIn={Boolean(user)}
      sportCounts={tally(around)}
      sportTotals={tally(allCoaches)}
      // the languages on offer are those of the coaches listed on the marketplace, not of one search
      languages={listLanguages(allCoaches)}
    />
  );
}
