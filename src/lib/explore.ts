// Vocabulary of the live map, shared by the server page (which reads the URL) and the
// client component (which writes it back), plus the pure logic of what the map suggests.

import { daysUntil } from "@/lib/search";

/** Layer chips, in the order they are shown. */
export const EXPLORE_LAYERS = ["all", "coaches", "venues", "clubs", "spots", "shops", "events"] as const;
export type ExploreLayer = (typeof EXPLORE_LAYERS)[number];

/** French URL value of each layer (`/carte?couche=…`). */
export const LAYER_PARAM: Record<Exclude<ExploreLayer, "all">, string> = {
  coaches: "coachs",
  venues: "salles",
  clubs: "clubs",
  spots: "street-workout",
  shops: "boutiques",
  events: "evenements",
};

/** `/carte?partenaires=1`: only partner places. */
export const PARTNERS_PARAM = "partenaires";

export function parseLayer(value: string | undefined): ExploreLayer {
  return EXPLORE_LAYERS.find((key) => key !== "all" && LAYER_PARAM[key] === value) ?? "all";
}

/** The layer a place belongs to, from its `venues.category`. */
export function placeLayer(category: string): Exclude<ExploreLayer, "all" | "coaches" | "events"> {
  if (category === "club") return "clubs";
  if (category === "street_workout") return "spots";
  if (category === "shop") return "shops";
  return "venues";
}

/** Link to the map with a layer, a discipline or a pin preselected. */
export function mapHref(options: { layer?: ExploreLayer; sport?: string | null; id?: string; partners?: boolean } = {}): string {
  const params = new URLSearchParams();
  if (options.layer && options.layer !== "all") params.set("couche", LAYER_PARAM[options.layer]);
  if (options.sport) params.set("sport", options.sport);
  if (options.partners) params.set(PARTNERS_PARAM, "1");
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

// ---------------------------------------------------------------- « À découvrir »

export type DiscoverReason = "partner" | "soon" | "near";

type Near = { id: string; distanceKm: number | null };

export type DiscoverItem<C, P, E> =
  | { id: string; type: "coach"; coach: C; reason: DiscoverReason }
  | { id: string; type: "place"; place: P; reason: DiscoverReason }
  | { id: string; type: "event"; event: E; reason: DiscoverReason };

const byDistance = (a: { distanceKm: number | null }, b: { distanceKm: number | null }) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity);

/**
 * What the map puts forward when nothing is selected: partner places first, then the
 * events that start soon, then whatever is nearest. Works on what the filters left.
 */
export function discoverRail<C extends Near, P extends Near & { partner: boolean }, E extends Near & { startsOn: string }>(input: {
  coaches: readonly C[];
  places: readonly P[];
  events: readonly E[];
  /** Today in Paris, YYYY-MM-DD. */
  today: string;
  limit?: number;
  /** An event starting within this many days counts as "soon". */
  soonDays?: number;
  maxPartners?: number;
  maxSoon?: number;
}): DiscoverItem<C, P, E>[] {
  const { coaches, places, events, today, limit = 16, soonDays = 14, maxPartners = 5, maxSoon = 3 } = input;

  const partners = places.filter((place) => place.partner).sort(byDistance).slice(0, maxPartners);
  const soon = events
    .filter((event) => {
      const days = daysUntil(event.startsOn, today);
      return days >= 0 && days <= soonDays;
    })
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn) || byDistance(a, b))
    .slice(0, maxSoon);

  const taken = new Set<string>([...partners.map((item) => item.id), ...soon.map((item) => item.id)]);
  const rest: { distanceKm: number | null; item: DiscoverItem<C, P, E> }[] = [
    ...coaches.map((coach) => ({ distanceKm: coach.distanceKm, item: { id: coach.id, type: "coach" as const, coach, reason: "near" as const } })),
    ...places.map((place) => ({ distanceKm: place.distanceKm, item: { id: place.id, type: "place" as const, place, reason: "near" as const } })),
    ...events.map((event) => ({ distanceKm: event.distanceKm, item: { id: event.id, type: "event" as const, event, reason: "near" as const } })),
  ]
    .filter((entry) => !taken.has(entry.item.id))
    .sort(byDistance);

  return [
    ...partners.map((place) => ({ id: place.id, type: "place" as const, place, reason: "partner" as const })),
    ...soon.map((event) => ({ id: event.id, type: "event" as const, event, reason: "soon" as const })),
    ...rest.map((entry) => entry.item),
  ].slice(0, limit);
}

/** Link to a turn-by-turn route in the visitor's maps app. Only for public addresses (never a coach). */
export function directionsHref(target: { lat: number; lng: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${target.lat.toFixed(6)},${target.lng.toFixed(6)}`;
}
