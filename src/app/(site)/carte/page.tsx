import type { Metadata } from "next";
import { ExploreMap } from "@/components/explore/explore-map";
import type { Commune, Department } from "@/lib/communes";
import { assignTowns, communeAt, communeByCode } from "@/lib/communes-server";
import { listSports } from "@/lib/data/coaches";
import { listPublicVenues } from "@/lib/data/venues";
import { departmentOf, isIdfDepartment, parseFilter, placeLayer } from "@/lib/explore-filters";
import idf from "@/lib/geo/idf-departments.json";
import { getI18n } from "@/lib/i18n/server";
import { parsePlace } from "@/lib/search-params";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.map.metaTitle, description: t.map.metaDescription };
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const departments = idf.departments as unknown as Department[];

/**
 * Explorer: Île-de-France, then a département, a town, a kind of place. The address can open
 * any level: `?dep=94`, `?ville=Créteil&lat=…&lng=…` (a search), `&couche=salles`, `?id=…` (a place).
 */
export default async function MapPage({ searchParams }: PageProps) {
  const [params, venues, sports] = await Promise.all([searchParams, listPublicVenues(), listSports()]);
  const { places } = await assignTowns(venues);

  // a link to a place opens its town and its kind, with its sheet
  const linked = places.find((place) => place.id === first(params.id)) ?? null;
  const named = Boolean(first(params.ville) || (first(params.lat) && first(params.lng)));
  const place = parsePlace(params);
  let town: Commune | null = null;
  try {
    if (linked) town = /^\d[\dAB]\d{3}$/.test(linked.townCode) ? await communeByCode(linked.townCode) : null;
    else if (named) town = await communeAt(place);
  } catch {
    // the outline service did not answer: the map opens on Île-de-France
  }
  const filter = linked ? placeLayer(linked.category) : town ? parseFilter(first(params.couche)) : null;
  const asked = first(params.dep);
  const department = town ? departmentOf(town.code) : isIdfDepartment(asked) ? asked : null;

  return (
    <ExploreMap
      places={places}
      departments={departments}
      sports={sports.map(({ id, slug, name_fr, name_en, icon }) => ({ id, slug, name_fr, name_en, icon }))}
      initial={{ department, town, filter, origin: named && town ? place : null, activeId: linked && town ? linked.id : null, review: Boolean(linked && first(params.avis) === "1") }}
    />
  );
}
