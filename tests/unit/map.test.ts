import { describe, expect, it } from "vitest";
import { centroid, clusterPoints, composition, nodeId, planTransitions, spread, type ClusterPoint } from "@/components/map/cluster";
import { buildMarkers, coachMarker, placeMarker, type MapCoach, type MapPlace } from "@/components/map/markers";
import { expandProgress, FLICK_VELOCITY, measureSnaps, releaseVelocity, resolveSnap, rubberBand, snapHeight } from "@/components/map/sheet-snap";
import { demoCodeMatrix, demoOfferCode, ONLINE_SHOPS } from "@/lib/demo/partners";
import { directionsHref, discoverRail, EXPLORE_LAYERS, LAYER_PARAM, mapHref, monogram, offerFlag, parseLayer, placeLayer } from "@/lib/explore";
import { getDictionary } from "@/lib/i18n";
import type { EventCard } from "@/lib/search";

// ---------------------------------------------------------------- clustering

const point = (id: string, x: number, y: number, family = "place", alone = false): ClusterPoint<string> => ({ item: id, x, y, family, alone });

describe("map clustering", () => {
  it("merges pins closer than the radius and leaves the others alone", () => {
    const groups = clusterPoints([point("a", 0, 0), point("b", 20, 10), point("c", 200, 0)], 46);
    expect(groups).toEqual([["a", "b"], ["c"]]);
  });

  it("measures from the anchor: a chain of pins does not swallow the whole street", () => {
    // b is within reach of a, c is within reach of b but not of a
    const groups = clusterPoints([point("a", 0, 0), point("b", 40, 0), point("c", 80, 0)], 46);
    expect(groups).toEqual([["a", "b"], ["c"]]);
  });

  it("never merges people, partners and listed places with each other", () => {
    const groups = clusterPoints([point("gym", 0, 0, "place"), point("coach", 2, 2, "people"), point("partner", 4, 4, "partner"), point("shop", 6, 6, "place")], 46);
    expect(groups).toEqual([["gym", "shop"], ["coach"], ["partner"]]);
  });

  it("keeps the selected pin on its own, even in the middle of a bubble", () => {
    const groups = clusterPoints([point("a", 0, 0), point("selected", 5, 5, "place", true), point("b", 10, 10)], 46);
    expect(groups).toEqual([["a", "b"], ["selected"]]);
  });

  it("is stable: the same pins give the same bubbles", () => {
    const pins = [point("a", 0, 0), point("b", 30, 0), point("c", 60, 0), point("d", 300, 300)];
    expect(clusterPoints(pins, 46)).toEqual(clusterPoints(pins, 46));
  });

  it("names a bubble after its members, whatever their order", () => {
    expect(nodeId(["solo"])).toBe("solo");
    expect(nodeId(["b", "a"])).toBe(nodeId(["a", "b"]));
    expect(nodeId(["a", "b"])).not.toBe(nodeId(["a", "c"]));
  });

  it("places a bubble at the mean position of its members", () => {
    expect(centroid([{ lat: 48, lng: 2 }, { lat: 49, lng: 3 }])).toEqual({ lat: 48.5, lng: 2.5 });
  });

  it("describes what a bubble holds as slices of a ring, in a fixed order", () => {
    const slices = composition(["venue", "event", "venue", "club"], ["event", "club", "street_workout", "venue"]);
    expect(slices.map((slice) => [slice.kind, slice.count])).toEqual([["event", 1], ["club", 1], ["venue", 2]]);
    expect(slices[0]).toMatchObject({ from: 0, to: 25 });
    expect(slices[2]).toMatchObject({ from: 50, to: 100 });
    expect(composition([], ["event"])).toEqual([]);
  });
});

describe("split and merge transitions", () => {
  const node = (...members: string[]) => ({ id: nodeId(members), members });

  it("a bubble that opens sends its pins flying out of it", () => {
    const plan = planTransitions([node("a", "b", "c")], [node("a"), node("b", "c")]);
    expect(plan.enterFrom).toEqual({ a: nodeId(["a", "b", "c"]), [nodeId(["b", "c"])]: nodeId(["a", "b", "c"]) });
    // the bubble itself dissolves in place
    expect(plan.leaveTo).toEqual({});
  });

  it("pins that merge travel into the new bubble, which appears in place", () => {
    const plan = planTransitions([node("a"), node("b"), node("z")], [node("a", "b"), node("z")]);
    expect(plan.leaveTo).toEqual({ a: nodeId(["a", "b"]), b: nodeId(["a", "b"]) });
    expect(plan.enterFrom).toEqual({});
  });

  it("leaves alone what did not change, and what simply appears or disappears", () => {
    const plan = planTransitions([node("a"), node("gone")], [node("a"), node("new")]);
    expect(plan).toEqual({ enterFrom: {}, leaveTo: {} });
  });
});

