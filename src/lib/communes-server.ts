import "server-only";
import data from "../../public/geo/communes.json";
import { bboxContains, geometryBBox, isInside, parseCommune, type BBox, type Commune, type TownRef } from "@/lib/communes";
import { distanceKm, type LatLng } from "@/lib/geo";

/**
 * Outlines of French communes. Paris and its three neighbouring départements are shipped
 * with the app (public/geo/communes.json), so the launch area never depends on a network.
 * Anywhere else in France is asked to geo.api.gouv.fr (State open data, no key) and kept
 * for a month in the server's cache.
 */
const LOCAL: (Commune & { box: BBox })[] = (data.communes as unknown as Commune[]).map((commune) => ({ ...commune, box: geometryBBox(commune.geometry) }));
const API = "https://geo.api.gouv.fr/communes";
const FIELDS = "fields=nom,code,contour,centre";

const publicCommune = ({ code, name, lat, lng, geometry }: Commune): Commune => ({ code, name, lat, lng, geometry });

async function remote(path: string): Promise<Commune | null> {
  const response = await fetch(`${API}${path}`, { next: { revalidate: 2_592_000 }, signal: AbortSignal.timeout(4000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`geo.api.gouv.fr ${response.status}`);
  const body: unknown = await response.json();
  return parseCommune(Array.isArray(body) ? body[0] : body);
}

/** The commune a point is in. Null outside France. Throws when the service is needed and unreachable. */
export async function communeAt(point: LatLng): Promise<Commune | null> {
  const local = LOCAL.find((commune) => bboxContains(commune.box, point) && isInside(commune.geometry, point));
  if (local) return publicCommune(local);
  // three decimals (about 100 m) are enough to know the town: nothing more precise is sent
  return remote(`?lat=${point.lat.toFixed(3)}&lon=${point.lng.toFixed(3)}&${FIELDS}&geometry=contour&limit=1`);
}

export async function communeByCode(code: string): Promise<Commune | null> {
  const local = LOCAL.find((commune) => commune.code === code);
  return local ? publicCommune(local) : remote(`/${code}?${FIELDS}`);
}

const nameKey = (name: string) => `nom:${name.trim().toLowerCase()}`;

/**
 * Files each place under the commune it stands in. Towns outside the shipped area are asked
 * once per town name; if the service does not answer, the place keeps the town of its address.
 */
export async function assignTowns<T extends LatLng & { city: string | null }>(places: readonly T[]): Promise<{ places: (T & { townCode: string })[]; towns: TownRef[] }> {
  const towns = new Map<string, TownRef>();
  const assigned: (T & { townCode: string })[] = [];
  const unknown: T[] = [];
  const file = (place: T, commune: Commune) => {
    const { code, name, lat, lng } = commune;
    if (!towns.has(code)) towns.set(code, { code, name, lat, lng });
    assigned.push({ ...place, townCode: code });
  };

  for (const place of places) {
    const local = LOCAL.find((commune) => bboxContains(commune.box, place) && isInside(commune.geometry, place));
    if (local) file(place, local);
    else unknown.push(place);
  }

  // one request per town, then every other place is matched against the outlines received
  const found: Commune[] = [];
  const asked = new Map<string, T>();
  for (const place of unknown) {
    const key = place.city ? nameKey(place.city) : `${place.lat.toFixed(2)},${place.lng.toFixed(2)}`;
    if (!asked.has(key)) asked.set(key, place);
  }
  await Promise.all(
    [...asked.values()].slice(0, 40).map(async (place) => {
      const commune = await communeAt(place).catch(() => null);
      if (commune) found.push(commune);
    }),
  );
  for (const place of unknown) {
    const commune = found.find((item) => isInside(item.geometry, place));
    if (commune) {
      file(place, commune);
      continue;
    }
    const city = place.city?.trim();
    const code = city ? nameKey(city) : `nom:${place.lat.toFixed(2)},${place.lng.toFixed(2)}`;
    const near = [...towns.values()].find((town) => town.name.toLowerCase() === city?.toLowerCase() && distanceKm(town, place) < 15);
    if (near) {
      assigned.push({ ...place, townCode: near.code });
      continue;
    }
    if (!towns.has(code)) towns.set(code, { code, name: city || "·", lat: place.lat, lng: place.lng });
    assigned.push({ ...place, townCode: code });
  }
  return { places: assigned, towns: [...towns.values()] };
}
