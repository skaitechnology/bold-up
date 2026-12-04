"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { clsx } from "clsx";
import { CalendarDays, Gift } from "lucide-react";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { EventIcon, PlaceIcon } from "@/components/brand/kind-icon";
import { SportIcon } from "@/components/brand/sport-icon";
import { MAP_STYLE_URL } from "@/lib/env";
import { monogram } from "@/lib/explore";
import { initials } from "@/lib/format";
import { isInside, outsideMask, type BBox, type CommuneGeometry } from "@/lib/communes";
import { distanceKm, type LatLng } from "@/lib/geo";
import { currentTheme, THEME_EVENT } from "@/lib/theme";
import { centroid, clusterPoints, composition, nodeId, planTransitions, spread } from "./cluster";
import { applyMapTheme, buildingLayers, mapOverlay, showBuildings, showTownLabels } from "./map-theme";

export type MapMarkerKind = "coach" | "venue" | "club" | "street_workout" | "event" | "town" | "area";

export type MapMarker = {
  id: string;
  kind: MapMarkerKind;
  lat: number;
  lng: number;
  /** Short text on the pin: a price for coaches, a date for events. */
  label: string;
  title: string;
  /** A partner place: drawn as a branded volt tile instead of a small grey dot. */
  partner?: boolean;
  /** Colour key kept on the pin as `data-tone` (sport slug, venue category, event kind). */
  tone?: string;
  /** Coach portrait. Without one, the pin shows initials. */
  photo?: string | null;
  /** Icon key: a sport icon for coaches, a venue category, an event kind. */
  icon?: string;
  /** Partner monogram, one to three letters. Defaults to the initials of the title. */
  monogram?: string;
  /** The partner has an offer… */
  offer?: boolean;
  /** …and this is its figure, written on the marker's flag ("−20 %"). Without it the flag shows a gift. */
  flag?: string;
  /** A coach who currently accepts requests (real data): the ring pulses softly. */
  live?: boolean;
  /** A town: how many places it holds. */
  count?: number;
  /** Accessible name, when it says more than the title. */
  description?: string;
};

type Padding = { top: number; bottom: number; left: number; right: number };

/** What a parent can ask the map to do (its own buttons, placed where it likes). */
export type MapApi = { zoomBy: (delta: number) => void; fitAll: () => void; flyTo: (target: LatLng, minZoom?: number) => void };

/** The area the camera frames. Changing `key` moves the camera there (and lays the map flat again). */
export type MapFrame = {
  key: string;
  box: BBox;
  maxZoom?: number;
  /** The visitor is already there: the camera stays, only the way out (zooming out) is set. */
  hold?: boolean;
};
/** A town's real border: what is outside it is dimmed. */
export type MapBoundary = { code: string; geometry: CommuneGeometry; credit: string };
/** One area that can be chosen on the map (a département, a town): its real outline. */
export type MapArea = { code: string; name: string; lat: number; lng: number; geometry: CommuneGeometry; /** Labels that collide are dropped in this order (larger first). */ rank?: number };
/**
 * Areas drawn as thin outlines that light up under the pointer and are chosen with a tap.
 * `labels`: their names are written by the map itself (hundreds of towns stay fluid); without it
 * the parent writes its own labels as `area` markers.
 */
export type MapAreas = { key: string; items: MapArea[]; labels: boolean; credit: string };

type Props = {
  center: LatLng;
  zoom?: number;
  markers?: MapMarker[];
  activeId?: string | null;
  onSelect?: (id: string | null) => void;
  /** The visitor's own position, shown as a dot (only ever rendered locally). */
  me?: LatLng | null;
  /** Draws a soft disc around the center, e.g. a coach's approximate service area. */
  radiusKm?: number | null;
  /** Changing this value re-frames the map around the markers. */
  fitKey?: string;
  /** When framing, leave out markers farther than this from the center (a far-away one would shrink everything). */
  fitRadiusKm?: number;
  /** Bump to fly back to `center`. */
  recenterSignal?: number;
  /** Page-friendly gestures: two fingers / ctrl to zoom, so the page keeps scrolling. */
  cooperative?: boolean;
  /**
   * Groups pins that would overlap into a counted bubble that splits as you zoom in.
   * "places" leaves coaches out of it: every coach of a result list keeps their own pin.
   */
  cluster?: boolean | "places";
  /** MapLibre's own zoom buttons (top right). Turn off when the parent draws its own. */
  controls?: boolean;
  /** Filled with the map's actions once it is ready. */
  apiRef?: { current: MapApi | null };
  /** Flies to a pin when it is tapped. */
  focusOnSelect?: boolean;
  /** Flies to this marker. Change `nonce` to fly again to the same one. */
  focus?: { id: string; nonce: number } | null;
  /** Tilts the camera and raises the buildings. Leave undefined for a map that stays flat. */
  pitched?: boolean;
  /** Frames an area, then lets the parent know when the visitor zooms out of it. */
  frame?: MapFrame | null;
  onLeaveFrame?: () => void;
  boundary?: MapBoundary | null;
  areas?: MapAreas | null;
  onAreaSelect?: (code: string) => void;
  /** Hides the base map's own town names (the parent draws its town markers instead). */
  hideTownLabels?: boolean;
  /** The camera came to rest. `user`: moved by the visitor, not by a button or a selection. */
  onRest?: (view: LatLng & { zoom: number; user: boolean }) => void;
  minZoom?: number;
  /** Room taken by overlays (search bar, sheet), kept clear when framing and flying. */
  padding?: Partial<Padding>;
  /** Accessible name of a cluster bubble. */
  clusterLabel?: (count: number) => string;
  /** The same for a bubble standing for several towns. */
  townGroupLabel?: (count: number) => string;
  fallback: string;
  className?: string;
};

function circlePolygon(center: LatLng, radiusKm: number, steps = 72) {
  const coordinates: [number, number][] = [];
  const latRad = (center.lat * Math.PI) / 180;
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    const dLat = (radiusKm / 110.574) * Math.cos(angle);
    const dLng = (radiusKm / (111.32 * Math.cos(latRad))) * Math.sin(angle);
    coordinates.push([center.lng + dLng, center.lat + dLat]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [coordinates] } };
}

// ---------------------------------------------------------------- clustering

