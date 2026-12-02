"use client";

import { MapView, type MapMarkerKind } from "@/components/map/map-view";
import { EVENT_KINDS, VENUE_CATEGORIES } from "@/lib/domain";
import { monogram as monogramOf, offerFlag } from "@/lib/explore";
import type { LatLng } from "@/lib/geo";

/** Small map showing an approximate area (a disc), never a precise address. */
export function AreaMap({ center, radiusKm, fallback, className }: { center: LatLng; radiusKm: number; fallback: string; className?: string }) {
  return <MapView center={center} zoom={11.5} radiusKm={radiusKm} cooperative fallback={fallback} className={className} />;
}

const ICON_KEYS: readonly string[] = [...VENUE_CATEGORIES, ...EVENT_KINDS];

/** Small map with a single pin, for a place or an event with a public location. */
export function PinMap({
  center,
  title,
  partner,
  kind = "venue",
  tone,
  category,
  brandInitials,
  offer,
  fallback,
  className,
}: {
  center: LatLng;
  title: string;
  /** A partner place: drawn as its monogram on a volt tile, like on the main map. */
  partner?: boolean;
  /** What the pin stands for: decides its shape. */
  kind?: Exclude<MapMarkerKind, "coach" | "town">;
  /** Colour key (a venue category, an event kind, or "partner" / "listed"). Defaults to the kind. */
  tone?: string;
  /** The place's category or the event's kind: decides the icon. Defaults to the tone when it names one. */
  category?: string;
  /** A partner's own monogram (`venues.brand_initials`). Defaults to the initials of the title. */
  brandInitials?: string | null;
  /** A partner's offer (`venues.partner_offer`): its figure is written on the pin's flag. */
  offer?: string | null;
  fallback: string;
  className?: string;
}) {
  const fallbackKey = kind === "venue" ? "gym" : kind === "event" ? "local" : kind;
  const icon = category ?? (tone && ICON_KEYS.includes(tone) ? tone : fallbackKey);
  return (
    <MapView
      center={center}
      zoom={14.5}
      markers={[
        {
          id: "pin",
          kind,
          lat: center.lat,
          lng: center.lng,
          label: "",
          title,
          partner,
          tone: tone ?? fallbackKey,
          icon,
          monogram: partner ? monogramOf(title, brandInitials) : undefined,
          offer: partner && Boolean(offer),
          flag: partner ? (offerFlag(offer) ?? undefined) : undefined,
        },
      ]}
      activeId="pin"
      cooperative
      fallback={fallback}
      className={className}
    />
  );
}
