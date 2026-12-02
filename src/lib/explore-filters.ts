// The five filters of the map, shared by the server page (which reads the URL) and the map
// itself (which writes it back).

/** Filters of the map, in the order they are shown. The map is for places only; partners come first. */
export const MAP_FILTERS = ["partners", "venues", "clubs", "spots", "shops"] as const;
export type MapFilter = (typeof MAP_FILTERS)[number];
export const DEFAULT_MAP_FILTER: MapFilter = "partners";

/**
 * What other pages may ask the map for. Coaches and events have their own pages: such a
 * link opens the map as it is.
 */
export type ExploreLayer = "all" | "coaches" | "events" | Exclude<MapFilter, "partners">;

/** French URL value of each filter (`/carte?couche=…`). The default one is not written. */
export const FILTER_PARAM: Record<MapFilter, string> = {
  partners: "partenaires",
  venues: "salles",
  clubs: "clubs",
  spots: "street-workout",
  shops: "boutiques",
};

/** Reads `?couche=…`; anything else (older links to coaches or events included) is the default filter. */
export function parseFilter(value: string | undefined): MapFilter {
  return MAP_FILTERS.find((key) => FILTER_PARAM[key] === value) ?? DEFAULT_MAP_FILTER;
}

/** The filter a place belongs to, from its `venues.category`. */
export function placeLayer(category: string): Exclude<MapFilter, "partners"> {
  if (category === "club") return "clubs";
  if (category === "street_workout") return "spots";
  if (category === "shop") return "shops";
  return "venues";
}

export const matchesFilter = (place: { category: string; partner: boolean }, filter: MapFilter) => (filter === "partners" ? place.partner : placeLayer(place.category) === filter);