/** What is drawn at one spot: a single pin, or a bubble standing for several. */
type Node = { id: string; lat: number; lng: number; items: MapMarker[]; element: HTMLDivElement; /** Set while it animates away. */ leavingUntil?: number };

/** From this zoom on every pin is shown on its own. */
const CLUSTER_MAX_ZOOM = 15.2;
/** How long a pin that merges or is filtered out stays drawn, to play its exit. */
const LEAVE_MS = 240;

/** People merge with people, partners with partners, everything else together: a portrait or a partner is never swallowed by a count of places. */
type Family = "people" | "partner" | "place" | "town";
const isPartnerPlace = (marker: MapMarker) => Boolean(marker.partner) && marker.kind !== "coach" && marker.kind !== "event" && marker.kind !== "town";
const familyOf = (marker: MapMarker): Family => (marker.kind === "coach" ? "people" : marker.kind === "town" || marker.kind === "area" ? "town" : isPartnerPlace(marker) ? "partner" : "place");

/** What a bubble of places is made of, most notable first. */
const MIX_ORDER = ["event", "club", "street_workout", "venue", "shop"] as const;
type Mix = (typeof MIX_ORDER)[number];
const mixOf = (marker: MapMarker): Mix => (marker.kind === "venue" ? (marker.icon === "shop" ? "shop" : "venue") : marker.kind === "coach" || marker.kind === "town" || marker.kind === "area" ? "venue" : marker.kind);

function groupMarkers(map: MapLibreMap, markers: MapMarker[], activeId: string | null | undefined, enabled: boolean | "places"): MapMarker[][] {
  if (!enabled || map.getZoom() >= CLUSTER_MAX_ZOOM) return markers.map((marker) => [marker]);
  return clusterPoints(
    markers.map((marker) => {
      const point = map.project([marker.lng, marker.lat]);
      const family = familyOf(marker);
      return { item: marker, x: point.x, y: point.y, family, alone: marker.id === activeId || marker.kind === "area" || (family === "people" && enabled === "places") };
    }),
  );
}

/** Everything about a marker that changes how it is drawn. */
const markerSignature = (marker: MapMarker) =>
  `${marker.id}@${marker.lat},${marker.lng}:${marker.kind}:${marker.label}:${marker.tone ?? ""}:${marker.icon ?? ""}:${marker.photo ?? ""}:${marker.partner ? 1 : 0}:${marker.monogram ?? ""}:${marker.flag ?? ""}:${marker.offer ? 1 : 0}:${marker.live ? 1 : 0}:${marker.count ?? ""}:${marker.title}`;
const nodeSignature = (node: Node) => `${node.id}@${node.lat},${node.lng}${node.leavingUntil ? "~" : ""}>${node.items.map(markerSignature).join("+")}`;
const NO_MARKERS: MapMarker[] = [];
const CREDIT =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';

/** Where the picture of a pin sits inside its element (pins with a caption are anchored on the picture, not on the whole block). */
const PICTURE_CENTER = { coach: 25, partner: 20, town: 20 } as const;

function anchorOf(items: MapMarker[]): { anchor: "top" | "center"; offset: [number, number] } {
  const first = items[0]!;
  if (first.kind === "town") return { anchor: "top", offset: [0, -PICTURE_CENTER.town] };
  if (first.kind === "area") return { anchor: "center", offset: [0, 0] };
  if (items.length > 1) return { anchor: "center", offset: [0, 0] };
  if (first.kind === "coach") return { anchor: "top", offset: [0, -PICTURE_CENTER.coach] };
  if (isPartnerPlace(first)) return { anchor: "top", offset: [0, -PICTURE_CENTER.partner] };
  return { anchor: "center", offset: [0, 0] };
}

/** Half the room a pin or a bubble needs on screen, used to nudge apart those that would cover each other. */
function roomOf(items: MapMarker[]): number {
  const first = items[0]!;
  if (first.kind === "town") return 32;
  if (items.length > 1) return familyOf(first) === "place" ? 27 : 30;
  if (first.kind === "coach") return 29;
  if (isPartnerPlace(first)) return 25;
  if (first.kind === "event") return 30; // a dated label is wide
  return 15;
}

/** Zoom bands the stylesheet reacts to (partner names appear when the map is close enough). */
const zoomBand = (zoom: number) => (zoom >= 13.3 ? "near" : zoom >= 11.5 ? "mid" : "far");

// ---------------------------------------------------------------- pins

