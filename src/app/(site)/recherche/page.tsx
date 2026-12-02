import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SearchScreen } from "@/components/search/search-screen";
import { getSessionUser } from "@/lib/auth/session";
import { weekdayOf } from "@/lib/calendar";
import { getFavoriteCoachIds, listPublicCoaches, listSports } from "@/lib/data/coaches";
import { listPublicEvents } from "@/lib/data/events";
import { getOwnPlace } from "@/lib/data/place";
import { listPublicVenues } from "@/lib/data/venues";
import { parisDateKey } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { parseView, VIEW_COOKIE } from "@/lib/result-view";
import { listLanguages } from "@/lib/search";
import { buildSearchUrl, DEFAULT_SEARCH_PLACE, parseSearchParams } from "@/lib/search-params";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.search.metaTitle, description: t.site.search.metaDescription };
}

export default async function SearchPage({ searchParams }: PageProps) {
  const [params, cookieStore, user, own, sports, coaches, venues, events] = await Promise.all([searchParams, cookies(), getSessionUser(), getOwnPlace(), listSports(), listPublicCoaches(), listPublicVenues(), listPublicEvents()]);
  const home = own ?? DEFAULT_SEARCH_PLACE;
  const parsed = parseSearchParams(params);
  const initial = params.ville || params.lat ? parsed : { ...parsed, place: home };
  const favoriteIds = user ? await getFavoriteCoachIds(user.id) : [];
  const today = parisDateKey(new Date());
  return (
    <SearchScreen
      // a new address (the tab bar, a link) is a new search
      key={buildSearchUrl(initial)}
      initial={initial}
      home={home}
      initialView={parseView(cookieStore.get(VIEW_COOKIE)?.value)}
      sports={sports}
      coaches={coaches}
      venues={venues}
      events={events}
      favoriteIds={favoriteIds}
      signedIn={Boolean(user)}
      today={today}
      todayWeekday={weekdayOf(today)}
      languages={listLanguages(coaches)}
    />
  );
}
