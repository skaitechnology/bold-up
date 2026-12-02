import { describe, expect, it } from "vitest";
import {
  BALL_SPORTS,
  CANCEL_FEE_PCTS,
  CANCEL_FREE_HOURS,
  COACH_FIELD_KEYS,
  COACH_LANGUAGES,
  COACH_PLACE_FORMATS,
  COACH_PLANS,
  COACH_SPECIALTIES,
  CONTACT_SPORTS,
  DEFAULT_CANCEL_POLICY,
  IDF_DEPARTMENTS,
  OPTIONAL_COACH_FIELDS,
  REQUIRED_COACH_FIELDS,
  TRAVEL_MODES,
  ageOn,
  arePricesHidden,
  cancellationFeeCents,
  cleanDepartments,
  cleanFieldKeys,
  coachLanguageLabel,
  coachPlaceFormats,
  coachPlan,
  coachSpecialtyLabel,
  departmentName,
  estimateContributionsCents,
  estimateEarnings,
  estimateNetCents,
  groupLanguages,
  groupSpecialties,
  hasApprovedSap,
  isCancellationFree,
  isCoachPlan,
  isFieldHidden,
  showsField,
  splitFreeList,
  visitorView,
  withFieldKey,
} from "@/lib/domain";
import { blockedHoursOf, gridHours, isOpenHour, openMinutesBetween, parisInstant, parisMinutes } from "@/components/pro/agenda-utils";
import {
  flagsFromRow,
  formatColumns,
  languagesToStore,
  mergeOwnedKeys,
  onboardingGaps,
  parcoursFromRow,
  parseEuros,
  presetRules,
  specialtiesToStore,
  splitName,
  whereFromRow,
  ONBOARDING_GAP_KEYS,
  isBirthDate,
  isPhone,
  onboardingStatus,
  parseYears,
  presetsFromRules,
  stepToShow,
} from "@/components/pro/profile-draft";
import { mergeDraft, type OnboardingDraft } from "@/components/pro/onboarding-draft";
import { readNotificationPrefs, readSocials, socialUrl } from "@/components/pro/settings";
import { clientSummaries, dailyFigures, explorerWindow, monthFigures, monthlyFigures, percentChange, recentTransactions, weeklyFigures, type StatSession } from "@/components/pro/stats";
import { applyImprintAction, demoPayout, nextImprintState, readImprints } from "@/lib/demo/pro";

