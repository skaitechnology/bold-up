// The discovery page keeps its whole state in the URL, so a search can be shared,
// bookmarked and rendered on the server. This file is the single reader/writer of that URL.

import { findFamily } from "@/lib/disciplines";
import { LEVELS, type Level } from "@/lib/domain";
import { DEFAULT_PLACE, findCommune } from "@/lib/geo";
import { MONTHLY_BUDGET_MAX, RADIUS_OPTIONS, SESSION_BUDGET_MAX, languageKey, type CoachSort, type SessionPlace } from "@/lib/search";

export type SearchPlace = { name: string; lat: number; lng: number; isMe?: boolean };

/** When the coach should be available: today, on weekdays, or at the weekend. */
export type Availability = "today" | "week" | "weekend";

/** What the results are limited to. */
export const SEARCH_KINDS = ["all", "coaches", "places", "events"] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];
const KIND_PARAM: Record<string, SearchKind> = { coachs: "coaches", lieux: "places", evenements: "events" };

export type SearchState = {
  /** Keywords, as typed. */
  q: string;
  kind: SearchKind;
  /** One discipline (sports.slug). */
  sport: string | null;
  /** A discipline family (a tile of the search), when no single discipline is chosen inside it. */
  family: string | null;
  place: SearchPlace;
  radiusKm: number | null;
  /** Maximum price per session, in euros. */
  maxPrice: number | null;
  minPrice: number | null;
  /** Monthly package, in euros. */
  minMonthly: number | null;
  maxMonthly: number | null;
  specialty: string | null;
  level: Level | null;
  availability: Availability | null;
  location: SessionPlace | null;
  /** A spoken language, as a `languageKey` ("anglais"). */
  language: string | null;
  /** Only coaches whose SAP approval was validated. */
  sap: boolean;
  /** Only coaches with a qualification checked by the team. */
  diploma: boolean;
  /** Only coaches who offer a monthly package. */
  monthly: boolean;
  sort: CoachSort;
};

type RawParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export const DEFAULT_SEARCH_PLACE: SearchPlace = { name: DEFAULT_PLACE.name, lat: DEFAULT_PLACE.lat, lng: DEFAULT_PLACE.lng };

// URL values are French, like the rest of the public URLs.
const AVAILABILITY_PARAM: Record<string, Availability> = { aujourdhui: "today", semaine: "week", weekend: "weekend" };
const LOCATION_PARAM: Record<string, SessionPlace> = { domicile: "home", salle: "gym", exterieur: "outdoor", visio: "online", entreprise: "company" };
const reverse = <T extends string>(map: Record<string, T>, value: T) => Object.keys(map).find((key) => map[key] === value);

/** Reads the place (city or "around me") from the URL. Shared by every listing page. */
export function parsePlace(params: RawParams): SearchPlace {
  const lat = Number(first(params.lat));
  const lng = Number(first(params.lng));
  const name = first(params.ville)?.slice(0, 80);
  // Metropolitan France bounding box: anything else is ignored.
  if (Number.isFinite(lat) && Number.isFinite(lng) && lat > 41 && lat < 51.5 && lng > -5.5 && lng < 10) {
    return { name: name || DEFAULT_PLACE.name, lat, lng, isMe: first(params.moi) === "1" };
  }
  const commune = findCommune(name);
  return commune ? { name: commune.name, lat: commune.lat, lng: commune.lng } : DEFAULT_SEARCH_PLACE;
}

export function parseRadius(params: RawParams): number | null {
  const radius = Number(first(params.rayon));
  return (RADIUS_OPTIONS as readonly number[]).includes(radius) ? radius : null;
}

/** Writes the place and radius the way `parsePlace` / `parseRadius` read them. */
export function writePlace(params: URLSearchParams, place: SearchPlace | undefined, radiusKm?: number | null) {
  if (place && (place.isMe || place.name !== DEFAULT_PLACE.name)) {
    params.set("ville", place.name);
    params.set("lat", place.lat.toFixed(5));
    params.set("lng", place.lng.toFixed(5));
    if (place.isMe) params.set("moi", "1");
  }
  if (radiusKm) params.set("rayon", String(radiusKm));
}

