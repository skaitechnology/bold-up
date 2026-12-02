// Links to the map, and how a partner is written on it.

import { DEFAULT_MAP_FILTER, FILTER_PARAM, MAP_FILTERS, type ExploreLayer } from "@/lib/explore-filters";

export * from "@/lib/explore-filters";

/**
 * Link to the map with a filter or a place preselected. `sport` is accepted for callers
 * that search by discipline, but the map no longer filters by discipline.
 */
export function mapHref(options: { layer?: ExploreLayer; sport?: string | null; id?: string; partners?: boolean } = {}): string {
  const params = new URLSearchParams();
  const filter = options.partners ? "partners" : MAP_FILTERS.find((key) => key === options.layer);
  if (filter && filter !== DEFAULT_MAP_FILTER) params.set("couche", FILTER_PARAM[filter]);
  if (options.id) params.set("id", options.id);
  const query = params.toString();
  return query ? `/carte?${query}` : "/carte";
}

// ---------------------------------------------------------------- partner offers

/**
 * The figure of an offer, short enough for a marker's flag: "−20 % sur l'abonnement"
 * gives "−20 %". Null when the offer has no percentage (the flag then shows a gift).
 */
export function offerFlag(offer: string | null | undefined): string | null {
  const match = offer?.match(/(\d{1,2})\s?%/);
  return match ? `−${match[1]} %` : null;
}

/** One to three capital letters for a partner's tile: its own monogram, else its initials. */
export function monogram(name: string, brandInitials?: string | null): string {
  const own = brandInitials?.trim();
  if (own) return own.slice(0, 3).toUpperCase();
  const words = name
    .replace(/[^\p{L}\p{N}\s'’-]/gu, " ")
    .split(/[\s'’-]+/)
    .filter((word) => word.length > 2 || /^\d+$/.test(word));
  const letters = (words.length ? words : [name]).slice(0, 2).map((word) => word[0] ?? "");
  return letters.join("").toUpperCase() || "·";
}

/** Link to a turn-by-turn route in the visitor's maps app. Only for public addresses (never a coach). */
export function directionsHref(target: { lat: number; lng: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${target.lat.toFixed(6)},${target.lng.toFixed(6)}`;
}
