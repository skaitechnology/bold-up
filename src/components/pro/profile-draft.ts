// Pure helpers behind the coach's profile forms (onboarding and settings): turning the
// stored row into what the form edits, turning it back, and telling what is still missing.
// No React and no I/O here, so the rules are unit-tested (tests/unit/pro.test.ts).

import {
  COACH_PLACE_FORMATS,
  cleanDepartments,
  cleanFieldKeys,
  coachPlaceFormats,
  groupLanguages,
  groupSpecialties,
  isTravelMode,
  splitFreeList,
  type CoachFieldKey,
  type CoachPlaceFormat,
  type IdfDepartment,
  type TravelMode,
} from "@/lib/domain";

export type ParcoursValue = {
  palmares: string;
  interventions: string;
  /** Known keys: the main chips and the ball / contact sub-lists. */
  specialties: string[];
  otherSpecialtiesOn: boolean;
  otherSpecialties: string;
  /** Known language codes. */
  languages: string[];
  otherLanguagesOn: boolean;
  otherLanguages: string;
};

export type PlaceChoice = { name: string; postcode?: string; lat: number; lng: number };

export type WhereValue = {
  /** The town. `placeChanged` tells the server whether to compute a new approximate point. */
  place: PlaceChoice | null;
  placeChanged: boolean;
  formats: CoachPlaceFormat[];
  travelModes: TravelMode[];
  departments: IdfDepartment[];
  radius: number;
  school: string;
};

export type FieldFlags = { hidden: CoachFieldKey[]; skipped: CoachFieldKey[] };

type ParcoursRow = { palmares?: string | null; interventions?: string | null; specialties?: readonly string[] | null; languages?: readonly string[] | null };

export function parcoursFromRow(row: ParcoursRow): ParcoursValue {
  const specialties = groupSpecialties(row.specialties);
  const languages = groupLanguages(row.languages);
  return {
    palmares: row.palmares ?? "",
    interventions: row.interventions ?? "",
    specialties: [...specialties.main, ...specialties.ball, ...specialties.contact],
    otherSpecialtiesOn: specialties.other.length > 0,
    otherSpecialties: specialties.other.join(", "),
    languages: languages.known,
    otherLanguagesOn: languages.other.length > 0,
    otherLanguages: languages.other.join(", "),
  };
}

/** What goes in `coach_profiles.specialties`: a sub-sport only counts while its family is selected. */
export function specialtiesToStore(value: Pick<ParcoursValue, "specialties" | "otherSpecialtiesOn" | "otherSpecialties">): string[] {
  const grouped = groupSpecialties(value.specialties);
  return [
    ...grouped.main,
    ...(grouped.main.includes("ball_sports") ? grouped.ball : []),
    ...(grouped.main.includes("contact_sports") ? grouped.contact : []),
    ...(value.otherSpecialtiesOn ? splitFreeList(value.otherSpecialties) : []),
  ];
}

export function languagesToStore(value: Pick<ParcoursValue, "languages" | "otherLanguagesOn" | "otherLanguages">): string[] {
  return [...groupLanguages(value.languages).known, ...(value.otherLanguagesOn ? splitFreeList(value.otherLanguages) : [])];
}

type WhereRow = {
  city?: string | null;
  postal_code?: string | null;
  lat?: number | null;
  lng?: number | null;
  at_gym?: boolean | null;
  at_home?: boolean | null;
  outdoor?: boolean | null;
  online?: boolean | null;
  at_company?: boolean | null;
  travel_modes?: readonly string[] | null;
  departments?: readonly string[] | null;
  service_radius_km?: number | null;
  training_school?: string | null;
};

export function whereFromRow(row: WhereRow): WhereValue {
  return {
    place: row.city && row.lat != null && row.lng != null ? { name: row.city, postcode: row.postal_code ?? undefined, lat: row.lat, lng: row.lng } : null,
    placeChanged: false,
    formats: coachPlaceFormats(row),
    travelModes: (row.travel_modes ?? []).filter(isTravelMode),
    departments: cleanDepartments(row.departments),
    radius: row.service_radius_km ?? 5,
    school: row.training_school ?? "",
  };
}