describe("coach vocabulary", () => {
  it("lists the thirteen fields a coach can hide or leave out, as the database contract names them", () => {
    expect([...COACH_FIELD_KEYS]).toEqual([
      "photo",
      "birth_date",
      "bio",
      "palmares",
      "interventions",
      "specialties",
      "languages",
      "formats",
      "travel_modes",
      "departments",
      "radius",
      "school",
      "prices",
    ]);
    for (const key of [...OPTIONAL_COACH_FIELDS, ...REQUIRED_COACH_FIELDS]) expect(COACH_FIELD_KEYS).toContain(key);
    // a field is either required (unless hidden) or optional, never both
    expect(OPTIONAL_COACH_FIELDS.filter((key) => (REQUIRED_COACH_FIELDS as readonly string[]).includes(key))).toEqual([]);
  });

  it("keeps the prototype's option lists", () => {
    // eleven chips plus « Autres », which is free text and therefore not a stored key
    expect(COACH_SPECIALTIES).toHaveLength(11);
    expect(BALL_SPORTS).toHaveLength(11);
    expect(CONTACT_SPORTS).toHaveLength(10);
    expect(COACH_LANGUAGES).toHaveLength(7);
    expect(TRAVEL_MODES.map((mode) => mode.key)).toEqual(["car", "transit"]);
    expect(IDF_DEPARTMENTS.map((department) => department.code).sort()).toEqual(["75", "77", "78", "91", "92", "93", "94", "95"]);
    expect(COACH_PLACE_FORMATS.map((format) => format.column)).toEqual(["at_gym", "at_home", "outdoor", "online", "at_company"]);
  });

  it("never reuses a key across the speciality lists", () => {
    const keys = [...COACH_SPECIALTIES, ...BALL_SPORTS, ...CONTACT_SPORTS].map((entry) => entry.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("translates known keys and shows the coach's own words as typed", () => {
    expect(coachSpecialtyLabel("weight_loss", "fr")).toBe("Perte de poids");
    expect(coachSpecialtyLabel("weight_loss", "en")).toBe("Weight loss");
    expect(coachSpecialtyLabel("bjj", "fr")).toBe("Jiu-jitsu (JJB)");
    expect(coachSpecialtyLabel("Suivi sportif ados", "fr")).toBe("Suivi sportif ados");
    expect(coachLanguageLabel("pt", "fr")).toBe("Portugais");
    expect(coachLanguageLabel("Russe", "en")).toBe("Russe");
    expect(departmentName("94")).toBe("Val-de-Marne");
    expect(departmentName("13")).toBe("13");
  });

  it("splits what is stored into the chips, the sub-lists and the free entries", () => {
    expect(groupSpecialties(["weight_loss", "ball_sports", "padel", "mma", "Pilates", "Pilates", " "])).toEqual({
      main: ["weight_loss", "ball_sports"],
      ball: ["padel"],
      contact: ["mma"],
      other: ["Pilates"],
    });
    expect(groupLanguages(["fr", "Russe", "en"])).toEqual({ known: ["fr", "en"], other: ["Russe"] });
    expect(splitFreeList("Russe,  Wolof ; Vietnamien\nRusse,,")).toEqual(["Russe", "Wolof", "Vietnamien"]);
    expect(cleanDepartments(["94", "13", "75", 94])).toEqual(["75", "94"]);
  });

  it("reads the offered formats from the boolean columns", () => {
    expect(coachPlaceFormats({ at_gym: true, at_home: false, online: true, at_company: true })).toEqual(["gym", "online", "company"]);
    expect(coachPlaceFormats({})).toEqual([]);
  });
});

describe("BoldUP Pro plans", () => {
  it("are Starter 29 €, Pro 49 € and Premium 69 € a month", () => {
    expect(COACH_PLANS.map((plan) => [plan.name, plan.priceCents])).toEqual([
      ["Starter", 2900],
      ["Pro", 4900],
      ["Premium", 6900],
    ]);
    expect(coachPlan("pro").description.fr).toBe("Boost carte live + statistiques avancées");
  });
  it("fall back to Pro for a value the application does not know", () => {
    expect(coachPlan("gold").key).toBe("pro");
    expect(coachPlan(null).key).toBe("pro");
    expect(isCoachPlan("premium")).toBe(true);
    expect(isCoachPlan("free")).toBe(false);
  });
});

describe("cancellation policy", () => {
  it("offers 12, 24 or 48 hours and 50 or 100 %, 24 h and 100 % by default", () => {
    expect([...CANCEL_FREE_HOURS]).toEqual([12, 24, 48]);
    expect([...CANCEL_FEE_PCTS]).toEqual([50, 100]);
    expect(DEFAULT_CANCEL_POLICY).toEqual({ freeHours: 24, feePct: 100 });
  });
  it("computes what a late cancellation costs", () => {
    expect(cancellationFeeCents(4500, 100)).toBe(4500);
    expect(cancellationFeeCents(4500, 50)).toBe(2250);
    expect(cancellationFeeCents(4500, 30)).toBe(4500); // unknown share: the default policy applies
  });
  it("knows whether cancelling is still free", () => {
    const now = new Date("2026-11-09T08:00:00Z");
    expect(isCancellationFree("2026-11-10T08:00:00Z", 24, now)).toBe(true);
    expect(isCancellationFree("2026-11-10T07:59:00Z", 24, now)).toBe(false);
    expect(isCancellationFree("2026-11-10T07:59:00Z", 12, now)).toBe(true);
  });
});

describe("earnings estimate", () => {
  it("keeps 78.8 % of the gross amount", () => {
    expect(estimateNetCents(10000)).toBe(7880);
    expect(estimateContributionsCents(10000)).toBe(2120);
    expect(estimateNetCents(189000)).toBe(148932); // the prototype's « 1 890 € · net ≈ 1 490 € »
    expect(estimateNetCents(-5)).toBe(0);
  });

  it("reproduces the prototype's Monday: 135 € gross, 29 € of contributions, 106 € net, 4 h, 27 €/h", () => {
    const monday = [
      { duration_min: 60, price_cents: 4500 },
      { duration_min: 45, price_cents: 4500 },
      { duration_min: 60, price_cents: 4500 },
    ];
    const estimate = estimateEarnings(monday);
    expect(estimate.sessions).toBe(3);
    expect(estimate.grossCents).toBe(13500);
    expect(Math.round(estimate.contributionsCents / 100)).toBe(29);
    expect(Math.round(estimate.netCents / 100)).toBe(106);
    expect(estimate.grossCents).toBe(estimate.netCents + estimate.contributionsCents);
    expect(estimate.travelMinutes).toBe(75); // 25 minutes per session
    expect(estimate.totalMinutes).toBe(240);
    expect(Math.round((estimate.hourlyNetCents ?? 0) / 100)).toBe(27);
  });

  it("gives no hourly figure for a day without a session", () => {
    expect(estimateEarnings([])).toMatchObject({ sessions: 0, grossCents: 0, netCents: 0, totalMinutes: 0, hourlyNetCents: null });
  });
});

describe("what a visitor sees", () => {
  const coach = {
    photo_path: "c/p.jpg",
    birth_date: "1994-05-20",
    bio: "  Coach diplômée d'État.  ",
    palmares: "Championne régionale 2022",
    interventions: "Atelier en entreprise",
    specialties: ["weight_loss", "Pilates"],
    languages: ["fr", "en"],
    at_gym: true,
    at_home: true,
    online: false,
    travel_modes: ["car", "bike"],
    departments: ["94", "75"],
    service_radius_km: 10,
    training_school: "https://ecole.example",
    monthly_price_cents: 14900,
    monthly_sessions: 8,
    prices_hidden: false,
    hidden_fields: [] as string[],
    not_provided: [] as string[],
  };

  it("shows everything when nothing is hidden", () => {
    expect(visitorView(coach)).toEqual({
      photoPath: "c/p.jpg",
      birthDate: "1994-05-20",
      bio: "Coach diplômée d'État.",
      palmares: "Championne régionale 2022",
      interventions: "Atelier en entreprise",
      specialties: ["weight_loss", "Pilates"],
      languages: ["fr", "en"],
      formats: ["gym", "home"],
      travelModes: ["car"],
      departments: ["75", "94"],
      radiusKm: 10,
      school: "https://ecole.example",
      pricesShown: true,
      monthlyPriceCents: 14900,
      monthlySessions: 8,
    });
  });

  it("never returns a hidden field, although the row still holds it", () => {
    const view = visitorView({ ...coach, hidden_fields: [...COACH_FIELD_KEYS] });
    expect(view).toEqual({
      photoPath: null,
      birthDate: null,
      bio: "",
      palmares: "",
      interventions: "",
      specialties: [],
      languages: [],
      formats: [],
      travelModes: [],
      departments: [],
      radiusKm: null,
      school: null,
      pricesShown: false,
      monthlyPriceCents: null,
      monthlySessions: null,
    });
  });

  it("hides one field at a time", () => {
    const view = visitorView({ ...coach, hidden_fields: ["palmares", "radius"] });
    expect(view.palmares).toBe("");
    expect(view.radiusKm).toBeNull();
    expect(view.interventions).toBe("Atelier en entreprise");
    expect(view.pricesShown).toBe(true);
  });

  it("treats « non renseigné » like hidden, for optional fields only", () => {
    const view = visitorView({ ...coach, not_provided: ["languages", "bio", "prices"] });
    expect(view.languages).toEqual([]);
    expect(view.bio).toBe("Coach diplômée d'État."); // the introduction is not optional
    expect(view.pricesShown).toBe(true);
  });

  it("shows « Prix sur demande » with either flag", () => {
    expect(arePricesHidden({ prices_hidden: true })).toBe(true);
    expect(arePricesHidden({ hidden_fields: ["prices"] })).toBe(true);
    expect(arePricesHidden({ hidden_fields: ["bio"] })).toBe(false);
    expect(visitorView({ ...coach, prices_hidden: true }).monthlyPriceCents).toBeNull();
    expect(isFieldHidden({ prices_hidden: true }, "bio")).toBe(false);
    expect(showsField({ hidden_fields: ["bio"] }, "bio")).toBe(false);
  });

  it("only ever stores known keys, once, in a stable order", () => {
    expect(cleanFieldKeys(["prices", "photo", "photo", "hack", 3])).toEqual(["photo", "prices"]);
    expect(withFieldKey(["prices"], "bio", true)).toEqual(["bio", "prices"]);
    expect(withFieldKey(["bio", "prices"], "bio", false)).toEqual(["prices"]);
    expect(withFieldKey(null, "bio", false)).toEqual([]);
  });

  it("computes an age without leaking the date", () => {
    expect(ageOn("1994-05-20", "2026-11-30")).toBe(32);
    expect(ageOn("1994-12-01", "2026-11-30")).toBe(31);
    expect(ageOn(null, "2026-11-30")).toBeNull();
    expect(ageOn("2020-01-01", "2026-11-30")).toBeNull();
  });

  it("gives the SAP badge to an approved document only, never to a declaration", () => {
    expect(hasApprovedSap([{ type_code: "sap", status: "awaiting_review" }])).toBe(false);
    expect(hasApprovedSap([{ type_code: "insurance", status: "approved" }])).toBe(false);
    expect(hasApprovedSap([{ type_code: "sap", status: "approved" }])).toBe(true);
  });
});

// ================================================================ forms and figures (src/components/pro)

describe("profile forms", () => {
  it("turns the stored row into what the form edits, and back", () => {
    const value = parcoursFromRow({ palmares: "Titre 2022", specialties: ["weight_loss", "ball_sports", "padel", "Pilates", "Yoga doux"], languages: ["fr", "Russe"] });
    expect(value.specialties).toEqual(["weight_loss", "ball_sports", "padel"]);
    expect(value.otherSpecialtiesOn).toBe(true);
    expect(value.otherSpecialties).toBe("Pilates, Yoga doux");
    expect(specialtiesToStore(value)).toEqual(["weight_loss", "ball_sports", "padel", "Pilates", "Yoga doux"]);
    expect(languagesToStore(value)).toEqual(["fr", "Russe"]);
  });

  it("drops a sub-sport when its family is no longer selected, and the free text when « Autres » is off", () => {
    expect(specialtiesToStore({ specialties: ["weight_loss", "padel", "mma", "contact_sports"], otherSpecialtiesOn: false, otherSpecialties: "Pilates" })).toEqual([
      "weight_loss",
      "contact_sports",
      "mma",
    ]);
  });

  it("maps the place formats to the five boolean columns", () => {
    expect(formatColumns(["gym", "company"])).toEqual({ at_gym: true, at_home: false, outdoor: false, online: false, at_company: true });
    const where = whereFromRow({ city: "Créteil", lat: 48.78, lng: 2.45, at_home: true, online: true, travel_modes: ["transit", "boat"], departments: ["94"], service_radius_km: 8 });
    expect(where.place?.name).toBe("Créteil");
    expect(where.placeChanged).toBe(false);
    expect(where.formats).toEqual(["home", "online"]);
    expect(where.travelModes).toEqual(["transit"]);
    expect(where.radius).toBe(8);
    expect(whereFromRow({}).place).toBeNull();
  });

  it("keeps the other forms' keys when one form saves its own", () => {
    expect(mergeOwnedKeys(["bio", "radius", "prices"], ["formats", "radius", "school"], ["school", "bio"])).toEqual(["bio", "school", "prices"]);
    expect(flagsFromRow({ hidden_fields: ["bio"], prices_hidden: true, not_provided: ["school", "hack"] })).toEqual({ hidden: ["bio", "prices"], skipped: ["school"] });
  });

  it("builds weekly hours from the onboarding presets", () => {
    expect(presetRules(["weekend"])).toEqual([
      { weekday: 6, start_time: "09:00", end_time: "13:00" },
      { weekday: 7, start_time: "09:00", end_time: "13:00" },
    ]);
    expect(presetRules(["mornings", "evenings"])).toHaveLength(10);
    expect(presetRules(["nights"])).toEqual([]);
  });

  it("reads names and amounts typed by hand", () => {
    expect(splitName("Léa Fontaine")).toEqual({ firstName: "Léa", lastName: "Fontaine" });
    expect(splitName("Jean Paul Martin")).toEqual({ firstName: "Jean Paul", lastName: "Martin" });
    expect(splitName("Léa")).toEqual({ firstName: "Léa", lastName: "" });
    expect(parseEuros("45")).toBe(45);
    expect(parseEuros("45,50 €")).toBe(45.5);
    expect(parseEuros("")).toBeNull();
    expect(parseEuros("abc")).toBeNull();
  });
});

describe("onboarding validation", () => {
  const complete = {
    hasPhoto: true,
    firstName: "Léa",
    lastName: "Fontaine",
    birthDate: "1994-03-12",
    phone: "06 12 34 56 78",
    address: "1 rue des Écoles",
    postalCode: "94000",
    addressCity: "Créteil",
    years: "8",
    bio: "Coach diplômée d'État depuis 8 ans, spécialisée en remise en forme.",
    sports: ["id"],
    hasDiploma: true,
    hasCity: true,
    formats: ["gym"],
    departments: ["75"],
    hasHours: true,
    sessionPrice: 45,
  };
  it("lets a complete profile through", () => {
    expect(onboardingGaps(complete)).toEqual([]);
  });
  it("lists what is missing in the order of the screen, so the first gap is the one to scroll to", () => {
    expect(onboardingGaps({ ...complete, hasPhoto: false, bio: "Trop court", departments: [], sessionPrice: null })).toEqual(["photo", "bio", "departments", "prices"]);
    expect(onboardingGaps({ ...complete, firstName: " ", sports: [], hasHours: false, sessionPrice: 0 })).toEqual(["first_name", "sports", "hours", "prices"]);
  });
  it("asks for everything on an empty profile", () => {
    const empty = { hasPhoto: false, firstName: "", lastName: "", birthDate: "", phone: "", address: "", postalCode: "", addressCity: "", years: "", bio: "", sports: [], hasDiploma: false, hasCity: false, formats: [], departments: [], hasHours: false, sessionPrice: null };
    expect(onboardingGaps(empty)).toHaveLength(ONBOARDING_GAP_KEYS.length);
  });
});

describe("onboarding details", () => {
  it("accepts a real date, phone and number of years, and nothing half typed", () => {
    expect(isBirthDate("1994-03-12", "2026-12-02")).toBe(true);
    for (const value of ["", "0002-03-12", "1919-12-31", "2026-12-03", "12/03/1994"]) expect(isBirthDate(value, "2026-12-02"), value).toBe(false);
    expect(isPhone("+33 6 12 34 56 78")).toBe(true);
    for (const value of ["", "06 12", "appelez-moi"]) expect(isPhone(value), value).toBe(false);
    expect([parseYears("0"), parseYears(" 8 "), parseYears("61"), parseYears(""), parseYears("2,5")]).toEqual([0, 8, null, null, null]);
  });
  it("recognises hours made of presets, and leaves hours set by hand alone", () => {
    expect(presetsFromRules([])).toEqual([]);
    expect(presetsFromRules(presetRules(["mornings", "weekend"]))).toEqual(["mornings", "weekend"]);
    // the database answers with seconds
    expect(presetsFromRules(presetRules(["evenings"]).map((rule) => ({ ...rule, start_time: `${rule.start_time}:00`, end_time: `${rule.end_time}:00` })))).toEqual(["evenings"]);
    expect(presetsFromRules([...presetRules(["mornings"]), { weekday: 6, start_time: "10:00", end_time: "11:00" }])).toBeNull();
    expect(presetsFromRules([{ weekday: 1, start_time: "07:00", end_time: "12:00" }])).toBeNull();
  });
  it("gives a draft back after a reload, and ignores one it cannot read", () => {
    const saved = { firstName: "Léa", bio: "", sportIds: ["a"], presets: [], phone: "" } as unknown as OnboardingDraft;
    expect(mergeDraft(saved, null)).toBe(saved);
    expect(mergeDraft(saved, "{oops")).toBe(saved);
    expect(mergeDraft(saved, JSON.stringify({ bio: "En cours", sportIds: ["a", "b"], phone: null, presets: "x", other: 1 }))).toEqual({ ...saved, bio: "En cours", sportIds: ["a", "b"] });
  });
});

describe("where a coach stands in the onboarding", () => {
  const all = { profile: true, documents: true };
  it("shows one status, from the application and what is missing", () => {
    expect(onboardingStatus("draft", { profile: false, documents: false })).toBe("incomplete");
    expect(onboardingStatus("draft", { profile: false, documents: true })).toBe("incomplete");
    expect(onboardingStatus("draft", { profile: true, documents: false })).toBe("documents");
    expect(onboardingStatus("draft", all)).toBe("ready");
    expect(onboardingStatus("awaiting_review", all)).toBe("pending");
    expect(onboardingStatus("approved", all)).toBe("approved");
    expect(onboardingStatus("changes_requested", { profile: true, documents: false })).toBe("changes");
    expect(onboardingStatus("rejected", all)).toBe("refused");
    expect(onboardingStatus("suspended", all)).toBe("refused");
  });
  it("opens a step only when the previous one is complete, whatever the address asks for", () => {
    expect(stepToShow("documents", "draft", { profile: false, documents: false })).toBe("profile");
    expect(stepToShow("validation", "draft", { profile: false, documents: true })).toBe("profile");
    expect(stepToShow("validation", "draft", { profile: true, documents: false })).toBe("documents");
    expect(stepToShow(undefined, "draft", { profile: true, documents: false })).toBe("documents");
    expect(stepToShow("profil", "draft", all)).toBe("profile");
    expect(stepToShow("validation", "draft", all)).toBe("review");
    expect(stepToShow("n'importe quoi", "draft", all)).toBe("review");
  });
  it("lets corrections be made, and locks the application during the review", () => {
    expect(stepToShow("profil", "changes_requested", all)).toBe("profile");
    expect(stepToShow("profil", "awaiting_review", all)).toBe("review");
  });
});

describe("agenda time arithmetic", () => {
  it("places an hour on the clocks of Paris, in winter and in summer", () => {
    expect(parisInstant("2026-11-09", 9).toISOString()).toBe("2026-11-09T08:00:00.000Z");
    expect(parisInstant("2026-07-01", 9, 30).toISOString()).toBe("2026-07-01T07:30:00.000Z");
    expect(parisMinutes("2026-11-09T08:00:00Z")).toBe(9 * 60);
    expect(parisMinutes("2026-07-01T16:45:00Z")).toBe(18 * 60 + 45);
  });

  const rules = [
    { weekday: 1, start_time: "07:00:00", end_time: "10:00:00" },
    { weekday: 1, start_time: "17:30:00", end_time: "21:00:00" },
    { weekday: 6, start_time: "09:00:00", end_time: "13:00:00" },
  ];
  it("knows which hours the weekly rules open", () => {
    // 2026-11-09 is a Monday
    expect(isOpenHour(rules, "2026-11-09", 7)).toBe(true);
    expect(isOpenHour(rules, "2026-11-09", 10)).toBe(false);
    expect(isOpenHour(rules, "2026-11-09", 17)).toBe(true); // 17:30 starts inside that hour
    expect(isOpenHour(rules, "2026-11-10", 8)).toBe(false);
    expect(isOpenHour(rules, "2026-11-14", 12)).toBe(true);
  });
  it("shows 8 h to 20 h, widened to the opening hours and to the sessions", () => {
    expect(gridHours([], [])).toEqual({ first: 8, last: 20 });
    expect(gridHours(rules, [])).toEqual({ first: 7, last: 20 });
    expect(gridHours([], [{ startsAt: "2026-11-09T20:30:00Z", endsAt: "2026-11-09T21:30:00Z" }])).toEqual({ first: 8, last: 22 });
  });
  it("lists the blocked hours of a day", () => {
    const blocks = [
      { starts_at: "2026-11-10T11:00:00Z", ends_at: "2026-11-10T12:00:00Z" },
      { starts_at: "2026-11-12T11:00:00Z", ends_at: "2026-11-12T12:00:00Z" },
    ];
    expect(blockedHoursOf(blocks, "2026-11-10")).toEqual([12]);
    expect(blockedHoursOf(blocks, "2026-11-11")).toEqual([]);
  });
  it("adds up the minutes opened over a period, days off excluded", () => {
    // Monday 9 to Sunday 15 November: Monday 3 h + 3 h 30, Saturday 4 h
    expect(openMinutesBetween(rules, "2026-11-09", "2026-11-15")).toBe(180 + 210 + 240);
    expect(openMinutesBetween(rules, "2026-11-09", "2026-11-15", [{ from: "2026-11-14", to: "2026-11-14" }])).toBe(390);
  });
});

describe("revenue figures", () => {
  const now = new Date("2026-11-30T11:00:00Z"); // Monday 30 November, 12:00 in Paris
  const today = "2026-11-30";
  let n = 0;
  const session = (day: string, time: string, status: string, priceCents = 4500, customer = "c1", durationMin = 60): StatSession => {
    const start = new Date(`${day}T${time}:00Z`);
    return {
      id: `s${n++}`,
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + durationMin * 60000).toISOString(),
      durationMin,
      priceCents,
      status,
      customerId: customer,
      customerName: customer === "c1" ? "Camille Reynaud" : "Julien Mercier",
      service: "Boxe individuelle",
    };
  };
  const sessions = [
    session("2026-10-06", "08:00", "completed"),
    session("2026-10-13", "08:00", "completed", 5000),
    session("2026-11-03", "08:00", "completed"),
    session("2026-11-17", "17:30", "completed", 5000, "c2"),
    session("2026-11-24", "08:00", "accepted"), // over, not marked yet: carried out
    session("2026-11-30", "07:00", "completed", 5000),
    session("2026-11-30", "19:00", "accepted", 5500, "c2"), // tonight: not yet revenue
    session("2026-12-02", "07:00", "accepted", 2500),
    session("2026-11-20", "08:00", "cancelled"),
    session("2026-11-21", "08:00", "requested"),
    session("2026-11-22", "08:00", "declined"),
  ];
  const rules = [{ weekday: 1, start_time: "08:00:00", end_time: "12:00:00" }]; // Mondays, 4 h

  it("counts a session once it is completed, or accepted and over", () => {
    const figures = monthFigures(sessions, today, now, rules);
    expect(figures.month.sessions).toBe(4);
    expect(figures.month.revenueCents).toBe(4500 + 5000 + 4500 + 5000);
    expect(figures.previous).toMatchObject({ sessions: 2, revenueCents: 9500 });
    expect(figures.sessionsDelta).toBe(2);
    expect(figures.revenueChange).toBe(100);
    expect(figures.upcoming).toBe(1); // tonight's session; December is another month
  });

  it("computes the fill rate from the opened hours, month to date", () => {
    const figures = monthFigures(sessions, today, now, rules);
    // five Mondays in November 2026 (2, 9, 16, 23, 30): 20 h opened; five sessions of 1 h held
    expect(figures.openMinutes).toBe(5 * 240);
    expect(figures.bookedMinutes).toBe(5 * 60);
    expect(figures.fillRate).toBe(25);
    expect(monthFigures(sessions, today, now, []).fillRate).toBeNull();
  });

  it("has nothing to compare with when last month was empty", () => {
    expect(percentChange(5000, 0)).toBeNull();
    expect(percentChange(4500, 5000)).toBe(-10);
    expect(percentChange(5600, 5000)).toBe(12);
  });

  it("feeds the explorer: four calendar weeks, the current one last", () => {
    const window = explorerWindow(today);
    expect(window).toEqual({ from: "2026-11-09", to: "2026-12-06" });
    const days = dailyFigures(sessions, window.from, window.to, now);
    expect(days).toHaveLength(28);
    expect(days.find((day) => day.key === "2026-11-17")?.revenueCents).toBe(5000);
    expect(days.find((day) => day.key === today)?.sessions).toHaveLength(1); // the morning session only
    expect(days.find((day) => day.key === "2026-12-02")?.revenueCents).toBe(0);
    const weeks = weeklyFigures(days);
    expect(weeks.map((week) => week.revenueCents)).toEqual([0, 5000, 4500, 5000]);
    expect(weeks[3]).toMatchObject({ from: "2026-11-30", to: "2026-12-06", sessions: 1 });
  });

  it("draws six months, the current one last", () => {
    const months = monthlyFigures(sessions, today, now);
    expect(months.map((month) => month.key)).toEqual(["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
    expect(months.map((month) => month.revenueCents)).toEqual([0, 0, 0, 0, 9500, 19000]);
  });

  it("lists transactions newest first, and the clients behind them", () => {
    const transactions = recentTransactions(sessions, now, 3);
    expect(transactions.map((item) => item.startsAt.slice(0, 10))).toEqual(["2026-11-30", "2026-11-24", "2026-11-17"]);
    const clients = clientSummaries(sessions, now);
    expect(clients.map((client) => [client.name, client.sessions, client.upcoming])).toEqual([
      ["Camille Reynaud", 5, 1],
      ["Julien Mercier", 1, 1],
    ]);
    expect(clients[0]).toMatchObject({ firstKey: "2026-10-06", lastKey: "2026-11-30" });
  });
});

describe("settings helpers", () => {
  it("falls back to the default notification preferences", () => {
    expect(readNotificationPrefs({})).toEqual({ requests: true, messages: true, reminders: true, news: false });
    expect(readNotificationPrefs({ requests: false, news: true, messages: "no" })).toEqual({ requests: false, messages: true, reminders: true, news: true });
    expect(readNotificationPrefs(null).reminders).toBe(true);
  });
  it("reads the social handles and builds their links", () => {
    expect(readSocials({ tiktok: " leacoach " }, "lea.fontaine")).toEqual({ instagram: "lea.fontaine", tiktok: "leacoach", youtube: "" });
    expect(socialUrl("instagram", "@lea.fontaine")).toBe("https://www.instagram.com/lea.fontaine");
    expect(socialUrl("tiktok", "leacoach")).toBe("https://www.tiktok.com/@leacoach");
    expect(socialUrl("youtube", "https://youtube.com/@lea")).toBe("https://youtube.com/@lea");
  });
});

describe("demonstrations (no payment provider is connected)", () => {
  it("follows the prototype's imprint flow: send, remind, cancel", () => {
    expect(nextImprintState("none", "send")).toBe("sent");
    expect(nextImprintState("sent", "remind")).toBe("sent");
    expect(nextImprintState("sent", "cancel")).toBe("none");
    expect(nextImprintState("none", "receive")).toBe("none"); // nothing to receive before a request
    expect(nextImprintState("sent", "receive")).toBe("received");
    expect(nextImprintState("received", "cancel")).toBe("received");
    expect(nextImprintState("received", "reset")).toBe("none");
  });
  it("keeps the state per client and ignores anything odd in storage", () => {
    let map = applyImprintAction({}, "camille", "send");
    map = applyImprintAction(map, "julien", "send");
    map = applyImprintAction(map, "julien", "cancel");
    expect(map).toEqual({ camille: "sent" });
    expect(readImprints(JSON.stringify({ a: "sent", b: "paid", c: "none", d: 3 }))).toEqual({ a: "sent" });
    expect(readImprints("not json")).toEqual({});
    expect(readImprints(null)).toEqual({});
  });
  it("shows a payout made of the coach's own recent sessions, on the next 14th or 28th", () => {
    const now = new Date("2026-11-30T11:00:00Z");
    const sessions = [
      { price_cents: 4500, ends_at: "2026-11-29T10:00:00Z" },
      { price_cents: 5000, ends_at: "2026-11-20T10:00:00Z" },
      { price_cents: 5000, ends_at: "2026-11-10T10:00:00Z" }, // older than 14 days
      { price_cents: 5500, ends_at: "2026-11-30T20:00:00Z" }, // tonight
    ];
    expect(demoPayout(sessions, "2026-11-30", now)).toEqual({ amountCents: 9500, sessions: 2, dateKey: "2026-12-14" });
    expect(demoPayout([], "2026-11-09", now)).toEqual({ amountCents: 0, sessions: 0, dateKey: "2026-11-14" });
    expect(demoPayout([], "2026-11-20", now).dateKey).toBe("2026-11-28");
  });
});