function Pin({ item, active, onClick }: { item: MapMarker; active: boolean; onClick: () => void }) {
  const category = item.icon ?? (item.kind === "venue" ? "gym" : item.kind);
  const partner = isPartnerPlace(item);
  if (item.kind === "area") {
    return (
      <button type="button" className="bu-area" data-testid="area-marker" data-area={item.label} aria-label={item.description ?? item.title} title={item.title} onClick={onClick}>
        {item.label}
      </button>
    );
  }
  if (item.kind === "town") {
    return (
      <button type="button" className="bu-town" data-testid="town-marker" data-town={item.title} aria-label={item.description ?? item.title} onClick={onClick}>
        <span className="bu-town-count">{item.count ?? 0}</span>
        <span className="bu-town-name">{item.title}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      className="bu-pin"
      data-kind={item.kind}
      data-tone={item.tone ?? (partner ? "partner" : item.kind === "venue" ? "gym" : item.kind)}
      data-active={active ? "true" : "false"}
      data-partner={item.partner ? "true" : undefined}
      data-live={item.kind === "coach" && item.live ? "true" : undefined}
      data-testid={`pin-${item.kind}`}
      aria-label={item.title}
      aria-pressed={active}
      title={item.title}
      onClick={onClick}
    >
      <span className="bu-pin-body">
        {item.kind === "coach" ? (
          <>
            <span className="bu-pin-avatar">
              {item.photo ? <img src={item.photo} alt="" draggable={false} /> : <span className="bu-pin-initials">{initials(item.title)}</span>}
              {item.icon ? (
                <span className="bu-pin-badge">
                  <SportIcon icon={item.icon} size={11} />
                </span>
              ) : null}
            </span>
            {item.label ? <span className="bu-pin-label">{item.label}</span> : null}
          </>
        ) : item.kind === "event" ? (
          <span className="bu-pin-date">
            <EventIcon kind={item.icon ?? "local"} size={14} />
            {item.label ? <span className="bu-pin-label">{item.label}</span> : null}
          </span>
        ) : partner ? (
          <>
            <span className="bu-pin-brand">
              <span className="bu-pin-monogram" data-long={(item.monogram ?? "").length > 2 ? "true" : undefined}>
                {item.monogram || monogram(item.title)}
              </span>
              <span className="bu-pin-kind">
                <PlaceIcon category={category} size={10} />
              </span>
              {item.flag || item.offer ? <span className="bu-pin-flag">{item.flag ?? <Gift size={11} aria-hidden />}</span> : null}
            </span>
            <span className="bu-pin-name">{item.title}</span>
          </>
        ) : (
          <span className="bu-pin-dot">
            <PlaceIcon category={category} size={item.kind === "venue" ? 13 : 15} />
          </span>
        )}
      </span>
    </button>
  );
}

/** The ring of a bubble shows what it holds: one slice per kind of pin, with a hairline between slices. */
function mixRing(items: MapMarker[]): string {
  const slices = composition(items.map(mixOf), MIX_ORDER);
  if (slices.length === 1) return `var(--mix-${slices[0]!.kind})`;
  const gap = 1.4;
  const stops = slices.flatMap((slice) => [`var(--mix-${slice.kind}) ${slice.from}% ${slice.to - gap}%`, `transparent ${slice.to - gap}% ${slice.to}%`]);
  return `conic-gradient(${stops.join(", ")})`;
}

function Cluster({ items, label, onClick }: { items: MapMarker[]; label: string; onClick: () => void }) {
  const family = familyOf(items[0]!);
  const shared = { type: "button" as const, className: "bu-cluster", "data-family": family, "aria-label": label, title: label, "data-testid": "pin-cluster", onClick };

  // towns too close to stand apart from this far: how many places they hold together
  if (family === "town") {
    return (
      <button type="button" className="bu-town" data-group="true" data-testid="town-group" aria-label={label} title={label} onClick={onClick}>
        <span className="bu-town-count">{items.reduce((sum, item) => sum + (item.count ?? 0), 0)}</span>
        <span className="bu-town-name">
          {items[0]!.title} +{items.length - 1}
        </span>
      </button>
    );
  }
  // people: a face in front, another behind it, and how many they are
  if (family === "people") {
    const [front, behind] = items;
    const face = (item: MapMarker, back?: boolean) =>
      item.photo ? (
        <img src={item.photo} alt="" draggable={false} className="bu-cluster-face" data-back={back ? "true" : undefined} />
      ) : (
        <span className="bu-cluster-face" data-back={back ? "true" : undefined}>
          {initials(item.title)}
        </span>
      );
    return (
      <button {...shared}>
        {behind ? face(behind, true) : null}
        {face(front!)}
        <span className="bu-cluster-count">{items.length}</span>
      </button>
    );
  }
  // partners: a monogram in front, the next tile behind it
  if (family === "partner") {
    const [front, behind] = items;
    return (
      <button {...shared}>
        {behind ? (
          <span className="bu-cluster-brand" data-back="true">
            {behind.monogram || monogram(behind.title)}
          </span>
        ) : null}
        <span className="bu-cluster-brand">{front!.monogram || monogram(front!.title)}</span>
        <span className="bu-cluster-count">{items.length}</span>
      </button>
    );
  }
  // places and events: a count, a ring cut by kind, and the icons of what is inside
  const kinds = composition(items.map(mixOf), MIX_ORDER).slice(0, 3);
  const style = { "--size": `${Math.min(62, 46 + items.length * 1.6)}px`, "--ring": mixRing(items) } as CSSProperties;
  return (
    <button {...shared} style={style}>
      <span className="bu-cluster-core">
        <span className="bu-cluster-count">{items.length}</span>
        <span className="bu-cluster-mix" aria-hidden>
          {kinds.map((slice) => (slice.kind === "event" ? <CalendarDays key={slice.kind} size={10} /> : <PlaceIcon key={slice.kind} category={slice.kind === "venue" ? "gym" : slice.kind} size={10} />))}
        </span>
      </span>
    </button>
  );
}

// ---------------------------------------------------------------- map

/**
 * The live map (MapLibre GL + OpenStreetMap data served by OpenFreeMap), in BoldUP's own
 * colours and in both themes. Pins are real DOM elements rendered by React: coach portraits in a volt ring,
 * partner places as branded volt tiles, everything else small and grey, events as dated
 * labels. Pins that would overlap merge into bubbles that visibly split and merge as the
 * camera moves in and out.
 */
export function MapView({
  center,
  zoom = 12.5,
  markers = NO_MARKERS,
  activeId,
  onSelect,
  me,
  radiusKm,
  fitKey,
  fitRadiusKm,
  recenterSignal,
  cooperative,
  cluster = true,
  controls = true,
  apiRef,
  focusOnSelect,
  focus,
  pitched,
  frame,
  onLeaveFrame,
  boundary,
  areas,
  onAreaSelect,
  hideTownLabels,
  onRest,
  minZoom = 8,
  padding,
  clusterLabel,
  townGroupLabel,
  fallback,
  className,
}: Props) {
  const { lat: centerLat, lng: centerLng } = center;
  const rootRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);
  const pinsRef = useRef(new Map<string, { marker: Marker; element: HTMLDivElement }>());
  const meRef = useRef<Marker | null>(null);
  const nodesRef = useRef<Node[]>([]);
  const pruneTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The pin just tapped: the camera flies to it once the parent has made it the active one. */
  const pendingFocus = useRef<string | null>(null);
  const framedOnce = useRef(false);
  /** True while the camera moves because the app asked for it. */
  const scripted = useRef(false);
  /** The last camera move already settled the tilt: the tilt effect has nothing to do. */
  const tiltDone = useRef(false);
  /** Zoom at which the framed area fills the screen. */
  const frameZoom = useRef<number | null>(null);
  const live = useRef({ onSelect, markers, activeId, cluster, padding, pitched, onLeaveFrame, onRest, onAreaSelect });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [nodes, setNodes] = useState<Node[]>([]);

  useEffect(() => {
    live.current = { onSelect, markers, activeId, cluster, padding, pitched, onLeaveFrame, onRest, onAreaSelect };
  });

  const framePadding = useCallback((): Padding => {
    const extra = live.current.padding ?? {};
    return { top: 70 + (extra.top ?? 0), bottom: 70 + (extra.bottom ?? 0), left: 60 + (extra.left ?? 0), right: 60 + (extra.right ?? 0) };
  }, []);

  /** Moves the camera on the app's behalf. Reduced motion is respected: MapLibre then jumps instead of flying. */
  const drive = useCallback((move: (map: MapLibreMap) => void) => {
    const map = mapRef.current;
    if (!map) return;
    scripted.current = true;
    move(map);
    scripted.current = map.isMoving();
  }, []);

  const commit = useCallback((next: Node[]) => {
    const current = nodesRef.current;
    // Same pins at the same spots: keep the current ones, so nothing re-renders (or loops).
    if (current.length === next.length && current.every((node, index) => nodeSignature(node) === nodeSignature(next[index]!))) return;
    nodesRef.current = next;
    setNodes(next);
  }, []);

  /** Takes away the pins whose exit has played (and checks again while some are still on their way out). */
  const armPrune = useCallback(
    (delay: number) => {
      if (pruneTimer.current) return;
      pruneTimer.current = setTimeout(function run() {
        pruneTimer.current = null;
        const now = performance.now();
        const kept = nodesRef.current.filter((node) => !node.leavingUntil || node.leavingUntil > now);
        commit(kept);
        if (kept.some((node) => node.leavingUntil)) pruneTimer.current = setTimeout(run, 60);
      }, delay);
    },
    [commit],
  );

  /** Works out which pins and bubbles to draw at the current zoom, places them, and says how each change is animated. */
  const layout = useCallback(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib) return;
    const store = pinsRef.current;
    const now = performance.now();
    const shown = nodesRef.current;
    const staying = shown.filter((node) => !node.leavingUntil);
    const groups = groupMarkers(map, live.current.markers, live.current.activeId, live.current.cluster).map((items) => ({
      id: nodeId(items.map((item) => item.id)),
      items,
      ...(items.length === 1 ? { lat: items[0]!.lat, lng: items[0]!.lng } : centroid(items)),
    }));
    const toRef = (node: { id: string; items: MapMarker[] }) => ({ id: node.id, members: node.items.map((item) => item.id) });
    const plan = planTransitions(staying.map(toRef), groups.map(toRef));
    const before = new Map(staying.map((node) => [node.id, node]));
    const after = new Map(groups.map((group) => [group.id, group]));
    const screen = (point: LatLng) => map.project([point.lng, point.lat]);
    // pins of different families that would cover each other step aside by a few pixels
    // (not once the map is close enough for every pin to stand at its exact spot)
    const clustering = Boolean(live.current.cluster) && map.getZoom() < CLUSTER_MAX_ZOOM;
    // town names are wider than tall: they are spread in a narrowed space, so names clear each other
    const allTowns = groups.length > 0 && groups.every((group) => group.items[0]!.kind === "town");
    const narrow = allTowns ? 0.56 : 1;
    const shifts = clustering
      ? spread(
          groups.map((group) => {
            const point = screen(group);
            return { x: point.x * narrow, y: point.y, radius: roomOf(group.items), fixed: group.items.length === 1 && group.items[0]!.id === live.current.activeId };
          }),
          allTowns ? 38 : undefined,
          allTowns ? 24 : undefined,
        ).map((shift) => ({ dx: shift.dx / narrow, dy: shift.dy }))
      : null;
    let fresh = 0;

    const next: Node[] = groups.map((group, index) => {
      const base = anchorOf(group.items);
      const shift = shifts?.[index];
      const offset: [number, number] = shift ? [base.offset[0] + Math.round(shift.dx), base.offset[1] + Math.round(shift.dy)] : base.offset;
      let entry = store.get(group.id);
      if (!entry) {
        const element = document.createElement("div");
        const origin = before.get(plan.enterFrom[group.id] ?? "");
        if (origin) {
          // a bubble opens: this pin comes out of where the bubble was
          const from = screen(origin);
          const to = screen(group);
          element.dataset.enter = "split";
          element.style.setProperty("--dx", `${Math.round(from.x - to.x)}px`);
          element.style.setProperty("--dy", `${Math.round(from.y - to.y)}px`);
        } else {
          // a plain arrival: pins drop in one after another
          element.style.setProperty("--i", String(Math.min(fresh++, 14)));
        }
        const marker = new lib.Marker({ element, anchor: base.anchor, offset }).setLngLat([group.lng, group.lat]).addTo(map);
        entry = { marker, element };
        store.set(group.id, entry);
      } else {
        entry.marker.setLngLat([group.lng, group.lat]);
        const current = entry.marker.getOffset();
        if (current.x !== offset[0] || current.y !== offset[1]) entry.marker.setOffset(offset);
        if (entry.element.dataset.leaving) {
          // it was on its way out and is wanted again
          delete entry.element.dataset.leaving;
          delete entry.element.dataset.enter;
        }
      }
      return { id: group.id, lat: group.lat, lng: group.lng, items: group.items, element: entry.element };
    });

    // what is no longer drawn plays its exit before it is removed
    const leaving: Node[] = [];
    for (const node of shown) {
      if (after.has(node.id)) continue;
      if (node.leavingUntil) {
        if (node.leavingUntil > now) leaving.push(node);
        continue;
      }
      const element = store.get(node.id)?.element;
      const target = after.get(plan.leaveTo[node.id] ?? "");
      if (element && target) {
        // bubbles merge: this pin travels into the new one
        const from = screen(node);
        const to = screen(target);
        element.style.setProperty("--dx", `${Math.round(to.x - from.x)}px`);
        element.style.setProperty("--dy", `${Math.round(to.y - from.y)}px`);
        element.dataset.leaving = "merge";
      } else if (element) {
        element.dataset.leaving = "out";
      }
      leaving.push({ ...node, leavingUntil: now + LEAVE_MS });
    }

    commit([...next, ...leaving]);
    if (leaving.length) armPrune(LEAVE_MS + 20);
  }, [commit, armPrune]);

  // ---- create the map once
  useEffect(() => {
    let cancelled = false;
    let frame = 0;
    const store = pinsRef.current;

    (async () => {
      try {
        const lib = await import("maplibre-gl");
        if (cancelled || !containerRef.current) return;
        libRef.current = lib;
        const map = new lib.Map({
          container: containerRef.current,
          center: [center.lng, center.lat],
          zoom,
          minZoom,
          maxZoom: 18.5,
          // beyond twice, more pixels only cost battery
          pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
          attributionControl: { compact: true },
          cooperativeGestures: cooperative,
          dragRotate: false,
          pitchWithRotate: false,
        });
        // OpenFreeMap words its credit in English: same credit, names only, for every language
        map.setStyle(MAP_STYLE_URL, {
          transformStyle: (_previous, next) => ({
            ...next,
            sources: Object.fromEntries(
              Object.entries(next.sources).map(([id, source]) => [id, source.type === "vector" && source.url?.includes("openfreemap") ? { ...source, attribution: CREDIT } : source]),
            ),
          }),
        });
        map.touchZoomRotate.disableRotation();
        if (controls) map.addControl(new lib.NavigationControl({ showCompass: false }), "top-right");
        const band = () => {
          if (rootRef.current) rootRef.current.dataset.zoom = zoomBand(map.getZoom());
        };
        map.on("load", () => {
          if (cancelled) return;
          applyMapTheme(map, currentTheme());
          if (pitched !== undefined) showBuildings(map, false);
          band();
          // on a small screen the credits fold into their (i) button after a moment
          if (window.innerWidth < 768) setTimeout(() => containerRef.current?.querySelector(".maplibregl-ctrl-attrib.maplibregl-compact-show")?.classList.remove("maplibregl-compact-show"), 5000);
          setReady(true);
        });
        // pins regroup while zooming, once per frame: bubbles split and merge as the camera
        // moves, not after it has stopped. Panning never changes which pins overlap.
        map.on("zoom", () => {
          band();
          // the visitor zooms out of the framed town: back to the towns
          const limit = frameZoom.current;
          if (!scripted.current && limit !== null && map.getZoom() < limit - 0.9) {
            frameZoom.current = null;
            live.current.onLeaveFrame?.();
          }
          if (frame) return;
          frame = requestAnimationFrame(() => {
            frame = 0;
            layout();
          });
        });
        map.on("moveend", () => {
          const user = !scripted.current;
          scripted.current = false;
          const at = map.getCenter();
          live.current.onRest?.({ lat: at.lat, lng: at.lng, zoom: map.getZoom(), user });
        });
        map.on("click", (event) => {
          const target = event.originalEvent?.target;
          if (target instanceof Element && target.closest(".maplibregl-marker")) return;
          live.current.onSelect?.(null);
        });
        map.on("error", (event) => {
          // A style that cannot be fetched leaves an empty canvas: show the fallback instead.
          if (!map.isStyleLoaded() && /style|fetch|network/i.test(String(event.error?.message ?? ""))) setFailed(true);
        });
        mapRef.current = map;
      } catch {
        setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      if (pruneTimer.current) clearTimeout(pruneTimer.current);
      pruneTimer.current = null;
      store.forEach(({ marker }) => marker.remove());
      store.clear();
      nodesRef.current = [];
      meRef.current?.remove();
      meRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      // if the effect runs again on the same instance (hot reload), start clean with the new map
      setNodes([]);
      setReady(false);
    };
    // The map is created once; later prop changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- pins: lay out again whenever what is drawn changes. Compared by content, not by
  // array identity: parents often build the list inline, a new array on every render.
  const markersKey = markers.map(markerSignature).join("|");
  useEffect(() => {
    if (ready) layout();
  }, [markersKey, activeId, cluster, ready, layout]);

  // ---- take away the pins that are no longer drawn (after React has left them)
  useEffect(() => {
    const wanted = new Set(nodes.map((node) => node.id));
    for (const [id, entry] of pinsRef.current) {
      if (!wanted.has(id)) {
        entry.marker.remove();
        pinsRef.current.delete(id);
      }
    }
  }, [nodes]);

  const flyTo = useCallback(
    (target: LatLng, minZoom = 13.6) => {
      const extra = live.current.padding ?? {};
      const tilted = live.current.pitched;
      if (tilted !== undefined) tiltDone.current = true;
      drive((map) => {
        if (tilted) showBuildings(map, true);
        map.flyTo({
          center: [target.lng, target.lat],
          zoom: Math.max(map.getZoom(), tilted ? 16.6 : minZoom),
          offset: [((extra.left ?? 0) - (extra.right ?? 0)) / 2, ((extra.top ?? 0) - (extra.bottom ?? 0)) / 2],
          ...(tilted ? { pitch: 56, bearing: -18, duration: 2100, curve: 1.3 } : { duration: 900, curve: 1.35 }),
        });
      });
    },
    [drive],
  );

  const selectPin = (item: MapMarker) => {
    if (focusOnSelect) {
      // tapped again while already selected: nothing will change upstream, fly now
      if (activeId === item.id) flyTo(item);
      else pendingFocus.current = item.id;
    }
    onSelect?.(item.id);
  };

  // ---- fly to the pin that was just tapped, once the parent has selected it: by then the
  // room taken by its sheet (`padding`) is known, so the pin lands in the part left free
  useEffect(() => {
    if (!ready || !activeId || pendingFocus.current !== activeId) return;
    pendingFocus.current = null;
    const target = live.current.markers.find((marker) => marker.id === activeId);
    if (target) flyTo(target);
  }, [activeId, ready, flyTo]);

  /** A bubble opens up: the camera moves in until its pins come apart. */
  const openCluster = (items: MapMarker[]) => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!map || !lib) return;
    const first = items[0]!;
    const bounds = new lib.LngLatBounds([first.lng, first.lat], [first.lng, first.lat]);
    for (const item of items) bounds.extend([item.lng, item.lat]);
    // opening a group of towns is a move of the visitor's: it must not count as one of the app's
    map.fitBounds(bounds, { padding: framePadding(), maxZoom: first.kind === "town" ? 12.5 : Math.min(16.5, Math.max(CLUSTER_MAX_ZOOM + 0.3, map.getZoom() + 2.5)), duration: 750 });
  };

  // ---- actions offered to the parent
  useEffect(() => {
    if (!apiRef || !ready) return;
    apiRef.current = {
      zoomBy: (delta) => mapRef.current?.easeTo({ zoom: mapRef.current.getZoom() + delta, duration: 350 }),
      fitAll: () => {
        const map = mapRef.current;
        const lib = libRef.current;
        const all = live.current.markers;
        if (!map || !lib || all.length === 0) return;
        const bounds = new lib.LngLatBounds([all[0]!.lng, all[0]!.lat], [all[0]!.lng, all[0]!.lat]);
        for (const marker of all) bounds.extend([marker.lng, marker.lat]);
        drive(() => map.fitBounds(bounds, { padding: framePadding(), maxZoom: 14.5, duration: 800 }));
      },
      flyTo,
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, ready, framePadding, flyTo, drive]);

  // ---- frame an area (a town, or all of them), flat
  const frameKey = frame?.key;
  const frameNow = useRef(frame);
  useEffect(() => {
    frameNow.current = frame;
  });
  useEffect(() => {
    const target = frameNow.current;
    if (!ready || !target) {
      frameZoom.current = null;
      return;
    }
    const [west, south, east, north] = target.box;
    const bounds: [[number, number], [number, number]] = [
      [west, south],
      [east, north],
    ];
    const options = { padding: framePadding(), maxZoom: target.maxZoom ?? 15, pitch: 0, bearing: 0 };
    if (target.hold) {
      frameZoom.current = mapRef.current?.cameraForBounds(bounds, { padding: options.padding, maxZoom: options.maxZoom })?.zoom ?? null;
      return;
    }
    const first = !framedOnce.current;
    framedOnce.current = true;
    tiltDone.current = true;
    drive((map) => {
      frameZoom.current = map.cameraForBounds(bounds, { padding: options.padding, maxZoom: options.maxZoom })?.zoom ?? null;
      map.fitBounds(bounds, { ...options, duration: first ? 0 : 1300, curve: 1.25 });
    });
  }, [frameKey, ready, framePadding, drive]);

  // ---- fly to a marker chosen outside the map (a card in a list), or to the selected place
  const focusId = focus?.id;
  const focusNonce = focus?.nonce;
  useEffect(() => {
    if (!ready || !focusId) return;
    const target = live.current.markers.find((marker) => marker.id === focusId);
    if (target) flyTo(target);
  }, [focusId, focusNonce, ready, flyTo]);

  // ---- tilt
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || pitched === undefined) return;
    showBuildings(map, pitched);
    // in relief the view can be turned with two fingers or the right mouse button
    if (pitched) {
      map.dragRotate.enable();
      map.touchZoomRotate.enableRotation();
    } else {
      map.dragRotate.disable();
      map.touchZoomRotate.disableRotation();
    }
    if (tiltDone.current) return;
    drive(() => map.easeTo({ pitch: pitched ? 56 : 0, bearing: pitched ? -18 : 0, zoom: pitched ? Math.max(map.getZoom(), 15) : map.getZoom(), duration: 900 }));
  }, [pitched, ready, drive]);
  // whoever settled the tilt did so for this render only
  useEffect(() => {
    tiltDone.current = false;
  });

  // ---- the base map's own town names
  useEffect(() => {
    const map = mapRef.current;
    if (ready && map && hideTownLabels !== undefined) showTownLabels(map, !hideTownLabels);
  }, [hideTownLabels, ready]);

  // ---- the town's real border, and everything outside it dimmed
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !boundary) return;
    const paint = () => mapOverlay(currentTheme());
    const { geometry, credit } = boundary;
    const feature = (shape: unknown) => ({ type: "Feature" as const, properties: {}, geometry: shape as GeoJSON.Geometry });
    map.addSource("bu-outside", { type: "geojson", data: feature(outsideMask(geometry)), attribution: credit });
    map.addSource("bu-town", { type: "geojson", data: feature(geometry) });
    const p = paint();
    map.addLayer({ id: "bu-outside", type: "fill", source: "bu-outside", paint: { "fill-color": p.mask, "fill-opacity": 0, "fill-opacity-transition": { duration: 600 }, "fill-antialias": false } });
    map.addLayer({ id: "bu-town-glow", type: "line", source: "bu-town", layout: { "line-join": "round" }, paint: { "line-color": p.glow, "line-width": 12, "line-blur": 9, "line-opacity": 0, "line-opacity-transition": { duration: 700 } } });
    map.addLayer({ id: "bu-town", type: "line", source: "bu-town", layout: { "line-join": "round" }, paint: { "line-color": p.outline, "line-width": 2.5, "line-opacity": 0, "line-opacity-transition": { duration: 700 } } });
    const frameId = requestAnimationFrame(() => {
      if (!map.getLayer("bu-town")) return;
      map.setPaintProperty("bu-outside", "fill-opacity", paint().maskOpacity);
      map.setPaintProperty("bu-town-glow", "line-opacity", 0.4);
      map.setPaintProperty("bu-town", "line-opacity", 1);
    });
    const onTheme = () => {
      const next = paint();
      map.setPaintProperty("bu-outside", "fill-color", next.mask);
      map.setPaintProperty("bu-outside", "fill-opacity", next.maskOpacity);
      map.setPaintProperty("bu-town-glow", "line-color", next.glow);
      map.setPaintProperty("bu-town", "line-color", next.outline);
    };
    window.addEventListener(THEME_EVENT, onTheme);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener(THEME_EVENT, onTheme);
      if (mapRef.current !== map) return; // the map itself is gone
      for (const id of ["bu-outside", "bu-town-glow", "bu-town"]) if (map.getLayer(id)) map.removeLayer(id);
      for (const id of ["bu-outside", "bu-town"]) if (map.getSource(id)) map.removeSource(id);
    };
    // redrawn for another area, or when a finer outline of the same one arrives (the parent memoises it)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundary?.code, boundary?.geometry, ready]);

  // ---- areas to choose from (the départements, then the towns of one): outlines that light up
  // under the pointer, names written by the map (they make room for each other), a tap chooses
  const areasKey = areas?.key;
  const areasNow = useRef(areas);
  useEffect(() => {
    areasNow.current = areas;
  });
  useEffect(() => {
    const map = mapRef.current;
    const current = areasNow.current;
    if (!ready || !map || !current) return;
    const p = () => mapOverlay(currentTheme());
    const shapes = {
      type: "FeatureCollection" as const,
      features: current.items.map((item) => ({ type: "Feature" as const, properties: { code: item.code, name: item.name }, geometry: item.geometry as GeoJSON.Geometry })),
    };
    const points = {
      type: "FeatureCollection" as const,
      features: current.items.map((item) => ({ type: "Feature" as const, properties: { code: item.code, name: item.name, rank: -(item.rank ?? 0) }, geometry: { type: "Point" as const, coordinates: [item.lng, item.lat] } })),
    };
    map.addSource("bu-areas", { type: "geojson", data: shapes, promoteId: "code", attribution: current.credit });
    const colours = p();
    // under the base map's own labels, so streets and places stay readable
    const under = ((map.getStyle()?.layers ?? []) as { id: string; type: string }[]).find((layer) => layer.type === "symbol")?.id;
    map.addLayer(
      {
        id: "bu-areas-fill",
        type: "fill",
        source: "bu-areas",
        paint: { "fill-color": colours.area, "fill-opacity": ["case", ["boolean", ["feature-state", "hover"], false], 0.22, 0.015], "fill-opacity-transition": { duration: 160 } },
      },
      under,
    );
    map.addLayer(
      {
        id: "bu-areas-line",
        type: "line",
        source: "bu-areas",
        layout: { "line-join": "round" },
        paint: {
          "line-color": ["case", ["boolean", ["feature-state", "hover"], false], colours.outline, colours.border],
          "line-width": ["case", ["boolean", ["feature-state", "hover"], false], 2.2, current.labels ? 0.8 : 1.4],
          "line-opacity": 0,
          "line-opacity-transition": { duration: 500 },
        },
      },
      under,
    );
    if (current.labels) {
      map.addSource("bu-area-labels", { type: "geojson", data: points });
      map.addLayer({
        id: "bu-area-labels",
        type: "symbol",
        source: "bu-area-labels",
        layout: {
          "text-field": ["get", "name"],
          "text-font": ["Noto Sans Bold"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 9, 10.5, 12, 13],
          "text-max-width": 8,
          "text-padding": 3,
          "symbol-sort-key": ["get", "rank"],
        },
        paint: { "text-color": colours.label, "text-halo-color": colours.halo, "text-halo-width": 1.6, "text-opacity": 0, "text-opacity-transition": { duration: 500 } },
      });
    }
    const frameId = requestAnimationFrame(() => {
      if (map.getLayer("bu-areas-line")) map.setPaintProperty("bu-areas-line", "line-opacity", 0.75);
      if (map.getLayer("bu-area-labels")) map.setPaintProperty("bu-area-labels", "text-opacity", 1);
    });
    let hovered: string | null = null;
    const setHover = (code: string | null) => {
      if (hovered === code) return;
      if (hovered !== null && map.getSource("bu-areas")) map.setFeatureState({ source: "bu-areas", id: hovered }, { hover: false });
      hovered = code;
      if (code !== null) map.setFeatureState({ source: "bu-areas", id: code }, { hover: true });
      map.getCanvas().style.cursor = code ? "pointer" : "";
    };
    const onMove = (event: { features?: { properties: Record<string, unknown> }[] }) => setHover(String(event.features?.[0]?.properties.code ?? "") || null);
    const onLeave = () => setHover(null);
    const onClick = (event: { features?: { properties: Record<string, unknown> }[] }) => {
      const code = event.features?.[0]?.properties.code;
      if (code) live.current.onAreaSelect?.(String(code));
    };
    map.on("mousemove", "bu-areas-fill", onMove);
    map.on("mouseleave", "bu-areas-fill", onLeave);
    map.on("click", "bu-areas-fill", onClick);
    const onTheme = () => {
      const next = p();
      map.setPaintProperty("bu-areas-fill", "fill-color", next.area);
      map.setPaintProperty("bu-areas-line", "line-color", ["case", ["boolean", ["feature-state", "hover"], false], next.outline, next.border]);
      if (map.getLayer("bu-area-labels")) {
        map.setPaintProperty("bu-area-labels", "text-color", next.label);
        map.setPaintProperty("bu-area-labels", "text-halo-color", next.halo);
      }
    };
    window.addEventListener(THEME_EVENT, onTheme);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener(THEME_EVENT, onTheme);
      if (mapRef.current !== map) return;
      map.off("mousemove", "bu-areas-fill", onMove);
      map.off("mouseleave", "bu-areas-fill", onLeave);
      map.off("click", "bu-areas-fill", onClick);
      map.getCanvas().style.cursor = "";
      for (const id of ["bu-area-labels", "bu-areas-line", "bu-areas-fill"]) if (map.getLayer(id)) map.removeLayer(id);
      for (const id of ["bu-area-labels", "bu-areas"]) if (map.getSource(id)) map.removeSource(id);
    };
  }, [areasKey, ready]);

  // ---- the chosen place, on the ground: a disc under it and, when the tiles have it, its building in volt
  const spot = pitched ? markers.find((marker) => marker.id === activeId) : undefined;
  const spotLat = spot?.lat;
  const spotLng = spot?.lng;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || spotLat === undefined || spotLng === undefined) return;
    const point = { lat: spotLat, lng: spotLng };
    map.addSource("bu-spot", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [point.lng, point.lat] } } });
    map.addSource("bu-building", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    const disc = { "circle-pitch-alignment": "map", "circle-color": mapOverlay(currentTheme()).focus, "circle-opacity": 0.22, "circle-stroke-width": 1.5, "circle-stroke-color": mapOverlay(currentTheme()).focus, "circle-radius": ["interpolate", ["exponential", 2], ["zoom"], 13, 6, 18, 120] } as const;
    const under = buildingLayers(map)[0];
    map.addLayer({ id: "bu-spot", type: "circle", source: "bu-spot", paint: disc as never }, under);
    map.addLayer({
      id: "bu-building",
      type: "fill-extrusion",
      source: "bu-building",
      paint: { "fill-extrusion-color": mapOverlay(currentTheme()).focus, "fill-extrusion-height": ["+", ["get", "height"], 0.6], "fill-extrusion-base": ["get", "base"], "fill-extrusion-opacity": 0.92 },
    });
    const highlight = () => {
      if (!map.getLayer("bu-building")) return;
      const layers = buildingLayers(map);
      if (layers.length === 0) return;
      // asked around the point, then kept only if the footprint really contains it
      const screen = map.project([point.lng, point.lat]);
      const found = map
        .queryRenderedFeatures(
          [
            [screen.x - 60, screen.y - 60],
            [screen.x + 60, screen.y + 60],
          ],
          { layers },
        )
        // the tiles merge neighbouring buildings of one height: only the footprint under the point is kept
        .flatMap(({ geometry, properties }) =>
          (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.type === "MultiPolygon" ? geometry.coordinates : []).map((coordinates) => ({
            properties,
            geometry: { type: "Polygon", coordinates } as Extract<CommuneGeometry, { type: "Polygon" }>,
          })),
        )
        .find((feature) => isInside(feature.geometry, point));
      if (!found) return;
      const height = Number(found.properties.render_height) || 6;
      const base = Number(found.properties.render_min_height) || 0;
      (map.getSource("bu-building") as GeoJSONSource).setData({ type: "Feature", properties: { height, base }, geometry: found.geometry });
      map.off("idle", highlight);
    };
    map.on("idle", highlight);
    const onTheme = () => {
      const color = mapOverlay(currentTheme()).focus;
      map.setPaintProperty("bu-spot", "circle-color", color);
      map.setPaintProperty("bu-spot", "circle-stroke-color", color);
      map.setPaintProperty("bu-building", "fill-extrusion-color", color);
    };
    window.addEventListener(THEME_EVENT, onTheme);
    return () => {
      map.off("idle", highlight);
      window.removeEventListener(THEME_EVENT, onTheme);
      if (mapRef.current !== map) return;
      for (const id of ["bu-spot", "bu-building"]) {
        if (map.getLayer(id)) map.removeLayer(id);
        if (map.getSource(id)) map.removeSource(id);
      }
    };
  }, [spotLat, spotLng, ready]);

  // ---- a change of theme repaints the base map in place
  useEffect(() => {
    if (!ready) return;
    const repaint = () => {
      if (mapRef.current) applyMapTheme(mapRef.current, currentTheme());
    };
    window.addEventListener(THEME_EVENT, repaint);
    return () => window.removeEventListener(THEME_EVENT, repaint);
  }, [ready]);

  // ---- visitor position
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!ready || !map || !lib) return;
    meRef.current?.remove();
    meRef.current = null;
    if (me) {
      const element = document.createElement("div");
      element.className = "bu-pin-me";
      meRef.current = new lib.Marker({ element }).setLngLat([me.lng, me.lat]).addTo(map);
    }
  }, [me, ready]);

  // ---- service-area disc
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const sourceId = "bu-radius";
    if (map.getLayer(`${sourceId}-fill`)) map.removeLayer(`${sourceId}-fill`);
    if (map.getLayer(`${sourceId}-line`)) map.removeLayer(`${sourceId}-line`);
    if (map.getSource(sourceId)) map.removeSource(sourceId);
    if (!radiusKm) return;
    const center = { lat: centerLat, lng: centerLng };
    map.addSource(sourceId, { type: "geojson", data: circlePolygon(center, radiusKm) });
    map.addLayer({ id: `${sourceId}-fill`, type: "fill", source: sourceId, paint: { "fill-color": mapOverlay(currentTheme()).area, "fill-opacity": 0.12 } });
    map.addLayer({
      id: `${sourceId}-line`,
      type: "line",
      source: sourceId,
      paint: { "line-color": mapOverlay(currentTheme()).area, "line-opacity": 0.7, "line-width": 2, "line-dasharray": [2, 2] },
    });
    const latPad = radiusKm / 110.574;
    const lngPad = radiusKm / (111.32 * Math.cos((center.lat * Math.PI) / 180));
    map.fitBounds(
      [
        [center.lng - lngPad, center.lat - latPad],
        [center.lng + lngPad, center.lat + latPad],
      ],
      { padding: 28, duration: 0 },
    );
    const onTheme = () => {
      const color = mapOverlay(currentTheme()).area;
      map.setPaintProperty(`${sourceId}-fill`, "fill-color", color);
      map.setPaintProperty(`${sourceId}-line`, "line-color", color);
    };
    window.addEventListener(THEME_EVENT, onTheme);
    return () => window.removeEventListener(THEME_EVENT, onTheme);
  }, [radiusKm, centerLat, centerLng, ready]);

  // ---- frame the results
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!ready || !map || !lib || fitKey === undefined) return;
    // opened on a pin (a shared link): the camera goes to that pin, not to the overview
    const first = !framedOnce.current;
    framedOnce.current = true;
    if (first && live.current.activeId && markers.some((marker) => marker.id === live.current.activeId)) return;
    if (markers.length === 0) {
      map.easeTo({ center: [center.lng, center.lat], zoom, duration: 500 });
      return;
    }
    const near = fitRadiusKm ? markers.filter((marker) => distanceKm(center, marker) <= fitRadiusKm) : markers;
    const bounds = new lib.LngLatBounds([center.lng, center.lat], [center.lng, center.lat]);
    for (const marker of near.length ? near : markers) bounds.extend([marker.lng, marker.lat]);
    map.fitBounds(bounds, { padding: framePadding(), maxZoom: 14, duration: 700 });
    // Only re-frame when the search itself changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, ready]);

  // ---- explicit recenter
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !recenterSignal) return;
    map.flyTo({ center: [center.lng, center.lat], zoom: Math.max(map.getZoom(), zoom), duration: 800, curve: 1.3 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recenterSignal]);

  return (
    <div ref={rootRef} className={clsx("bu-map relative overflow-hidden bg-sand", className)} data-testid="map" data-ready={ready ? "true" : "false"}>
      {/* MapLibre sets position:relative on its container, so it is sized with h/w rather than inset. */}
      <div ref={containerRef} className="h-full w-full" />
      {nodes.map((node) => {
        const only = node.items.length === 1 ? node.items[0]! : null;
        const leaving = Boolean(node.leavingUntil);
        return createPortal(
          only ? (
            <Pin item={only} active={!leaving && only.id === activeId} onClick={() => selectPin(only)} />
          ) : (
            <Cluster items={node.items} label={(node.items[0]!.kind === "town" ? townGroupLabel : clusterLabel)?.(node.items.length) ?? String(node.items.length)} onClick={() => openCluster(node.items)} />
          ),
          node.element,
          node.id,
        );
      })}
      {!ready && !failed ? <div className="skeleton absolute inset-0 !rounded-none" aria-hidden /> : null}
      {failed ? (
        <div className="absolute inset-0 flex items-center justify-center bg-sand px-6 text-center text-[14px] text-muted">{fallback}</div>
      ) : null}
    </div>
  );
}
