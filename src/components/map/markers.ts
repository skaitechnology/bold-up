import { monogram, offerFlag } from "@/lib/explore";
import { formatPrice } from "@/lib/format";
import { intlLocale, type Locale } from "@/lib/i18n/config";
import { mediaUrl } from "@/lib/media";
import type { CoachCard, EventCard, VenueCard } from "@/lib/search";
import type { MapMarker } from "./map-view";

/**
 * What the map can show about a place beyond its card, when the page provides it
 * (the map page reads these columns itself; other maps simply do without).
 */
export type PlaceExtras = {
  /** `venues.partner_offer`, e.g. "−20 % sur l'abonnement". */
  partnerOffer: string | null;
  /** `venues.brand_initials`: the partner's monogram. */
  brandInitials: string | null;
  openingHours: string | null;
  phone: string | null;
  website: string | null;
  description: string | null;
};
export type MapPlace = VenueCard & Partial<PlaceExtras>;

export type CoachExtras = {
  /** `coach_profiles.accepting_bookings`: the coach currently takes requests. */
  acceptingBookings: boolean;
  /** Null when the coach hides it from the public profile. */
  bio: string | null;
  /** The coach chose « Prix sur demande ». */
  pricesHidden: boolean;
};
/** Fields of the shared coach card the map reads when they are there (so it keeps working whatever the card carries). */
type CoachCardOptions = {
  /** An administrator approved the coach's SAP document. */
  sapApproved: boolean;
  /** Sessions at the client's company. */
  atCompany: boolean;
};
export type MapCoach = CoachCard & Partial<CoachExtras> & Partial<CoachCardOptions>;

/** A coach as a map pin: their portrait in a volt ring, their starting price under it. */
export function coachMarker(coach: MapCoach, locale: Locale): MapMarker | null {
  if (coach.lat == null || coach.lng == null) return null;
  const sport = coach.sports[0];
  return {
    id: coach.id,
    kind: "coach",
    lat: coach.lat,
    lng: coach.lng,
    label: coach.minPriceCents != null && !coach.pricesHidden ? formatPrice(coach.minPriceCents, locale) : "",
    title: coach.displayName,
    tone: sport?.slug ?? "coach",
    icon: sport?.icon,
    photo: mediaUrl(coach.photoPath),
    live: coach.acceptingBookings === true,
  };
}

/** A gym, a studio, a shop, a club or a street workout spot. Partners get their monogram and their offer. */
export function placeMarker(venue: MapPlace): MapMarker {
  const kind = venue.category === "club" ? "club" : venue.category === "street_workout" ? "street_workout" : "venue";
  return {
    id: venue.id,
    kind,
    lat: venue.lat,
    lng: venue.lng,
    label: "",
    title: venue.name,
    tone: venue.partner ? "partner" : venue.category,
    icon: venue.category,
    partner: venue.partner,
    monogram: venue.partner ? monogram(venue.name, venue.brandInitials) : undefined,
    offer: venue.partner && Boolean(venue.partnerOffer),
    flag: venue.partner ? (offerFlag(venue.partnerOffer) ?? undefined) : undefined,
  };
}

/** "12 déc." from a YYYY-MM-DD key. Noon UTC keeps it on the same Paris day. */
export function shortDate(key: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));
}

/** An event: a dated marker. */
export function eventMarker(event: EventCard, locale: Locale): MapMarker {
  return {
    id: event.id,
    kind: "event",
    lat: event.lat,
    lng: event.lng,
    label: shortDate(event.startsOn, locale),
    title: event.name,
    tone: event.kind,
    icon: event.kind,
  };
}

export function buildMarkers(input: { coaches?: MapCoach[]; venues?: MapPlace[]; events?: EventCard[] }, locale: Locale): MapMarker[] {
  return [
    ...(input.venues ?? []).map(placeMarker),
    ...(input.events ?? []).map((event) => eventMarker(event, locale)),
    ...(input.coaches ?? []).map((coach) => coachMarker(coach, locale)).filter((marker): marker is MapMarker => marker !== null),
  ];
}