/** A language as typed in the URL: letters, spaces, hyphens and apostrophes only, then normalised. */
function parseLanguage(value: string | undefined): string | null {
  if (!value || !/^[\p{L}][\p{L}\p{N} '’&/-]{1,59}$/u.test(value.trim())) return null;
  return languageKey(value);
}

export function parseSearchParams(params: RawParams): SearchState {
  const sport = first(params.sport)?.match(/^[a-z0-9-]{2,40}$/)?.[0] ?? null;
  const family = first(params.famille);
  const euros = (value: string | undefined, max: number) => {
    const amount = Number(value);
    return value && Number.isInteger(amount) && amount > 0 && amount < max ? amount : null;
  };
  const level = LEVELS.find((key) => key === first(params.niveau)) ?? null;
  return {
    q: first(params.q)?.trim().slice(0, 80) ?? "",
    kind: KIND_PARAM[first(params.type) ?? ""] ?? "all",
    sport,
    // a single discipline is more precise than its family: the family is then read from the sport
    family: sport ? null : (findFamily(family)?.key ?? null),
    place: parsePlace(params),
    radiusKm: parseRadius(params),
    maxPrice: euros(first(params.prix), SESSION_BUDGET_MAX),
    minPrice: euros(first(params.prix_min), SESSION_BUDGET_MAX + 1),
    minMonthly: euros(first(params.abo_min), MONTHLY_BUDGET_MAX + 1),
    maxMonthly: euros(first(params.abo), MONTHLY_BUDGET_MAX),
    specialty: parseLanguage(first(params.specialite)),
    level,
    availability: AVAILABILITY_PARAM[first(params.dispo) ?? ""] ?? null,
    location: LOCATION_PARAM[first(params.lieu) ?? ""] ?? null,
    language: parseLanguage(first(params.langue)),
    sap: first(params.sap) === "1",
    diploma: first(params.diplome) === "1",
    monthly: first(params.forfait) === "1",
    sort: first(params.tri) === "prix" ? "price" : "distance",
  };
}

export function buildSearchUrl(state: Partial<SearchState>, base = "/recherche"): string {
  const params = new URLSearchParams();
  if (state.q?.trim()) params.set("q", state.q.trim());
  if (state.kind && state.kind !== "all") params.set("type", reverse(KIND_PARAM, state.kind)!);
  if (state.sport) params.set("sport", state.sport);
  else if (state.family) params.set("famille", state.family);
  writePlace(params, state.place, state.radiusKm);
  if (state.maxPrice) params.set("prix", String(state.maxPrice));
  if (state.minPrice) params.set("prix_min", String(state.minPrice));
  if (state.minMonthly) params.set("abo_min", String(state.minMonthly));
  if (state.maxMonthly) params.set("abo", String(state.maxMonthly));
  if (state.specialty) params.set("specialite", languageKey(state.specialty));
  if (state.level) params.set("niveau", state.level);
  if (state.availability) params.set("dispo", reverse(AVAILABILITY_PARAM, state.availability)!);
  if (state.location) params.set("lieu", reverse(LOCATION_PARAM, state.location)!);
  if (state.language) params.set("langue", languageKey(state.language));
  if (state.sap) params.set("sap", "1");
  if (state.diploma) params.set("diplome", "1");
  if (state.monthly) params.set("forfait", "1");
  if (state.sort === "price") params.set("tri", "prix");
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

/** How many of the advanced filters (everything but the discipline and the place) are set. */
export function countActiveFilters(state: SearchState): number {
  return (
    (state.radiusKm ? 1 : 0) +
    (state.maxPrice || state.minPrice ? 1 : 0) +
    (state.maxMonthly || state.minMonthly ? 1 : 0) +
    (state.specialty ? 1 : 0) +
    (state.level ? 1 : 0) +
    (state.availability ? 1 : 0) +
    (state.location ? 1 : 0) +
    (state.language ? 1 : 0) +
    (state.sap ? 1 : 0) +
    (state.diploma ? 1 : 0) +
    (state.monthly ? 1 : 0) +
    (state.sort === "price" ? 1 : 0)
  );
}

/** ISO weekdays (1 = Monday) matching an availability filter, given today's weekday. */
export function availabilityWeekdays(availability: Availability | null, todayWeekday: number): number[] | null {
  if (availability === "today") return [todayWeekday];
  if (availability === "week") return [1, 2, 3, 4, 5];
  if (availability === "weekend") return [6, 7];
  return null;
}
