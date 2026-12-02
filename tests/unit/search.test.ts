import { describe, expect, it } from "vitest";
import { COMMUNES, DEFAULT_PLACE, distanceKm, findCommune, jitter, searchCommunes } from "@/lib/geo";
import { matchScore, rank } from "@/lib/text-search";
import { DISCIPLINE_FAMILIES, familyOfSport, familySports, groupSports } from "@/lib/disciplines";
import { languageKey, listLanguages, searchCoaches, searchVenues, type CoachCard, type VenueCard } from "@/lib/search";
import { availabilityWeekdays, buildSearchUrl, countActiveFilters, parseSearchParams } from "@/lib/search-params";

const coach = (over: Partial<CoachCard>): CoachCard => ({
  id: over.slug ?? "id",
  slug: "slug",
  displayName: "Coach",
  headline: "",
  city: "Créteil",
  lat: 48.7845,
  lng: 2.453,
  photoPath: null,
  serviceRadiusKm: 5,
  atHome: false,
  atGym: true,
  outdoor: false,
  online: false,
  atCompany: false,
  yearsExperience: null,
  isDemo: true,
  acceptingBookings: true,
  sports: [{ id: "s1", slug: "boxe", name_fr: "Boxe anglaise", name_en: "Boxing", icon: "boxing" }],
  weekdays: [1, 2, 3, 4, 5],
  minPriceCents: 5000,
  pricesHidden: false,
  monthlyPriceCents: null,
  languages: [],
  specialties: [],
  levels: [],
  sapApproved: false,
  diplomaVerified: false,
  distanceKm: null,
  ...over,
});

describe("distance", () => {
  const creteil = findCommune("Créteil")!;
  const paris = findCommune("Paris")!;
  it("is computed from real coordinates", () => {
    expect(distanceKm(creteil, creteil)).toBe(0);
    const d = distanceKm(creteil, paris);
    expect(d).toBeGreaterThan(10);
    expect(d).toBeLessThan(13);
    expect(distanceKm(paris, creteil)).toBeCloseTo(d, 6);
  });
  it("keeps a jittered coach location close to the town and stable for the same coach", () => {
    const a = jitter(creteil, "coach-a");
    expect(distanceKm(creteil, a)).toBeLessThanOrEqual(0.72);
    expect(distanceKm(creteil, a)).toBeGreaterThan(0.1);
    expect(jitter(creteil, "coach-a")).toEqual(a);
    expect(jitter(creteil, "coach-b")).not.toEqual(a);
  });
});

describe("town suggestions", () => {
  it("starts from Créteil, the launch town", () => {
    expect(DEFAULT_PLACE.name).toBe("Créteil");
    expect(COMMUNES.length).toBeGreaterThan(20);
  });
  it("matches names without accents and postcodes", () => {
    expect(searchCommunes("creteil")[0]?.name).toBe("Créteil");
    expect(searchCommunes("94700")[0]?.name).toBe("Maisons-Alfort");
    expect(searchCommunes("saint maur")[0]?.name).toBe("Saint-Maur-des-Fossés");
    expect(searchCommunes("zzzz")).toEqual([]);
  });
});

describe("coach search", () => {
  const center = { lat: 48.7845, lng: 2.453 };
  const near = coach({ slug: "near", displayName: "Near" });
  const far = coach({ slug: "far", displayName: "Far", lat: 48.859, lng: 2.347, minPriceCents: 3000 });
  const yoga = coach({ slug: "yoga", displayName: "Yoga", sports: [{ id: "s2", slug: "yoga", name_fr: "Yoga", name_en: "Yoga", icon: "flower" }] });
  const nowhere = coach({ slug: "nowhere", displayName: "Nowhere", lat: null, lng: null });

  it("sorts nearest first and puts coaches without a location last", () => {
    expect(searchCoaches([nowhere, far, near], { center }).map((c) => c.slug)).toEqual(["near", "far", "nowhere"]);
  });
  it("filters by sport", () => {
    expect(searchCoaches([near, yoga], { center, sport: "yoga" }).map((c) => c.slug)).toEqual(["yoga"]);
  });
  it("filters by distance using the computed distance", () => {
    const result = searchCoaches([near, far, nowhere], { center, radiusKm: 5 });
    expect(result.map((c) => c.slug)).toEqual(["near"]);
    expect(result[0]?.distanceKm).toBeLessThan(0.01);
  });
  it("filters by maximum price", () => {
    expect(searchCoaches([near, far], { center, maxPriceCents: 4000 }).map((c) => c.slug)).toEqual(["far"]);
    expect(searchCoaches([coach({ slug: "free", minPriceCents: null })], { center, maxPriceCents: 4000 })).toEqual([]);
  });
});

