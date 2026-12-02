import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bboxContains, countByTown, geometryBBox, isInside, outsideMask, parseCommune, placesInTown, pointsBBox, type Commune, type CommuneGeometry } from "@/lib/communes";
import { COMMUNES } from "@/lib/geo";

const data = JSON.parse(readFileSync("public/geo/communes.json", "utf8")) as { communes: Commune[] };
const byName = (name: string) => data.communes.find((commune) => commune.name === name)!;
const at = (lat: number, lng: number) => data.communes.filter((commune) => isInside(commune.geometry, { lat, lng })).map((commune) => commune.name);

const square: CommuneGeometry = {
  type: "Polygon",
  coordinates: [
    [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]],
    [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]],
  ],
};

describe("what is inside a town", () => {
  it("reads outlines, holes and separate parts", () => {
    expect(isInside(square, { lat: 2, lng: 2 })).toBe(true);
    expect(isInside(square, { lat: 5, lng: 5 })).toBe(false);
    expect(isInside(square, { lat: 12, lng: 2 })).toBe(false);
    const two: CommuneGeometry = { type: "MultiPolygon", coordinates: [square.coordinates, [[[20, 20], [21, 20], [21, 21], [20, 21], [20, 20]]]] };
    expect(isInside(two, { lat: 20.5, lng: 20.5 })).toBe(true);
    expect(geometryBBox(two)).toEqual([0, 0, 21, 21]);
    expect(outsideMask(two).coordinates).toHaveLength(3);
  });

  it("ships the real borders of the launch area: every launch town is in its own commune, and in no other", () => {
    expect(data.communes.length).toBeGreaterThan(120);
    for (const place of COMMUNES) expect(at(place.lat, place.lng), place.name).toEqual([place.name]);
    // the towns of the brief
    expect(at(48.7957, 2.3106)).toEqual(["Bagneux"]);
    for (const name of ["Bagneux", "Champigny-sur-Marne", "Sucy-en-Brie"]) expect(isInside(byName(name).geometry, byName(name))).toBe(true);
  });

  it("keeps only the places really inside, whatever town their address says", () => {
    const creteil = byName("Créteil");
    const places = [
      { id: "in", lat: 48.7845, lng: 2.453, townCode: "94028" },
      { id: "next-door", lat: 48.8017, lng: 2.4403, townCode: "94028" },
    ];
    expect(placesInTown(places, creteil).map((place) => place.id)).toEqual(["in"]);
    // no outline: the town each place was filed under decides
    expect(placesInTown(places, { code: "94028", geometry: null })).toHaveLength(2);
  });

  it("counts places by town, busiest first, and leaves out empty towns", () => {
    const towns = [byName("Bagneux"), byName("Créteil"), byName("Orly")];
    const list = countByTown([{ townCode: "94028" }, { townCode: "94028" }, { townCode: byName("Orly").code }], towns);
    expect(list.map((town) => [town.name, town.count])).toEqual([["Créteil", 2], ["Orly", 1]]);
  });

  it("frames points, with room around a single one", () => {
    expect(pointsBBox([])).toBeNull();
    const box = pointsBBox([{ lat: 48.78, lng: 2.45 }], 2)!;
    expect(bboxContains(box, { lat: 48.785, lng: 2.455 })).toBe(true);
    expect(box[3] - box[1]).toBeCloseTo(2 / 111.32, 3);
  });

  it("reads the open data service's answer, and refuses anything malformed", () => {
    const raw = { nom: "Bagneux", code: "92007", centre: { type: "Point", coordinates: [2.31, 48.79] }, contour: { type: "Polygon", coordinates: square.coordinates } };
    expect(parseCommune(raw)).toMatchObject({ code: "92007", name: "Bagneux", lat: 48.79, lng: 2.31 });
    expect(parseCommune({ ...raw, contour: undefined })).toBeNull();
    expect(parseCommune(null)).toBeNull();
  });
});