describe("spreading overlapping pins", () => {
  it("does not move pins that have room", () => {
    expect(spread([{ x: 0, y: 0, radius: 20 }, { x: 100, y: 0, radius: 20 }])).toEqual([{ dx: 0, dy: 0 }, { dx: 0, dy: 0 }]);
  });

  it("pushes two overlapping pins apart, each by the same amount", () => {
    const [a, b] = spread([{ x: 0, y: 0, radius: 20 }, { x: 20, y: 0, radius: 20 }]);
    expect(a!.dx).toBeCloseTo(-10);
    expect(b!.dx).toBeCloseTo(10);
    expect(a!.dy).toBeCloseTo(0);
  });

  it("never moves the selected pin: the other one makes all the room", () => {
    const [selected, other] = spread([{ x: 0, y: 0, radius: 20, fixed: true }, { x: 20, y: 0, radius: 20 }]);
    expect(selected).toEqual({ dx: 0, dy: 0 });
    expect(other!.dx).toBeCloseTo(20);
  });

  it("separates pins that sit exactly on the same spot, the same way every time", () => {
    const pins = [{ x: 50, y: 50, radius: 18 }, { x: 50, y: 50, radius: 18 }];
    const first = spread(pins);
    expect(Math.hypot(first[0]!.dx - first[1]!.dx, first[0]!.dy - first[1]!.dy)).toBeGreaterThan(20);
    expect(spread(pins)).toEqual(first);
  });

  it("keeps every pin within a few pixels of its real position", () => {
    const crowd = Array.from({ length: 8 }, () => ({ x: 10, y: 10, radius: 26 }));
    for (const shift of spread(crowd, 22)) expect(Math.hypot(shift.dx, shift.dy)).toBeLessThanOrEqual(22.001);
  });
});

// ---------------------------------------------------------------- sheet