/** The five boolean columns behind « Format de cours proposé ». */
export function formatColumns(formats: readonly string[]) {
  return Object.fromEntries(COACH_PLACE_FORMATS.map((format) => [format.column, formats.includes(format.key)])) as Record<(typeof COACH_PLACE_FORMATS)[number]["column"], boolean>;
}

export function flagsFromRow(row: { hidden_fields?: readonly string[] | null; not_provided?: readonly string[] | null; prices_hidden?: boolean | null }): FieldFlags {
  const hidden = cleanFieldKeys([...(row.hidden_fields ?? []), ...(row.prices_hidden ? ["prices"] : [])]);
  return { hidden, skipped: cleanFieldKeys(row.not_provided) };
}

/** Replaces, inside a stored list, the keys a form owns by the ones it selected (other forms' keys are kept). */
export function mergeOwnedKeys(current: readonly string[] | null | undefined, owned: readonly CoachFieldKey[], selected: readonly string[]): CoachFieldKey[] {
  const kept = cleanFieldKeys(current).filter((key) => !owned.includes(key));
  return cleanFieldKeys([...kept, ...selected.filter((key) => (owned as readonly string[]).includes(key))]);
}

// ---------------------------------------------------------------- onboarding, step 1

/** Weekly hours offered as one-tap presets in the onboarding (ISO weekdays, Paris local time). */
export const HOUR_PRESETS = {
  mornings: { weekdays: [1, 2, 3, 4, 5], start: "07:00", end: "12:00" },
  afternoons: { weekdays: [1, 2, 3, 4, 5], start: "12:00", end: "18:00" },
  evenings: { weekdays: [1, 2, 3, 4, 5], start: "18:00", end: "21:00" },
  weekend: { weekdays: [6, 7], start: "09:00", end: "13:00" },
} as const;
export type HourPreset = keyof typeof HOUR_PRESETS;
export const HOUR_PRESET_KEYS = Object.keys(HOUR_PRESETS) as HourPreset[];

/** The availability rules a set of presets stands for. */
export function presetRules(presets: readonly string[]): { weekday: number; start_time: string; end_time: string }[] {
  return HOUR_PRESET_KEYS.filter((key) => presets.includes(key)).flatMap((key) =>
    HOUR_PRESETS[key].weekdays.map((weekday) => ({ weekday, start_time: HOUR_PRESETS[key].start, end_time: HOUR_PRESETS[key].end })),
  );
}

export const ONBOARDING_BIO_MAX = 400;
export const BIO_MIN = 40; // the database's own rule for a complete profile

/** What step 1 checks, in the order the fields appear on screen. */
export const ONBOARDING_GAP_KEYS = ["photo", "last_name", "first_name", "birth_date", "phone", "address", "bio", "sports", "years", "diploma", "city", "formats", "departments", "hours", "prices"] as const;
export type OnboardingGap = (typeof ONBOARDING_GAP_KEYS)[number];

/** A real date, between 1920 and today. A date being typed (« 0002-05-04 ») is not one yet. */
export function isBirthDate(value: string, today: string = new Date().toISOString().slice(0, 10)): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= "1920-01-01" && value <= today;
}
/** Digits and the usual separators, at least eight digits. */
export function isPhone(value: string): boolean {
  return /^[0-9+().\s-]*$/.test(value) && value.replace(/\D/g, "").length >= 8;
}
/** « 8 » → 8. Null when it is not a whole number between 0 and 60. */
export function parseYears(text: string): number | null {
  return /^\d{1,2}$/.test(text.trim()) && Number(text) <= 60 ? Number(text) : null;
}

/** The presets a set of weekly rules is exactly made of; null when the hours were set by hand. */
export function presetsFromRules(rules: readonly { weekday: number; start_time: string; end_time: string }[]): HourPreset[] | null {
  const keys = new Set(rules.map((rule) => `${rule.weekday} ${rule.start_time.slice(0, 5)} ${rule.end_time.slice(0, 5)}`));
  const ruleKeys = (preset: HourPreset) => presetRules([preset]).map((rule) => `${rule.weekday} ${rule.start_time} ${rule.end_time}`);
  const found = HOUR_PRESET_KEYS.filter((preset) => ruleKeys(preset).every((key) => keys.has(key)));
  return found.flatMap(ruleKeys).length === keys.size ? found : null;
}

