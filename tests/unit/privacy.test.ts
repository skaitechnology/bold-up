import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COACH_FIELD_KEYS, OPTIONAL_COACH_FIELDS, visitorView } from "@/lib/domain";

// What a coach hides is hidden by the database (20261130100300_noir_volt_privacy.sql):
// the API roles read `coach_profiles` column by column, and the hideable ones only through
// a view that blanks them. The rule lives twice, in SQL (the view) and in TypeScript
// (`showsField` / `visitorView`, used by BoldUP Pro to explain what athletes see). These
// tests fail when the two drift, like the one that compares the state machines.

const sql = readFileSync(path.resolve(__dirname, "../../supabase/migrations/20261130100300_noir_volt_privacy.sql"), "utf8");

/** One statement of the migration, from its first words to the semicolon that ends it (one at the end of a line: comments hold some too). */
function statement(start: string): string {
  const from = sql.indexOf(start);
  expect(from, `« ${start} » exists in the migration`).toBeGreaterThan(-1);
  const rest = sql.slice(from);
  return rest.slice(0, rest.search(/;[ \t]*$/m));
}
const publicView = statement("create or replace view public.coach_profiles_public");
const grantedColumns = (table: string) => {
  const grant = [...sql.matchAll(/grant select \(([^)]+)\)\s+on public\.([a-z_]+) to anon, authenticated;/g)].find((match) => match[2] === table);
  expect(grant, `column grant on ${table}`).toBeTruthy();
  return grant![1]!.split(",").map((column) => column.trim());
};

/** The columns behind each key of COACH_FIELD_KEYS, plus the networks (`socials_hidden`). */
const HIDEABLE_COLUMNS = [
  "photo_path",
  "birth_date",
  "bio",
  "palmares",
  "interventions",
  "specialties",
  "languages",
  "at_gym",
  "at_home",
  "outdoor",
  "online",
  "at_company",
  "travel_modes",
  "departments",
  "service_radius_km",
  "training_school",
  "monthly_price_cents",
  "monthly_sessions",
  "socials",
  "instagram",
  "website",
];
/** Never public: the switches themselves and the coach's account settings. */
const PRIVATE_COLUMNS = ["hidden_fields", "not_provided", "prices_hidden", "socials_hidden", "review_note", "verified_by", "sap_declared", "plan", "notification_prefs"];

describe("hidden fields are enforced by the database", () => {
  it("masks exactly the keys a coach can hide", () => {
    const masked = [...publicView.matchAll(/'([a-z_]+)' = any \(c\.hidden_fields\)/g)].map((match) => match[1]);
    expect([...masked].sort()).toEqual([...COACH_FIELD_KEYS].sort());
    expect(new Set(masked).size).toBe(masked.length);
  });

  it("treats « non renseigné » like hidden for the optional fields, and only for them", () => {
    const skippable = [...publicView.matchAll(/'([a-z_]+)' = any \(c\.not_provided\)/g)].map((match) => match[1]);
    expect([...skippable].sort()).toEqual([...OPTIONAL_COACH_FIELDS].sort());
  });

  it("gives the API roles no direct read of a column that can be hidden, nor of the switches", () => {
    const granted = grantedColumns("coach_profiles");
    for (const column of [...HIDEABLE_COLUMNS, ...PRIVATE_COLUMNS]) expect(granted, column).not.toContain(column);
    // what makes a profile findable and bookable stays readable
    for (const column of ["id", "slug", "display_name", "is_published", "verification_status", "accepting_bookings"]) expect(granted).toContain(column);
    expect(grantedColumns("coach_services")).not.toContain("price_cents");
  });

  it("passes through the public view, untouched, only what the table itself gives", () => {
    const granted = grantedColumns("coach_profiles");
    const selectList = publicView.slice(publicView.indexOf("select"), publicView.indexOf("from public.coach_profiles c"));
    const untouched = [...selectList.matchAll(/^\s+c\.([a-z_]+),?\s*$/gm)].map((match) => match[1]!);
    expect(untouched.length).toBeGreaterThan(10);
    for (const column of untouched) expect(granted, column).toContain(column);
    // and the date of birth is never a column of the view: only an age
    expect(selectList).not.toMatch(/as birth_date\b/);
    expect(selectList).toMatch(/as age,/);
  });

  it("keeps the views read-only and closed by default", () => {
    expect(sql).toMatch(/revoke all on public\.coach_profiles_public, public\.coach_services_public,\s+public\.coach_profiles_private, public\.coach_services_private\s+from public, anon, authenticated;/);
    expect(sql).toMatch(/grant select on public\.coach_profiles_private, public\.coach_services_private to authenticated, service_role;/);
    for (const view of ["coach_profiles_public", "coach_services_public", "coach_profiles_private", "coach_services_private"]) {
      expect(statement(`create or replace view public.${view}`)).toMatch(/security_invoker = false, security_barrier = true/);
    }
  });
});

describe("a row of the public view, once tidied", () => {
  // what `coach_profiles_public` returns for a coach who hides everything (see tests/db/test.sql)
  const blank = {
    photo_path: null,
    bio: "",
    palmares: "",
    interventions: "",
    specialties: [],
    languages: [],
    at_gym: false,
    at_home: false,
    outdoor: false,
    online: false,
    at_company: false,
    travel_modes: [],
    departments: [],
    service_radius_km: null,
    training_school: null,
    monthly_price_cents: null,
    monthly_sessions: null,
    prices_hidden: true,
  };

  it("stays blank: the data layer adds nothing back", () => {
    expect(visitorView(blank)).toEqual({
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

  it("shows what the view shows, without the switches (they never leave the database)", () => {
    const view = visitorView({ ...blank, photo_path: "c/p.jpg", languages: ["fr", " en "], at_gym: true, service_radius_km: 10, prices_hidden: false, monthly_price_cents: 14900 });
    expect(view.photoPath).toBe("c/p.jpg");
    expect(view.languages).toEqual(["fr", "en"]);
    expect(view.formats).toEqual(["gym"]);
    expect(view.radiusKm).toBe(10);
    expect(view.pricesShown).toBe(true);
    expect(view.monthlyPriceCents).toBe(14900);
  });
});