describe("advanced coach filters", () => {
  const sport = (slug: string) => ({ id: slug, slug, name_fr: slug, name_en: slug, icon: "dumbbell" });
  const boxer = coach({ slug: "boxer" });
  const judoka = coach({ slug: "judoka", sports: [sport("judo")] });
  const yogi = coach({ slug: "yogi", sports: [sport("yoga")] });

  it("keeps the coaches of a whole family, and nobody for a family without sports", () => {
    expect(searchCoaches([boxer, judoka, yogi], { sports: ["boxe", "judo", "karate"] }).map((c) => c.slug)).toEqual(["boxer", "judoka"]);
    expect(searchCoaches([boxer, judoka, yogi], { sports: [] })).toEqual([]);
    expect(searchCoaches([boxer, judoka, yogi], { sports: null })).toHaveLength(3);
  });
  it("lets a single discipline take precedence over its family", () => {
    expect(searchCoaches([boxer, judoka, yogi], { sport: "judo", sports: ["boxe", "judo"] }).map((c) => c.slug)).toEqual(["judoka"]);
  });
  it("matches a spoken language without case or accents", () => {
    const bilingual = coach({ slug: "bilingual", languages: ["Français", "Anglais"] });
    const french = coach({ slug: "french", languages: ["français"] });
    expect(searchCoaches([bilingual, french], { language: "anglais" }).map((c) => c.slug)).toEqual(["bilingual"]);
    expect(searchCoaches([bilingual, french], { language: " FRANCAIS " }).map((c) => c.slug)).toEqual(["bilingual", "french"]);
    expect(languageKey("  Portugais  du Brésil ")).toBe("portugais du bresil");
  });
  it("lists the languages actually spoken, the most common first", () => {
    const list = listLanguages([{ languages: ["Français", "Anglais"] }, { languages: ["français", "Wolof", "Wolof"] }, { languages: [] }]);
    expect(list.map((entry) => [entry.key, entry.count])).toEqual([
      ["francais", 2],
      ["anglais", 1],
      ["wolof", 1],
    ]);
    expect(list[0]?.label).toBe("Français");
  });
  it("keeps only coaches whose SAP document was approved when the tax credit is asked for", () => {
    const sap = coach({ slug: "sap", sapApproved: true });
    expect(searchCoaches([sap, boxer], { sapOnly: true }).map((c) => c.slug)).toEqual(["sap"]);
    expect(searchCoaches([sap, boxer], { sapOnly: false })).toHaveLength(2);
  });
  it("filters on a checked qualification and on a monthly package", () => {
    const checked = coach({ slug: "checked", diplomaVerified: true });
    const monthly = coach({ slug: "monthly", monthlyPriceCents: 14900 });
    expect(searchCoaches([checked, monthly], { diplomaOnly: true }).map((c) => c.slug)).toEqual(["checked"]);
    expect(searchCoaches([checked, monthly], { monthlyOnly: true }).map((c) => c.slug)).toEqual(["monthly"]);
  });
  it("finds coaches who come to a company", () => {
    const corporate = coach({ slug: "corporate", atCompany: true, atGym: false });
    expect(searchCoaches([corporate, boxer], { location: "company" }).map((c) => c.slug)).toEqual(["corporate"]);
    expect(searchCoaches([corporate, boxer], { location: "gym" }).map((c) => c.slug)).toEqual(["boxer"]);
  });
  it("keeps a coach who hides their prices in every budget search, and lists them last by price", () => {
    const onRequest = coach({ slug: "on-request", minPriceCents: null, pricesHidden: true });
    const cheap = coach({ slug: "cheap", minPriceCents: 3000 });
    // whatever the budget: being listed must not reveal anything about the hidden amount
    expect(searchCoaches([onRequest, cheap], { maxPriceCents: 9000 }).map((c) => c.slug).sort()).toEqual(["cheap", "on-request"]);
    expect(searchCoaches([onRequest, cheap], { maxPriceCents: 1000 }).map((c) => c.slug)).toEqual(["on-request"]);
    // a coach with no service at all (and nothing hidden) still drops out of a budget search
    expect(searchCoaches([coach({ slug: "no-service", minPriceCents: null })], { maxPriceCents: 9000 })).toEqual([]);
    expect(searchCoaches([onRequest, cheap, boxer], { sort: "price" }).map((c) => c.slug)).toEqual(["cheap", "boxer", "on-request"]);
  });
});