// ---------------------------------------------------------------- where a coach stands

export const ONBOARDING_STATUSES = ["incomplete", "documents", "ready", "pending", "approved", "changes", "refused"] as const;
export type OnboardingStatus = (typeof ONBOARDING_STATUSES)[number];

/**
 * The one status shown to a coach, from the state of the application and what is still missing.
 * Corrections and refusals stay on screen until the coach sends the application again.
 */
export function onboardingStatus(verification: string, done: { profile: boolean; documents: boolean }): OnboardingStatus {
  if (verification === "approved") return "approved";
  if (verification === "awaiting_review") return "pending";
  if (verification === "changes_requested") return "changes";
  if (verification === "rejected" || verification === "suspended") return "refused";
  if (!done.profile) return "incomplete";
  return done.documents ? "ready" : "documents";
}

export type OnboardingStep = "profile" | "documents" | "review";
export const ONBOARDING_STEP_PARAM: Record<OnboardingStep, string> = { profile: "profil", documents: "documents", review: "validation" };

/** The furthest step a coach may open: each one needs the previous one to be complete. */
export function furthestStep(verification: string, done: { profile: boolean; documents: boolean }): OnboardingStep {
  if (verification === "awaiting_review" || verification === "suspended") return "review";
  if (!done.profile) return "profile";
  return done.documents ? "review" : "documents";
}

/** The step to show: what the address asks for when it is open, otherwise the furthest one. */
export function stepToShow(asked: string | undefined, verification: string, done: { profile: boolean; documents: boolean }): OnboardingStep {
  const order: OnboardingStep[] = ["profile", "documents", "review"];
  const furthest = furthestStep(verification, done);
  // nothing can be edited while the application is being reviewed
  if (verification === "awaiting_review" || verification === "suspended") return "review";
  const wanted = order.find((step) => ONBOARDING_STEP_PARAM[step] === asked);
  return wanted && order.indexOf(wanted) <= order.indexOf(furthest) ? wanted : furthest;
}

export type OnboardingCheck = {
  hasPhoto: boolean;
  firstName: string;
  lastName: string;
  birthDate: string;
  phone: string;
  address: string;
  postalCode: string;
  addressCity: string;
  bio: string;
  sports: readonly string[];
  /** Whole years of experience, as typed. */
  years: string;
  /** A qualification is already declared, or a title was typed. */
  hasDiploma: boolean;
  hasCity: boolean;
  formats: readonly string[];
  departments: readonly string[];
  /** Weekly hours already exist, or at least one preset is chosen. */
  hasHours: boolean;
  sessionPrice: number | null;
};

/**
 * The required fields still empty, first on screen first. Hiding a field from the public
 * profile does not exempt it: hidden means "stored but not shown", so it has to be stored.
 */
export function onboardingGaps(check: OnboardingCheck): OnboardingGap[] {
  const missing: Record<OnboardingGap, boolean> = {
    photo: !check.hasPhoto,
    last_name: check.lastName.trim().length < 1,
    first_name: check.firstName.trim().length < 1,
    birth_date: !isBirthDate(check.birthDate),
    phone: !isPhone(check.phone),
    address: check.address.trim().length < 3 || check.postalCode.trim().length < 3 || check.addressCity.trim().length < 1,
    bio: check.bio.trim().length < BIO_MIN,
    sports: check.sports.length === 0,
    years: parseYears(check.years) == null,
    diploma: !check.hasDiploma,
    city: !check.hasCity,
    formats: check.formats.length === 0,
    departments: check.departments.length === 0,
    hours: !check.hasHours,
    prices: check.sessionPrice == null || !Number.isFinite(check.sessionPrice) || check.sessionPrice <= 0,
  };
  return ONBOARDING_GAP_KEYS.filter((key) => missing[key]);
}

/** « Léa » + « Fontaine » from a display name (the last word is the family name). */
export function splitName(displayName: string): { firstName: string; lastName: string } {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { firstName: parts[0] ?? "", lastName: "" };
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1]! };
}

/** A euro amount typed by hand (« 45 », « 45,50 ») as a number, or null. */
export function parseEuros(text: string): number | null {
  const cleaned = text.replace(/\s|€/g, "").replace(",", ".");
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}