describe("bottom sheet snap points", () => {
  const heights = { peek: 200, full: 640 };

  it("knows the visible height of each rest", () => {
    expect(snapHeight("closed", heights)).toBe(0);
    expect(snapHeight("peek", heights)).toBe(200);
    expect(snapHeight("full", heights)).toBe(640);
  });

  it("a slow release settles on the nearest rest", () => {
    expect(resolveSnap(210, 0, heights)).toBe("peek");
    expect(resolveSnap(330, 0, heights)).toBe("peek");
    expect(resolveSnap(420, 0, heights)).toBe("full");
    expect(resolveSnap(620, 0, heights)).toBe("full");
    expect(resolveSnap(90, 0, heights)).toBe("closed");
    expect(resolveSnap(150, 0, heights)).toBe("peek");
  });

  it("a flick up expands, whatever the distance covered", () => {
    expect(resolveSnap(215, FLICK_VELOCITY, heights)).toBe("full");
    expect(resolveSnap(120, 1.2, heights)).toBe("peek"); // from below the peek, back to the peek first
  });

  it("a flick down goes one rest down: full to peek, peek to closed", () => {
    expect(resolveSnap(600, -FLICK_VELOCITY, heights)).toBe("peek");
    expect(resolveSnap(200, -1, heights)).toBe("closed");
    expect(resolveSnap(180, -0.8, heights)).toBe("closed");
  });

  it("a gentle movement still counts: the sheet is projected a little ahead", () => {
    expect(resolveSnap(360, 0.3, heights)).toBe("full");
    expect(resolveSnap(400, -0.3, heights)).toBe("peek");
  });

  it("follows the finger, and resists beyond the full height", () => {
    expect(rubberBand(-40, heights)).toBe(0);
    expect(rubberBand(300, heights)).toBe(300);
    expect(rubberBand(740, heights)).toBeCloseTo(640 + 100 * 0.18);
    expect(rubberBand(740, heights)).toBeLessThan(740);
  });

  it("dims the map only between the peek and the full card", () => {
    expect(expandProgress(0, heights)).toBe(0);
    expect(expandProgress(200, heights)).toBe(0);
    expect(expandProgress(420, heights)).toBeCloseTo(0.5);
    expect(expandProgress(640, heights)).toBe(1);
    expect(expandProgress(900, heights)).toBe(1);
    expect(expandProgress(300, { peek: 200, full: 200 })).toBe(0);
  });

  it("reads the speed of the finger from its last positions", () => {
    // moving up 120 px in 60 ms: the sheet grows
    expect(releaseVelocity([{ t: 0, y: 500 }, { t: 30, y: 440 }, { t: 60, y: 380 }])).toBeCloseTo(2);
    // moving down
    expect(releaseVelocity([{ t: 0, y: 300 }, { t: 50, y: 400 }])).toBeCloseTo(-2);
    expect(releaseVelocity([])).toBe(0);
    expect(releaseVelocity([{ t: 10, y: 100 }])).toBe(0);
  });

  it("a pause before lifting the finger is not a flick", () => {
    const samples = [{ t: 0, y: 500 }, { t: 20, y: 420 }, { t: 40, y: 380 }, { t: 400, y: 380 }];
    expect(releaseVelocity(samples)).toBe(0);
  });

  it("sizes the rests from the container and the content", () => {
    // plenty of content: the full sheet stops short of the top of the map
    expect(measureSnaps({ container: 720, peekBlock: 210, content: 900 })).toEqual({ peek: 210, full: 664 });
    // little content: the full sheet is only as tall as what it shows
    expect(measureSnaps({ container: 720, peekBlock: 210, content: 120 })).toEqual({ peek: 210, full: 330 });
    // a very short screen: the peek never exceeds the room there is
    expect(measureSnaps({ container: 240, peekBlock: 210, content: 400 })).toEqual({ peek: 184, full: 184 });
  });
});

// ---------------------------------------------------------------- vocabulary, partners, rail

describe("map vocabulary", () => {
  it("offers every layer of the brief, each with its French URL value", () => {
    expect([...EXPLORE_LAYERS]).toEqual(["all", "coaches", "venues", "clubs", "spots", "shops", "events"]);
    for (const layer of EXPLORE_LAYERS) if (layer !== "all") expect(parseLayer(LAYER_PARAM[layer])).toBe(layer);
    expect(parseLayer("boutiques")).toBe("shops");
    expect(parseLayer("n-importe-quoi")).toBe("all");
    expect(parseLayer(undefined)).toBe("all");
  });

  it("builds links to the map", () => {
    expect(mapHref()).toBe("/carte");
    expect(mapHref({ layer: "spots" })).toBe("/carte?couche=street-workout");
    expect(mapHref({ layer: "coaches", sport: "boxe" })).toBe("/carte?couche=coachs&sport=boxe");
    expect(mapHref({ layer: "all", partners: true, id: "abc" })).toBe("/carte?partenaires=1&id=abc");
  });

  it("sorts each place category into its layer", () => {
    expect(placeLayer("club")).toBe("clubs");
    expect(placeLayer("street_workout")).toBe("spots");
    expect(placeLayer("shop")).toBe("shops");
    for (const category of ["gym", "studio", "school", "other"]) expect(placeLayer(category)).toBe("venues");
  });

  it("has every string in both languages", () => {
    const fr = getDictionary("fr").map;
    const en = getDictionary("en").map;
    for (const layer of EXPLORE_LAYERS) {
      expect(fr.layers[layer]).toBeTruthy();
      expect(en.layers[layer]).toBeTruthy();
    }
    expect(fr.count(10)).toBe("10 résultats");
    expect(fr.count(1)).toBe("1 résultat");
    expect(fr.sheet.viewPlace).toBe("Voir la fiche");
    expect(fr.sheet.viewProfile).toBe("Voir le profil");
    expect(fr.sheet.weekday(1)).toBe("L");
    expect(en.sheet.weekdayName(7)).toBe("Sunday");
  });

  it("links to a route by coordinates only", () => {
    expect(directionsHref({ lat: 48.7872, lng: 2.4489 })).toBe("https://www.google.com/maps/dir/?api=1&destination=48.787200,2.448900");
  });
});

