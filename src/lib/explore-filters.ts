// The categories of Explorer, shared by the server page (which reads the URL) and the map
// itself (which writes it back).

/**
 * Categories of places, in the order they are shown once a town is chosen. Partners are not a
 * category of Explorer for now (a partner gym is simply a gym); « Autres lieux » gathers the
 * training schools and the other places.
 */
export const MAP_FILTERS = ["venues", "clubs", "spots", "shops", "others"] as const;
export type MapFilter = (typeof MAP_FILTERS)[number];

/**
 * What other pages may ask the map for. Coaches and events have their own pages: such a
 * link opens the map as it is.
 */
export type ExploreLayer = "all" | "coaches" | "events" | MapFilter;

/** French URL value of each category (`/carte?couche=…`). */
export const FILTER_PARAM: Record<MapFilter, string> = {
  venues: "salles",
  clubs: "clubs",
  spots: "street-workout",
  shops: "boutiques",
  others: "autres",
};

/** Reads `?couche=…`. Anything else (older links to partners, coaches or events included) is no category. */
export function parseFilter(value: string | undefined): MapFilter | null {
  return MAP_FILTERS.find((key) => FILTER_PARAM[key] === value) ?? null;
}

/** The category a place belongs to, from its `venues.category`. */
export function placeLayer(category: string): MapFilter {
  if (category === "club") return "clubs";
  if (category === "street_workout") return "spots";
  if (category === "shop") return "shops";
  if (category === "school" || category === "other") return "others";
  return "venues";
}

export const matchesFilter = (place: { category: string }, filter: MapFilter) => placeLayer(place.category) === filter;

/** The eight départements of Île-de-France, the first level of Explorer. */
export const IDF_DEPARTMENTS = ["75", "77", "78", "91", "92", "93", "94", "95"] as const;
export const isIdfDepartment = (code: string | null | undefined): code is (typeof IDF_DEPARTMENTS)[number] => IDF_DEPARTMENTS.includes(code as never);
/** The département of a commune, from its INSEE code (Île-de-France only). */
export const departmentOf = (inseeCode: string | null | undefined) => {
  const code = inseeCode?.slice(0, 2) ?? null;
  return isIdfDepartment(code) ? code : null;
};