describe("budget, level and speciality", () => {
  it("keeps the coaches whose prices fall in the chosen range", () => {
    const a = coach({ slug: "a", minPriceCents: 3000, monthlyPriceCents: 20000, levels: ["beginner"], specialties: ["Perte de poids"] });
    const b = coach({ slug: "b", minPriceCents: 9000, monthlyPriceCents: null });
    const slugs = (filters: Parameters<typeof searchCoaches>[1]) => searchCoaches([a, b], filters).map((c) => c.slug);
    expect(slugs({ minPriceCents: 5000 })).toEqual(["b"]);
    expect(slugs({ minPriceCents: 2000, maxPriceCents: 4000 })).toEqual(["a"]);
    expect(slugs({ maxMonthlyCents: 30000 })).toEqual(["a"]);
    expect(slugs({ level: "beginner" })).toEqual(["a"]);
    expect(slugs({ specialty: "perte de poids" })).toEqual(["a"]);
  });
});

describe("keyword search", () => {
  it("ignores case, accents and spaces, and accepts part of a word", () => {
    for (const query of ["ines", "BENALI", "  inès   benali ", "benali ines", "nal"]) expect(matchScore(query, "Inès Benali")).toBeGreaterThan(0);
    expect(matchScore("streetworkout", "Spot du lac", ["Street Workout"])).toBeGreaterThan(0);
    expect(matchScore("natation", "Inès Benali", ["Yoga"])).toBe(0);
  });
  it("puts a name before a mention", () => {
    expect(rank(["b", "a"], (x) => matchScore("yoga", x === "a" ? "Yoga Club" : "Salle", ["yoga"]))).toEqual(["a", "b"]);
  });
  it("opens the new category from a link shared before", () => {
    expect(parseSearchParams({ famille: "yoga" }).family).toBe("mouvement");
  });
});

describe("discipline families", () => {
  const sports = [
    { slug: "boxe", group_key: "combat" },
    { slug: "musculation", group_key: "force" },
    { slug: "judo", group_key: "combat" },
    { slug: "marche", group_key: null },
    { slug: "inconnu", group_key: "does-not-exist" },
  ];
  it("has unique keys and both languages for every family", () => {
    expect(new Set(DISCIPLINE_FAMILIES.map((family) => family.key)).size).toBe(DISCIPLINE_FAMILIES.length);
    for (const family of DISCIPLINE_FAMILIES) {
      expect(family.key).toMatch(/^[a-z0-9-]+$/);
      expect(family.fr.length).toBeGreaterThan(0);
      expect(family.en.length).toBeGreaterThan(0);
      expect(family.icon.length).toBeGreaterThan(0);
    }
  });
  it("groups sports by family in the family order, then the ungrouped ones on their own", () => {
    const groups = groupSports(sports);
    expect(groups.map((group) => [group.family?.key ?? null, group.sports.map((sport) => sport.slug)])).toEqual([
      ["force", ["musculation"]],
      ["combat", ["boxe", "judo"]],
      [null, ["marche"]],
      [null, ["inconnu"]],
    ]);
  });
  it("gives the sports of a family and the family of a sport", () => {
    expect(familySports(sports, "combat")).toEqual(["boxe", "judo"]);
    expect(familySports(sports, "balle")).toEqual([]);
    expect(familySports(sports, null)).toEqual([]);
    expect(familyOfSport(sports, "judo")?.key).toBe("combat");
    expect(familyOfSport(sports, "marche")).toBeNull();
    expect(familyOfSport(sports, "inconnu")).toBeNull();
  });
});

describe("venue search", () => {
  const venue = (over: Partial<VenueCard>): VenueCard => ({
    id: over.slug ?? "v",
    slug: "v",
    name: "V",
    category: "gym",
    address: null,
    postalCode: null,
    city: "Créteil",
    lat: 48.79,
    lng: 2.45,
    partner: false,
    claimed: false,
    isDemo: false,
    source: "osm",
    photoPath: null,
    sports: [],
    facilities: [],
    isFree: false,
    alwaysOpen: false,
    distanceKm: null,
    ...over,
  });
  it("lists official partners first, then by distance", () => {
    const result = searchVenues([venue({ slug: "a" }), venue({ slug: "partner", partner: true, lat: 48.85, lng: 2.35 })], { center: { lat: 48.7845, lng: 2.453 } });
    expect(result.map((v) => v.slug)).toEqual(["partner", "a"]);
  });
});

