// Builds the geographic data of Explorer for Île-de-France (not part of the app, run by hand).
//
//   npx tsx scripts/geo-idf.ts <input dir>
//
// The input directory holds files downloaded from public open data (Licence Ouverte 2.0):
//   departements.geojson  the eight départements of Île-de-France (IGN Admin Express, as published
//                         by github.com/gregoiredavid/france-geojson: regions/ile-de-france/departements-ile-de-france.geojson)
//   c75.geojson … c95.geojson  the communes of each département, from
//                         https://geo.api.gouv.fr/departements/<code>/communes?fields=nom,code,centre,population&format=geojson&geometry=contour
//
// Writes:
//   src/lib/geo/idf-departments.json  the eight outlines (simplified) and where to write each number
//   public/geo/idf/<code>.json        the communes of one département: names, centres, outlines (simplified)
// Nothing is invented: every name, code, centre and border comes from those files.
import fs from "node:fs";
import path from "node:path";

type Point = [number, number];
type Ring = Point[];
type Geometry = { type: "Polygon"; coordinates: Ring[] } | { type: "MultiPolygon"; coordinates: Ring[][] };
type Feature = { properties: Record<string, unknown>; geometry: Geometry };

const CODES = ["75", "77", "78", "91", "92", "93", "94", "95"] as const;
const PREFECTURES: Record<string, string> = { "92": "92050", "93": "93008", "94": "94028" };
const input = process.argv[2];
if (!input) throw new Error("usage: npx tsx scripts/geo-idf.ts <input dir>");
const read = (name: string) => JSON.parse(fs.readFileSync(path.join(input, name), "utf8")) as { features: Feature[] };

/** Douglas-Peucker on one ring, tolerance in degrees. Keeps at least four points (a closed triangle). */
function simplify(ring: Ring, tolerance: number): Ring {
  if (ring.length <= 4) return ring;
  const keep = new Uint8Array(ring.length);
  keep[0] = keep[ring.length - 1] = 1;
  const stack: [number, number][] = [[0, ring.length - 1]];
  while (stack.length) {
    const [first, last] = stack.pop()!;
    const [ax, ay] = ring[first]!;
    const [bx, by] = ring[last]!;
    const dx = bx - ax;
    const dy = by - ay;
    const length = Math.hypot(dx, dy);
    let worst = -1;
    let index = -1;
    for (let i = first + 1; i < last; i++) {
      const [px, py] = ring[i]!;
      // a closed ring starts and ends on the same point: measure from that point
      const distance = length === 0 ? Math.hypot(px - ax, py - ay) : Math.abs(dy * px - dx * py + bx * ay - by * ax) / length;
      if (distance > worst) {
        worst = distance;
        index = i;
      }
    }
    if (worst > tolerance && index > 0) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  const out = ring.filter((_, i) => keep[i]);
  return out.length >= 4 ? out : ring;
}

const round = (value: number) => Math.round(value * 1e5) / 1e5;
const cleanRing = (ring: Ring, tolerance: number): Ring => simplify(ring, tolerance).map(([x, y]) => [round(x), round(y)]);
function cleanGeometry(geometry: Geometry, tolerance: number): Geometry {
  return geometry.type === "Polygon"
    ? { type: "Polygon", coordinates: geometry.coordinates.map((ring) => cleanRing(ring, tolerance)) }
    : { type: "MultiPolygon", coordinates: geometry.coordinates.map((polygon) => polygon.map((ring) => cleanRing(ring, tolerance))) };
}

function ringArea(ring: Ring): number {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) sum += ring[i]![0] * ring[i + 1]![1] - ring[i + 1]![0] * ring[i]![1];
  return sum / 2;
}
/** Area-weighted centre of the outer rings. */
function centroid(geometry: Geometry): Point {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  let x = 0;
  let y = 0;
  let total = 0;
  for (const [outer] of polygons) {
    if (!outer) continue;
    for (let i = 0; i < outer.length - 1; i++) {
      const [x0, y0] = outer[i]!;
      const [x1, y1] = outer[i + 1]!;
      const cross = x0 * y1 - x1 * y0;
      x += (x0 + x1) * cross;
      y += (y0 + y1) * cross;
    }
    total += ringArea(outer);
  }
  return [x / (6 * total), y / (6 * total)];
}

const communesOf = Object.fromEntries(
  CODES.map((code) => {
    const features = read(`c${code}.geojson`).features;
    const towns = features
      .map((feature) => {
        const centre = (feature.properties.centre as { coordinates: Point } | undefined)?.coordinates;
        return {
          code: String(feature.properties.code),
          name: String(feature.properties.nom),
          lat: round(centre ? centre[1] : centroid(feature.geometry)[1]),
          lng: round(centre ? centre[0] : centroid(feature.geometry)[0]),
          population: Number(feature.properties.population ?? 0),
          geometry: feature.geometry,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "fr"));
    return [code, towns];
  }),
);

// ---- the départements: outline, and the point where the number is written. For the large
// départements the number goes on the commune centre nearest to the shape's centre, so it always
// stands inside the département.
const departments = read("departements.geojson").features
  .filter((feature) => CODES.includes(String(feature.properties.code) as (typeof CODES)[number]))
  .map((feature) => {
    const code = String(feature.properties.code);
    const [cx, cy] = centroid(feature.geometry);
    const towns = communesOf[code]!;
    // the inner ring is small and tight around Paris: its numbers go on the prefectures (Nanterre,
    // Bobigny, Créteil), which stand apart from each other and from the centre of Paris
    const prefecture = PREFECTURES[code] ? towns.find((town) => town.code === PREFECTURES[code]) : undefined;
    const anchor = code === "75" ? { lat: cy, lng: cx } : (prefecture ?? towns.reduce((best, town) => (Math.hypot(town.lng - cx, town.lat - cy) < Math.hypot(best.lng - cx, best.lat - cy) ? town : best)));
    return { code, name: String(feature.properties.nom), lat: round(anchor.lat), lng: round(anchor.lng), towns: towns.length, geometry: cleanGeometry(feature.geometry, 0.0015) };
  })
  .sort((a, b) => a.code.localeCompare(b.code));
if (departments.length !== CODES.length) throw new Error(`expected 8 départements, got ${departments.length}`);

const source = "IGN Admin Express via geo.api.gouv.fr and france-geojson, Licence Ouverte 2.0";
const fetchedOn = new Date().toISOString().slice(0, 10);
fs.mkdirSync("src/lib/geo", { recursive: true });
fs.writeFileSync("src/lib/geo/idf-departments.json", JSON.stringify({ source, fetchedOn, departments }));

fs.mkdirSync("public/geo/idf", { recursive: true });
for (const code of CODES) {
  // the large rural départements are seen from farther away (a pixel is then 100 m or more):
  // their outlines are simplified more, so each file stays light on a phone
  const tolerance = ["77", "78", "91", "95"].includes(code) ? 0.0012 : 0.0003;
  const towns = communesOf[code]!.map(({ geometry, ...town }) => ({ ...town, geometry: cleanGeometry(geometry, tolerance) }));
  fs.writeFileSync(`public/geo/idf/${code}.json`, JSON.stringify({ source, fetchedOn, code, towns }));
  console.log(code, towns.length, "communes", Math.round(fs.statSync(`public/geo/idf/${code}.json`).size / 1024), "KB");
}
console.log("départements", Math.round(fs.statSync("src/lib/geo/idf-departments.json").size / 1024), "KB");
