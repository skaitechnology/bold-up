// Towns (French communes) on the map: their outline, what is inside it, and the mask drawn
// around it. Pure functions, no I/O, shared by the server and the browser.

import type { LatLng } from "@/lib/geo";

type Ring = [number, number][];
/** GeoJSON geometry of a commune: coordinates are [lng, lat]. */
export type CommuneGeometry = { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] };

/** [west, south, east, north] */
export type BBox = [number, number, number, number];

/** What a town marker needs. */
export type TownRef = {
  /** INSEE code, or `nom:<town>` when the outline is unknown. */
  code: string;
  name: string;
  lat: number;
  lng: number;
};

export type Commune = TownRef & { geometry: CommuneGeometry };

/** A département of Île-de-France: its outline, and where its number is written. */
export type Department = TownRef & { towns: number; geometry: CommuneGeometry };
/** A commune as listed in its département's file (public/geo/idf/<code>.json). */
export type DepartmentTown = Commune & { population: number };

/**
 * The places of a commune known by its INSEE code: those the server filed under it, plus those
 * filed only by the name of their town that stand inside its outline.
 */
export function placesOfCommune<T extends LatLng & { townCode: string }>(places: readonly T[], town: { code: string; geometry?: CommuneGeometry | null }): T[] {
  const { geometry } = town;
  return places.filter((place) => place.townCode === town.code || (geometry != null && place.townCode.startsWith("nom:") && isInside(geometry, place)));
}

const polygonsOf = (geometry: CommuneGeometry): Ring[][] => (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates);

function inRing(ring: Ring, lat: number, lng: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Whether a point is inside an outline (holes and separate parts included). */
export function isInside(geometry: CommuneGeometry, point: LatLng): boolean {
  return polygonsOf(geometry).some(([outer, ...holes]) => outer && inRing(outer, point.lat, point.lng) && !holes.some((hole) => inRing(hole, point.lat, point.lng)));
}

export function geometryBBox(geometry: CommuneGeometry): BBox {
  const box: BBox = [180, 90, -180, -90];
  for (const polygon of polygonsOf(geometry)) {
    for (const [lng, lat] of polygon[0] ?? []) {
      box[0] = Math.min(box[0], lng);
      box[1] = Math.min(box[1], lat);
      box[2] = Math.max(box[2], lng);
      box[3] = Math.max(box[3], lat);
    }
  }
  return box;
}

/** The box around some points, never smaller than about `minKm` on a side (one point alone still gets a frame). */
export function pointsBBox(points: readonly LatLng[], minKm = 1.2): BBox | null {
  if (points.length === 0) return null;
  const lats = points.map((point) => point.lat);
  const lngs = points.map((point) => point.lng);
  const box: BBox = [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
  const halfLat = minKm / 2 / 111.32;
  const halfLng = halfLat / Math.cos((((box[1] + box[3]) / 2) * Math.PI) / 180);
  const midLat = (box[1] + box[3]) / 2;
  const midLng = (box[0] + box[2]) / 2;
  return [Math.min(box[0], midLng - halfLng), Math.min(box[1], midLat - halfLat), Math.max(box[2], midLng + halfLng), Math.max(box[3], midLat + halfLat)];
}

export const bboxContains = (box: BBox, point: LatLng) => point.lng >= box[0] && point.lng <= box[2] && point.lat >= box[1] && point.lat <= box[3];

/** The whole world with the town cut out of it: painted over the map, it dims everything outside. */
export function outsideMask(geometry: CommuneGeometry): { type: "Polygon"; coordinates: Ring[] } {
  const world: Ring = [
    [-180, -85],
    [180, -85],
    [180, 85],
    [-180, 85],
    [-180, -85],
  ];
  return { type: "Polygon", coordinates: [world, ...polygonsOf(geometry).flatMap(([outer]) => (outer ? [outer] : []))] };
}

/** Towns to show for a list of places: one per commune, with how many of the places it holds, busiest first. */
export function countByTown<T extends { townCode: string }>(places: readonly T[], towns: readonly TownRef[]): (TownRef & { count: number })[] {
  const counts = new Map<string, number>();
  for (const place of places) counts.set(place.townCode, (counts.get(place.townCode) ?? 0) + 1);
  return towns
    .filter((town) => counts.has(town.code))
    .map((town) => ({ ...town, count: counts.get(town.code)! }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr"));
}

/** The places of a town. With an outline, its real border decides; without one, the town each place was filed under. */
export function placesInTown<T extends LatLng & { townCode: string }>(places: readonly T[], town: { code: string; geometry?: CommuneGeometry | null }): T[] {
  const { geometry } = town;
  if (!geometry) return places.filter((place) => place.townCode === town.code);
  const box = geometryBBox(geometry);
  return places.filter((place) => bboxContains(box, place) && isInside(geometry, place));
}

/** Reads a commune as geo.api.gouv.fr returns it. Null when anything is missing or malformed. */
export function parseCommune(raw: unknown): Commune | null {
  const item = raw as { nom?: unknown; code?: unknown; contour?: { type?: unknown; coordinates?: unknown }; centre?: { coordinates?: unknown } } | null;
  const centre = item?.centre?.coordinates;
  if (!item || typeof item.nom !== "string" || typeof item.code !== "string" || !Array.isArray(centre)) return null;
  const type = item.contour?.type;
  if ((type !== "Polygon" && type !== "MultiPolygon") || !Array.isArray(item.contour?.coordinates)) return null;
  const [lng, lat] = centre as [number, number];
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { code: item.code, name: item.nom, lat, lng, geometry: { type, coordinates: item.contour.coordinates } as CommuneGeometry };
}