describe("partner markers", () => {
  it("reads the figure of an offer for the marker's flag", () => {
    expect(offerFlag("−20 % sur l'abonnement")).toBe("−20 %");
    expect(offerFlag("-15% sur le premier mois")).toBe("−15 %");
    expect(offerFlag("Séance d'essai offerte")).toBeNull();
    expect(offerFlag(null)).toBeNull();
    expect(offerFlag("")).toBeNull();
  });

  it("draws a monogram from the brand initials, or from the name", () => {
    expect(monogram("La Halle Athlétique", "HA")).toBe("HA");
    expect(monogram("Institut Forme & Sport", "ifs")).toBe("IFS");
    expect(monogram("Quelque chose", "ABCDE")).toBe("ABC");
    expect(monogram("L'Atelier Boxe Créteil")).toBe("AB");
    expect(monogram("Team Cross 94")).toBe("TC");
    expect(monogram("Joy!")).toBe("J");
    expect(monogram("Le 131", "  ")).toBe("1");
  });

  // cast: the shared card types grow with the other screens, the map only needs these fields
  const place = (over: Partial<MapPlace>) =>
    ({
      id: over.slug ?? "p",
      slug: "p",
      name: "Salle",
      category: "gym",
      address: null,
      postalCode: null,
      city: "Créteil",
      lat: 48.78,
      lng: 2.45,
      partner: false,
      claimed: false,
      isDemo: true,
      source: "demo",
      photoPath: null,
      sports: [],
      facilities: [],
      isFree: false,
      alwaysOpen: false,
      distanceKm: null,
      ...over,
    }) as MapPlace;

  it("gives a partner its monogram and its offer, and nothing of the kind to a listed place", () => {
    const partner = placeMarker(place({ name: "La Halle Athlétique", partner: true, brandInitials: "HA", partnerOffer: "−20 % sur l'abonnement" }));
    expect(partner).toMatchObject({ kind: "venue", partner: true, monogram: "HA", offer: true, flag: "−20 %", tone: "partner", icon: "gym" });

    const gift = placeMarker(place({ name: "Boxing Club du Lac", category: "club", partner: true, partnerOffer: "Séance d'essai offerte" }));
    expect(gift).toMatchObject({ kind: "club", monogram: "BC", offer: true });
    expect(gift.flag).toBeUndefined();

    const listed = placeMarker(place({ name: "Maison Raquette", category: "shop", partnerOffer: "−50 %" }));
    expect(listed).toMatchObject({ kind: "venue", partner: false, icon: "shop", offer: false });
    expect(listed.monogram).toBeUndefined();
    expect(listed.flag).toBeUndefined();
  });

  it("works with the plain cards other maps provide (no partner details)", () => {
    const marker = placeMarker(place({ name: "Partenaire Sans Détails", partner: true }));
    expect(marker).toMatchObject({ partner: true, monogram: "PS", offer: false });
  });

  const coach = (over: Partial<MapCoach>) =>
    ({
      id: "c",
      slug: "c",
      displayName: "Alexandre Moreau",
      headline: "",
      city: "Créteil",
      lat: 48.78,
      lng: 2.45,
      photoPath: null,
      serviceRadiusKm: 10,
      atHome: true,
      atGym: false,
      outdoor: false,
      online: false,
      yearsExperience: 5,
      isDemo: true,
      sports: [],
      weekdays: [],
      minPriceCents: 3000,
      distanceKm: null,
      ...over,
    }) as MapCoach;

  it("shows a coach's price, unless the coach keeps it on request", () => {
    expect(coachMarker(coach({}), "fr")?.label).toMatch(/^30\s€$/);
    expect(coachMarker(coach({ pricesHidden: true }), "fr")?.label).toBe("");
    expect(coachMarker(coach({ minPriceCents: null }), "fr")?.label).toBe("");
  });

  it("pulses only for a coach known to accept requests", () => {
    expect(coachMarker(coach({ acceptingBookings: true }), "fr")?.live).toBe(true);
    expect(coachMarker(coach({ acceptingBookings: false }), "fr")?.live).toBe(false);
    expect(coachMarker(coach({}), "fr")?.live).toBe(false);
  });

  it("leaves out a coach with no location, and keeps the pin kinds the pages rely on", () => {
    expect(coachMarker(coach({ lat: null }), "fr")).toBeNull();
    const markers = buildMarkers({ coaches: [coach({})], venues: [place({ category: "street_workout" }), place({ slug: "s", category: "shop" })] }, "fr");
    expect(markers.map((marker) => marker.kind)).toEqual(["street_workout", "venue", "coach"]);
  });
});

