import type { Metadata } from "next";
import { ExploreMap } from "@/components/explore/explore-map";
import type { Commune } from "@/lib/communes";
import { assignTowns, communeAt, communeByCode } from "@/lib/communes-server";
import { listSports } from "@/lib/data/coaches";
import { listPublicVenues } from "@/lib/data/venues";
import { DEFAULT_MAP_FILTER, matchesFilter, parseFilter, placeLayer } from "@/lib/explore-filters";
import { getI18n } from "@/lib/i18n/server";
import { parsePlace } from "@/lib/search-params";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.map.metaTitle, description: t.map.metaDescription };
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** The map of places, town by town: partners, gyms, clubs, street workout spots and shops. */
export default async function MapPage({ searchParams }: PageProps) {
  const [params, venues, sports] = await Promise.all([searchParams, listPublicVenues(), listSports()]);
  const { places, towns } = await assignTowns(venues);

  // a link to a place opens its town, with a filter that shows it
  const linked = places.find((place) => place.id === first(params.id)) ?? null;
  const asked = parseFilter(first(params.couche));
  const filter = linked && !matchesFilter(linked, asked) ? (linked.partner ? DEFAULT_MAP_FILTER : placeLayer(linked.category)) : asked;

  // a town in the address (a search, a shared view) is opened at once; otherwise the map shows every town
  const named = Boolean(first(params.ville) || (first(params.lat) && first(params.lng)));
  const place = parsePlace(params);
  let town: Commune | null = null;
  try {
    if (linked) town = /^\d[\dAB]\d{3}$/.test(linked.townCode) ? await communeByCode(linked.townCode) : null;
    else if (named) town = await communeAt(place);
  } catch {
    // the outline service did not answer: the map opens on the towns
  }

  return (
    <ExploreMap
      places={places}
      towns={towns}
      sports={sports.map(({ id, slug, name_fr, name_en, icon }) => ({ id, slug, name_fr, name_en, icon }))}
      initial={{ filter, place, searched: named, town, activeId: linked?.id ?? null }}
    />
  );
}