describe("search URL", () => {
  it("round-trips the whole search state", () => {
    const url = buildSearchUrl({
      sport: "boxe",
      place: { name: "Vincennes", lat: 48.8475, lng: 2.4392 },
      radiusKm: 5,
      maxPrice: 50,
      minPrice: 20,
      minMonthly: 100,
      maxMonthly: 400,
      specialty: "Perte de poids",
      level: "beginner",
      q: "léa",
      kind: "coaches",
      availability: "weekend",
      location: "outdoor",
      language: "Anglais",
      sap: true,
      diploma: true,
      monthly: true,
      sort: "price",
    });
    const params = Object.fromEntries(new URL(url, "http://x").searchParams);
    expect(params).toMatchObject({ sport: "boxe", rayon: "5", prix: "50", prix_min: "20", abo_min: "100", abo: "400", niveau: "beginner", type: "coachs", dispo: "weekend", lieu: "exterieur", langue: "anglais", sap: "1", diplome: "1", forfait: "1", tri: "prix" });
    expect(parseSearchParams(params)).toEqual({
      sport: "boxe",
      family: null,
      place: { name: "Vincennes", lat: 48.8475, lng: 2.4392, isMe: false },
      radiusKm: 5,
      maxPrice: 50,
      minPrice: 20,
      minMonthly: 100,
      maxMonthly: 400,
      specialty: "perte de poids",
      level: "beginner",
      q: "léa",
      kind: "coaches",
      availability: "weekend",
      location: "outdoor",
      language: "anglais",
      sap: true,
      diploma: true,
      monthly: true,
      sort: "price",
    });
  });
  it("keeps a discipline family in the URL, unless a single discipline is chosen", () => {
    expect(buildSearchUrl({ family: "combat" })).toBe("/recherche?famille=combat");
    expect(parseSearchParams({ famille: "combat" })).toMatchObject({ family: "combat", sport: null });
    expect(buildSearchUrl({ family: "combat", sport: "judo" })).toBe("/recherche?sport=judo");
    expect(parseSearchParams({ famille: "combat", sport: "judo" })).toMatchObject({ family: null, sport: "judo" });
    expect(parseSearchParams({ famille: "nope" }).family).toBeNull();
  });
  it("reads the company place and counts the advanced filters that are set", () => {
    const state = parseSearchParams({ lieu: "entreprise", sap: "1", langue: "Wolof", sport: "boxe" });
    expect(state).toMatchObject({ location: "company", sap: true, language: "wolof", diploma: false, monthly: false });
    expect(countActiveFilters(state)).toBe(3);
    expect(countActiveFilters(parseSearchParams({ sport: "boxe", ville: "Vincennes" }))).toBe(0);
  });
  it("filters coaches by working days and by where they train, and can sort by price", () => {
    const weekend = coach({ slug: "weekend", weekdays: [6, 7], outdoor: true, minPriceCents: 6000 });
    const weekdays = coach({ slug: "weekdays", weekdays: [1, 3], minPriceCents: 3000 });
    expect(searchCoaches([weekend, weekdays], { weekdays: availabilityWeekdays("weekend", 2) }).map((c) => c.slug)).toEqual(["weekend"]);
    expect(searchCoaches([weekend, weekdays], { weekdays: availabilityWeekdays("today", 3) }).map((c) => c.slug)).toEqual(["weekdays"]);
    expect(searchCoaches([weekend, weekdays], { location: "outdoor" }).map((c) => c.slug)).toEqual(["weekend"]);
    expect(searchCoaches([weekend, weekdays], { sort: "price" }).map((c) => c.slug)).toEqual(["weekdays", "weekend"]);
  });
  it("defaults to Créteil and ignores invalid input", () => {
    const state = parseSearchParams({ sport: "<script>", lat: "999", lng: "abc", rayon: "7", prix: "-1", langue: "<b>", sap: "yes", lieu: "lune", famille: "<x>" });
    expect(state.place.name).toBe("Créteil");
    expect(state).toMatchObject({ sport: null, family: null, radiusKm: null, maxPrice: null, language: null, sap: false, location: null });
    expect(buildSearchUrl({})).toBe("/recherche");
  });
  it("accepts a known town by name alone", () => {
    expect(parseSearchParams({ ville: "Vincennes" }).place.lat).toBeCloseTo(48.847, 2);
  });
});