describe("« À découvrir » rail", () => {
  const near = (id: string, distanceKm: number | null) => ({ id, distanceKm });
  const event = (id: string, startsOn: string, distanceKm: number): EventCard => ({ id, startsOn, distanceKm }) as EventCard;
  const today = "2026-11-30";

  it("puts partners first, then events starting soon, then whatever is nearest", () => {
    const rail = discoverRail({
      coaches: [near("coach-near", 0.2), near("coach-far", 6)],
      places: [
        { ...near("gym-near", 0.1), partner: false },
        { ...near("partner-far", 5), partner: true },
        { ...near("partner-near", 1), partner: true },
      ],
      events: [event("event-later", "2027-03-01", 0.3), event("event-soon", "2026-12-04", 9), event("event-today", "2026-11-30", 8)],
      today,
    });
    expect(rail.map((item) => item.id)).toEqual(["partner-near", "partner-far", "event-today", "event-soon", "gym-near", "coach-near", "event-later", "coach-far"]);
    expect(rail.map((item) => item.reason)).toEqual(["partner", "partner", "soon", "soon", "near", "near", "near", "near"]);
  });

  it("never lists the same thing twice and respects the limit", () => {
    const places = Array.from({ length: 30 }, (_, index) => ({ ...near(`p${index}`, index), partner: index < 8 }));
    const rail = discoverRail({ coaches: [], places, events: [], today, limit: 12 });
    expect(rail).toHaveLength(12);
    expect(new Set(rail.map((item) => item.id)).size).toBe(12);
    // the partners beyond the first five are not lost: they come back by distance
    expect(rail.filter((item) => item.reason === "partner")).toHaveLength(5);
    expect(rail.map((item) => item.id)).toContain("p5");
  });

  it("leaves out of the “soon” group what has already started or is too far ahead", () => {
    const rail = discoverRail({ coaches: [], places: [], events: [event("started", "2026-11-20", 1), event("in-a-month", "2026-12-30", 2)], today });
    expect(rail.every((item) => item.reason === "near")).toBe(true);
  });

  it("puts things without a known distance last", () => {
    const rail = discoverRail({ coaches: [near("unknown", null), near("known", 3)], places: [], events: [], today });
    expect(rail.map((item) => item.id)).toEqual(["known", "unknown"]);
  });
});

describe("partner demo data", () => {
  it("gives each partner one stable demo code", () => {
    expect(demoOfferCode("halle-athletique-creteil-demo")).toMatch(/^BU-[A-Z2-9]{4}-\d{2}$/);
    expect(demoOfferCode("a")).toBe(demoOfferCode("a"));
    expect(demoOfferCode("a")).not.toBe(demoOfferCode("b"));
  });

  it("draws a square pattern with three corner marks, the same for the same partner", () => {
    const matrix = demoCodeMatrix("halle-athletique-creteil-demo");
    expect(matrix).toHaveLength(21);
    expect(matrix.every((row) => row.length === 21)).toBe(true);
    // the three finder squares: a filled ring, an empty ring, a filled core
    for (const [top, left] of [[0, 0], [0, 14], [14, 0]] as const) {
      expect(matrix[top]![left]).toBe(true);
      expect(matrix[top + 1]![left + 1]).toBe(false);
      expect(matrix[top + 3]![left + 3]).toBe(true);
    }
    expect(demoCodeMatrix("halle-athletique-creteil-demo")).toEqual(matrix);
    expect(demoCodeMatrix("other")).not.toEqual(matrix);
  });

  it("lists online shops that are clearly not real brands, in both languages", () => {
    expect(ONLINE_SHOPS.length).toBeGreaterThan(0);
    for (const shop of ONLINE_SHOPS) {
      expect(shop.id).toMatch(/^online-/);
      expect(shop.initials).toMatch(/^[A-Z]{1,3}$/);
      expect(shop.tagline.fr && shop.tagline.en && shop.offer.fr && shop.offer.en).toBeTruthy();
    }
  });
});
