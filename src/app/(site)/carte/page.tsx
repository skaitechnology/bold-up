import type { Metadata } from "next";
import { ExploreMap } from "@/components/explore/explore-map";
import { listPublicCoaches, listSports } from "@/lib/data/coaches";
import { listPublicEvents } from "@/lib/data/events";
import { listPublicVenues } from "@/lib/data/venues";
import { PARTNERS_PARAM, parseLayer } from "@/lib/explore";
import { parisDateKey } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { parsePlace } from "@/lib/search-params";
import { getMapFavorites, withMapExtras } from "./data";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.map.metaTitle, description: t.map.metaDescription };
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** The live map: every coach, gym, shop, club, street workout spot and event of the area, partners first. */
export default async function MapPage({ searchParams }: PageProps) {
  const [params, coachCards, venueCards, events, sports, favorites] = await Promise.all([
    searchParams,
    listPublicCoaches(),
    listPublicVenues(),
    listPublicEvents(),
    listSports(),
    getMapFavorites(),
  ]);
  const { coaches, venues } = await withMapExtras({ coaches: coachCards, venues: venueCards });
  const layer = parseLayer(first(params.couche));
  const sport = first(params.sport)?.match(/^[a-z0-9-]{2,40}$/)?.[0] ?? null;
  const activeId = first(params.id)?.match(/^[0-9a-f-]{36}$/)?.[0] ?? null;

  return (
    <ExploreMap
      coaches={coaches}
      venues={venues}
      events={events}
      sports={sports.map(({ id, slug, name_fr, name_en, icon }) => ({ id, slug, name_fr, name_en, icon }))}
      today={parisDateKey(new Date())}
      favorites={favorites}
      initial={{
        layer,
        sport: sport && sports.some((item) => item.slug === sport) ? sport : null,
        partnersOnly: first(params[PARTNERS_PARAM]) === "1",
        place: parsePlace(params),
        activeId,
      }}
    />
  );
}
