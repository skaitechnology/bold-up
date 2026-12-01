// Shared vocabulary of the product: the values stored in the database and the small
// pure rules built on top of them. No I/O here, so everything is unit-testable.

import type { Database } from "@/lib/database.types";

type Enums = Database["public"]["Enums"];
export type VerificationStatus = Enums["verification_status"];
export type DocumentStatus = Enums["document_status"];
export type BookingStatus = Enums["booking_status"];
export type VenueCategory = Enums["venue_category"];

export const LEVELS = ["beginner", "intermediate", "advanced"] as const;
export type Level = (typeof LEVELS)[number];

export const FORMATS = ["private", "group"] as const;
export type Format = (typeof FORMATS)[number];

export const LOCATION_KINDS = ["to_agree", "gym", "home", "outdoor", "online"] as const;
export type LocationKind = (typeof LOCATION_KINDS)[number];

export const QUALIFICATION_KINDS = ["carte_pro", "bpjeps", "dejeps", "desjeps", "staps", "cqp", "federal", "other"] as const;
export type QualificationKind = (typeof QUALIFICATION_KINDS)[number];

/** Every kind of place stored in `venues` (admin forms list them all). */
export const VENUE_CATEGORIES = ["gym", "studio", "shop", "school", "other", "club", "street_workout"] as const;
/** The "Salles" listing: indoor training venues, i.e. neither a club nor an outdoor spot. */
export const GYM_CATEGORIES = ["gym", "studio", "shop", "school", "other"] as const;
export const isGymCategory = (category: string) => (GYM_CATEGORIES as readonly string[]).includes(category);

/** Public route of a place, by category. */
export function placeHref(place: { category: string; slug: string }): string {
  if (place.category === "club") return `/club/${place.slug}`;
  if (place.category === "street_workout") return `/street-workout/${place.slug}`;
  return `/salle/${place.slug}`;
}

/**
 * Facilities with a translated label and a filter. `venues.facilities` may also hold
 * free text (older gym listings), which is shown as written.
 */
export const SPOT_FEATURES = ["pull_up_bars", "parallel_bars", "monkey_bars", "rings", "abs_bench", "stall_bars", "lighting", "water", "covered"] as const;
export const CLUB_FEATURES = ["competition", "leisure", "kids", "adults", "changing_rooms", "parking", "accessible"] as const;
export const PLACE_FEATURES = [...SPOT_FEATURES, ...CLUB_FEATURES] as const;
export type PlaceFeature = (typeof PLACE_FEATURES)[number];
export const isPlaceFeature = (value: string): value is PlaceFeature => (PLACE_FEATURES as readonly string[]).includes(value);

export const EVENT_KINDS = ["hyrox", "marathon", "trail", "competition", "challenge", "local"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export const EVENT_LEVELS = ["all", "beginner", "intermediate", "advanced"] as const;
export type EventLevel = (typeof EVENT_LEVELS)[number];

export const DOCUMENT_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

// ---------------------------------------------------------------- profile completion

/** Keys returned by the `coach_checklist` database function, in the order shown to the coach. */
export const CHECKLIST_KEYS = [
  "identity",
  "photo",
  "bio",
  "sports",
  "services",
  "location",
  "qualifications",
  "availability",
  "documents",
] as const;
export type ChecklistKey = (typeof CHECKLIST_KEYS)[number];

export type Checklist = Record<ChecklistKey, boolean> & {
  missing_documents: string[];
  documents_approved: boolean;
  unapproved_documents: string[];
};

export function parseChecklist(raw: unknown): Checklist {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const flags = Object.fromEntries(CHECKLIST_KEYS.map((key) => [key, source[key] === true])) as Record<ChecklistKey, boolean>;
  const list = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);
  return {
    ...flags,
    missing_documents: list(source.missing_documents),
    documents_approved: source.documents_approved === true,
    unapproved_documents: list(source.unapproved_documents),
  };
}

/** Share of completed checklist steps, 0 to 100. Always computed, never hardcoded. */
export function completionPercent(checklist: Checklist): number {
  const done = CHECKLIST_KEYS.filter((key) => checklist[key]).length;
  return Math.round((done / CHECKLIST_KEYS.length) * 100);
}

export function isChecklistComplete(checklist: Checklist): boolean {
  return CHECKLIST_KEYS.every((key) => checklist[key]);
}

export function nextChecklistStep(checklist: Checklist): ChecklistKey | null {
  return CHECKLIST_KEYS.find((key) => !checklist[key]) ?? null;
}

/** Where each checklist step is completed in the coach area. */
export const CHECKLIST_LINKS: Record<ChecklistKey, string> = {
  identity: "/pro/profil#identite",
  photo: "/pro/profil#identite",
  bio: "/pro/profil#identite",
  sports: "/pro/profil#coaching",
  services: "/pro/profil#prestations",
  location: "/pro/profil#lieu",
  qualifications: "/pro/profil#qualifications",
  availability: "/pro/agenda?vue=disponibilites",
  documents: "/pro/documents",
};

// ---------------------------------------------------------------- state machines
// Mirrors of the SQL transition tables, used by the UI to decide which actions to offer.
// The database remains the authority: it rejects anything not listed there.

export const PROFILE_TRANSITIONS: Record<VerificationStatus, VerificationStatus[]> = {
  draft: ["awaiting_review"],
  awaiting_review: ["approved", "rejected", "changes_requested"],
  changes_requested: ["awaiting_review"],
  rejected: ["awaiting_review"],
  approved: ["changes_requested", "suspended"],
  suspended: ["approved"],
};

export const DOCUMENT_TRANSITIONS: Record<DocumentStatus, DocumentStatus[]> = {
  uploaded: ["precheck_pending"],
  precheck_pending: ["precheck_completed"],
  precheck_completed: ["awaiting_review", "needs_attention"],
  needs_attention: [],
  awaiting_review: ["approved", "rejected", "info_requested"],
  approved: ["expired"],
  rejected: [],
  info_requested: [],
  expired: [],
};

export const BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  requested: ["accepted", "declined", "cancelled"],
  accepted: ["cancelled", "completed"],
  declined: [],
  cancelled: [],
  completed: [],
};

export function canTransition<S extends string>(table: Record<S, S[]>, from: S, to: S): boolean {
  return table[from]?.includes(to) ?? false;
}

/** A coach can (re)submit their profile from these states. */
export function canSubmitProfile(status: VerificationStatus): boolean {
  return canTransition(PROFILE_TRANSITIONS, status, "awaiting_review");
}

/** The public "verified" badge exists only after a human approval, and only while published. */
export function isPubliclyVerified(coach: { verification_status: VerificationStatus; is_published: boolean }): boolean {
  return coach.verification_status === "approved" && coach.is_published;
}

/** Documents a coach should replace: the file was refused, questioned, failed the pre-check or expired. */
export function documentNeedsAction(status: DocumentStatus): boolean {
  return status === "needs_attention" || status === "rejected" || status === "info_requested" || status === "expired";
}

export type BookingAction = "accept" | "decline" | "cancel" | "complete";

export function bookingActions(
  booking: { status: BookingStatus; starts_at: string; ends_at: string },
  as: "coach" | "customer",
  now: Date = new Date(),
): BookingAction[] {
  const startsInFuture = new Date(booking.starts_at) > now;
  const ended = new Date(booking.ends_at) <= now;
  const actions: BookingAction[] = [];
  if (booking.status === "requested" && startsInFuture) {
    if (as === "coach") actions.push("accept", "decline");
    else actions.push("cancel");
  }
  if (booking.status === "accepted") {
    if (startsInFuture) actions.push("cancel");
    if (as === "coach" && ended) actions.push("complete");
  }
  return actions;
}

// ================================================================ BoldUP Pro (Noir / Volt)
// Append-only section owned by the coach area: the vocabulary of the richer coach profile
// (migration 20261130100200), the BoldUP Pro plans, the coach's own cancellation policy and
// the small pure rules built on them. The public profile, the search and the admin area
// import from here, so that "what a visitor sees" is decided in one place.

type Lang = "fr" | "en";

/** One entry of a fixed list: the stored key and its name in both languages (like a reference row). */
export type VocabEntry<K extends string = string> = { readonly key: K; readonly fr: string; readonly en: string };

const byKey = <E extends VocabEntry>(list: readonly E[]) => new Map<string, E>(list.map((entry) => [entry.key, entry]));
const uniq = <T,>(values: readonly T[]) => [...new Set(values)];
const strings = (values: readonly unknown[] | null | undefined) =>
  uniq((values ?? []).filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean));

// ---------------------------------------------------------------- fields a coach can hide or leave out

/** Keys stored in `coach_profiles.hidden_fields` and `coach_profiles.not_provided`. */
export const COACH_FIELD_KEYS = [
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
] as const;
export type CoachFieldKey = (typeof COACH_FIELD_KEYS)[number];
export const isCoachFieldKey = (value: unknown): value is CoachFieldKey => (COACH_FIELD_KEYS as readonly unknown[]).includes(value);

/** Optional fields: the coach may answer « non renseigné » (the × button). */
export const OPTIONAL_COACH_FIELDS = ["birth_date", "palmares", "interventions", "specialties", "languages", "travel_modes", "school"] as const satisfies readonly CoachFieldKey[];
/** Fields the onboarding asks for. Hiding one only keeps it off the public profile: it still has to be filled in. */
export const REQUIRED_COACH_FIELDS = ["photo", "bio", "formats", "departments", "prices"] as const satisfies readonly CoachFieldKey[];
export const isOptionalCoachField = (key: CoachFieldKey) => (OPTIONAL_COACH_FIELDS as readonly string[]).includes(key);

/** Known keys only, without duplicates, in the canonical order (what the actions write). */
export function cleanFieldKeys(values: readonly unknown[] | null | undefined): CoachFieldKey[] {
  const wanted = new Set(values ?? []);
  return COACH_FIELD_KEYS.filter((key) => wanted.has(key));
}

/** `list` with `key` switched on or off. */
export function withFieldKey(list: readonly unknown[] | null | undefined, key: CoachFieldKey, on: boolean): CoachFieldKey[] {
  const next = new Set(cleanFieldKeys(list));
  if (on) next.add(key);
  else next.delete(key);
  return COACH_FIELD_KEYS.filter((item) => next.has(item));
}

// ---------------------------------------------------------------- parcours: specialities and languages

/** `coach_profiles.specialties` holds these keys, the two sub-lists below, and the coach's own words. */
export const COACH_SPECIALTIES = [
  { key: "weight_loss", fr: "Perte de poids", en: "Weight loss" },
  { key: "muscle_gain", fr: "Prise de masse", en: "Muscle gain" },
  { key: "physical_prep", fr: "Prépa physique", en: "Physical preparation" },
  { key: "back_in_shape", fr: "Remise en forme", en: "Getting back in shape" },
  { key: "postpartum", fr: "Post-partum", en: "Postpartum" },
  { key: "seniors", fr: "Seniors", en: "Seniors" },
  { key: "nutrition", fr: "Nutrition", en: "Nutrition" },
  { key: "mental_prep", fr: "Préparation mentale", en: "Mental preparation" },
  { key: "rehab", fr: "Rééducation", en: "Rehabilitation" },
  { key: "ball_sports", fr: "Sports de balle", en: "Ball sports" },
  { key: "contact_sports", fr: "Sports de contact", en: "Combat sports" },
] as const satisfies readonly VocabEntry[];
export type CoachSpecialty = (typeof COACH_SPECIALTIES)[number]["key"];

/** Shown when « Sports de balle » is selected. */
export const BALL_SPORTS = [
  { key: "football", fr: "Football", en: "Football" },
  { key: "futsal", fr: "Futsal", en: "Futsal" },
  { key: "basketball", fr: "Basketball", en: "Basketball" },
  { key: "volleyball", fr: "Volleyball", en: "Volleyball" },
  { key: "handball", fr: "Handball", en: "Handball" },
  { key: "rugby", fr: "Rugby", en: "Rugby" },
  { key: "tennis", fr: "Tennis", en: "Tennis" },
  { key: "padel", fr: "Padel", en: "Padel" },
  { key: "badminton", fr: "Badminton", en: "Badminton" },
  { key: "table_tennis", fr: "Ping-pong", en: "Table tennis" },
  { key: "baseball", fr: "Baseball", en: "Baseball" },
] as const satisfies readonly VocabEntry[];

/** Shown when « Sports de contact » is selected. */
export const CONTACT_SPORTS = [
  { key: "english_boxing", fr: "Boxe anglaise", en: "Boxing" },
  { key: "muay_thai", fr: "Boxe thaï", en: "Muay Thai" },
  { key: "mma", fr: "MMA", en: "MMA" },
  { key: "kickboxing", fr: "Kickboxing", en: "Kickboxing" },
  { key: "judo", fr: "Judo", en: "Judo" },
  { key: "karate", fr: "Karaté", en: "Karate" },
  { key: "taekwondo", fr: "Taekwondo", en: "Taekwondo" },
  { key: "wrestling", fr: "Lutte", en: "Wrestling" },
  { key: "bjj", fr: "Jiu-jitsu (JJB)", en: "Brazilian jiu-jitsu" },
  { key: "krav_maga", fr: "Krav maga", en: "Krav Maga" },
] as const satisfies readonly VocabEntry[];

/** `coach_profiles.languages` holds these codes and the coach's own words for any other language. */
export const COACH_LANGUAGES = [
  { key: "fr", fr: "Français", en: "French" },
  { key: "en", fr: "Anglais", en: "English" },
  { key: "vi", fr: "Vietnamien", en: "Vietnamese" },
  { key: "ar", fr: "Arabe", en: "Arabic" },
  { key: "pt", fr: "Portugais", en: "Portuguese" },
  { key: "wo", fr: "Wolof", en: "Wolof" },
  { key: "zh", fr: "Mandarin", en: "Mandarin" },
] as const satisfies readonly VocabEntry[];
export type CoachLanguage = (typeof COACH_LANGUAGES)[number]["key"];

const SPECIALTY_INDEX = byKey<VocabEntry>([...COACH_SPECIALTIES, ...BALL_SPORTS, ...CONTACT_SPORTS]);
const LANGUAGE_INDEX = byKey<VocabEntry>(COACH_LANGUAGES);
const BALL_KEYS = new Set<string>(BALL_SPORTS.map((entry) => entry.key));
const CONTACT_KEYS = new Set<string>(CONTACT_SPORTS.map((entry) => entry.key));
const MAIN_SPECIALTY_KEYS = new Set<string>(COACH_SPECIALTIES.map((entry) => entry.key));

/** Name of a stored speciality: a known key translated, or what the coach typed. */
export function coachSpecialtyLabel(value: string, locale: Lang): string {
  return SPECIALTY_INDEX.get(value)?.[locale] ?? value;
}
/** Name of a stored language: a known code translated, or what the coach typed. */
export function coachLanguageLabel(value: string, locale: Lang): string {
  return LANGUAGE_INDEX.get(value)?.[locale] ?? value;
}

/** Splits the stored specialities into the main list, the two sub-lists and the coach's own entries. */
export function groupSpecialties(values: readonly string[] | null | undefined): { main: string[]; ball: string[]; contact: string[]; other: string[] } {
  const all = strings(values);
  return {
    main: all.filter((value) => MAIN_SPECIALTY_KEYS.has(value)),
    ball: all.filter((value) => BALL_KEYS.has(value)),
    contact: all.filter((value) => CONTACT_KEYS.has(value)),
    other: all.filter((value) => !SPECIALTY_INDEX.has(value)),
  };
}
/** Splits the stored languages into known codes and the coach's own entries. */
export function groupLanguages(values: readonly string[] | null | undefined): { known: string[]; other: string[] } {
  const all = strings(values);
  return { known: all.filter((value) => LANGUAGE_INDEX.has(value)), other: all.filter((value) => !LANGUAGE_INDEX.has(value)) };
}
/** « Suivi ados, pilates » → ["Suivi ados", "pilates"] (the free-text "others" inputs). */
export function splitFreeList(text: string, max = 8): string[] {
  return uniq(
    text
      .split(/[,;\n]/)
      .map((part) => part.trim().replace(/\s+/g, " ").slice(0, 40))
      .filter(Boolean),
  ).slice(0, max);
}

// ---------------------------------------------------------------- where the coach works

/** « Format de cours proposé » and the `coach_profiles` column behind each choice. */
export const COACH_PLACE_FORMATS = [
  { key: "gym", column: "at_gym", fr: "En salle", en: "At a gym", in_fr: "en salle", in_en: "at a gym" },
  { key: "home", column: "at_home", fr: "À domicile", en: "At home", in_fr: "à domicile", in_en: "at home" },
  { key: "outdoor", column: "outdoor", fr: "En extérieur", en: "Outdoors", in_fr: "en extérieur", in_en: "outdoors" },
  { key: "online", column: "online", fr: "En visio", en: "Online", in_fr: "en visio", in_en: "online" },
  { key: "company", column: "at_company", fr: "Entreprise", en: "Workplace", in_fr: "en entreprise", in_en: "at the workplace" },
] as const;
export type CoachPlaceFormat = (typeof COACH_PLACE_FORMATS)[number]["key"];
type PlaceColumns = { at_gym?: boolean | null; at_home?: boolean | null; outdoor?: boolean | null; online?: boolean | null; at_company?: boolean | null };

/** The formats a coach offers, read from the boolean columns. */
export function coachPlaceFormats(coach: PlaceColumns): CoachPlaceFormat[] {
  return COACH_PLACE_FORMATS.filter((format) => coach[format.column] === true).map((format) => format.key);
}

/** `coach_profiles.travel_modes` (checked by the database). */
export const TRAVEL_MODES = [
  { key: "car", fr: "Voiture", en: "Car", in_fr: "voiture", in_en: "car" },
  { key: "transit", fr: "Transports en commun", en: "Public transport", in_fr: "transports en commun", in_en: "public transport" },
] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number]["key"];
export const isTravelMode = (value: unknown): value is TravelMode => TRAVEL_MODES.some((mode) => mode.key === value);

/** The eight départements of Île-de-France, inner ring first (`coach_profiles.departments` holds the codes). */
export const IDF_DEPARTMENTS = [
  { code: "75", name: "Paris" },
  { code: "92", name: "Hauts-de-Seine" },
  { code: "93", name: "Seine-Saint-Denis" },
  { code: "94", name: "Val-de-Marne" },
  { code: "77", name: "Seine-et-Marne" },
  { code: "78", name: "Yvelines" },
  { code: "91", name: "Essonne" },
  { code: "95", name: "Val-d'Oise" },
] as const;
export type IdfDepartment = (typeof IDF_DEPARTMENTS)[number]["code"];
export const isIdfDepartment = (value: unknown): value is IdfDepartment => IDF_DEPARTMENTS.some((department) => department.code === value);
export const departmentName = (code: string): string => IDF_DEPARTMENTS.find((department) => department.code === code)?.name ?? code;
/** Known codes only, in the order of the list above. */
export function cleanDepartments(values: readonly unknown[] | null | undefined): IdfDepartment[] {
  const wanted = new Set(values ?? []);
  return IDF_DEPARTMENTS.filter((department) => wanted.has(department.code)).map((department) => department.code);
}

/** « Jusqu'où vous déplacez-vous ? » */
export const TRAVEL_RADII_KM = [2, 5, 10, 20] as const;

// ---------------------------------------------------------------- BoldUP Pro plans

/** What a coach pays BoldUP each month. Nothing is taken on sessions. Stored in `coach_profiles.plan`. */
export const COACH_PLANS = [
  { key: "starter", name: "Starter", priceCents: 2900, description: { fr: "Profil de base sur l'annuaire", en: "Basic profile in the directory" } },
  { key: "pro", name: "Pro", priceCents: 4900, description: { fr: "Boost carte live + statistiques avancées", en: "Live map boost + advanced statistics" } },
  { key: "premium", name: "Premium", priceCents: 6900, description: { fr: "Mise en avant prioritaire + badge Or", en: "Priority placement + Gold badge" } },
] as const;
export type CoachPlan = (typeof COACH_PLANS)[number]["key"];
export const DEFAULT_COACH_PLAN: CoachPlan = "pro";
export const isCoachPlan = (value: unknown): value is CoachPlan => COACH_PLANS.some((plan) => plan.key === value);
/** The plan row for a stored value (an unknown value falls back to the default plan). */
export function coachPlan(value: string | null | undefined) {
  return COACH_PLANS.find((plan) => plan.key === value) ?? COACH_PLANS.find((plan) => plan.key === DEFAULT_COACH_PLAN)!;
}

// ---------------------------------------------------------------- the coach's cancellation policy

/** « Annulation gratuite jusqu'à … h avant » (`coach_profiles.cancel_free_hours`). */
export const CANCEL_FREE_HOURS = [12, 24, 48] as const;
/** « Ensuite, ou en cas d'absence, vous gardez … % » (`coach_profiles.cancel_fee_pct`). */
export const CANCEL_FEE_PCTS = [50, 100] as const;
export type CancelFreeHours = (typeof CANCEL_FREE_HOURS)[number];
export type CancelFeePct = (typeof CANCEL_FEE_PCTS)[number];
export const DEFAULT_CANCEL_POLICY: { freeHours: CancelFreeHours; feePct: CancelFeePct } = { freeHours: 24, feePct: 100 };
export const isCancelFreeHours = (value: unknown): value is CancelFreeHours => (CANCEL_FREE_HOURS as readonly unknown[]).includes(value);
export const isCancelFeePct = (value: unknown): value is CancelFeePct => (CANCEL_FEE_PCTS as readonly unknown[]).includes(value);

/** What a late cancellation or a no-show costs, in cents, under the coach's policy. */
export function cancellationFeeCents(priceCents: number, feePct: number): number {
  return Math.round((Math.max(0, priceCents) * (isCancelFeePct(feePct) ? feePct : DEFAULT_CANCEL_POLICY.feePct)) / 100);
}
/** Whether cancelling now is still free: more than `freeHours` before the session starts. */
export function isCancellationFree(startsAt: string | Date, freeHours: number, now: Date = new Date()): boolean {
  return new Date(startsAt).getTime() - now.getTime() >= freeHours * 3_600_000;
}

// ---------------------------------------------------------------- earnings estimates (always shown as indicative)

/** « Cotisations micro-entreprise (≈ 21 %) »: net ≈ gross × 0.788. An estimate, never an accounting figure. */
export const NET_RATE = 0.788;
export const CONTRIBUTION_RATE = 0.212;
/** Travel time counted around each session for the hourly figure. */
export const TRAVEL_MIN_PER_SESSION = 25;

export function estimateNetCents(grossCents: number): number {
  return Math.round(Math.max(0, grossCents) * NET_RATE);
}
export function estimateContributionsCents(grossCents: number): number {
  return Math.max(0, grossCents) - estimateNetCents(grossCents);
}

export type EarningsEstimate = {
  sessions: number;
  grossCents: number;
  contributionsCents: number;
  netCents: number;
  /** Minutes spent coaching. */
  sessionMinutes: number;
  /** 25 minutes of travel per session. */
  travelMinutes: number;
  totalMinutes: number;
  /** Net per hour, travel included (transport costs are not deducted). Null without a session. */
  hourlyNetCents: number | null;
};

/** The « Ce que vous gagnez ce jour » card: gross, contributions, net, and what it makes per hour with travel. */
export function estimateEarnings(sessions: readonly { duration_min: number; price_cents: number }[]): EarningsEstimate {
  const grossCents = sessions.reduce((sum, session) => sum + Math.max(0, session.price_cents), 0);
  const sessionMinutes = sessions.reduce((sum, session) => sum + Math.max(0, session.duration_min), 0);
  const travelMinutes = sessions.length * TRAVEL_MIN_PER_SESSION;
  const totalMinutes = sessionMinutes + travelMinutes;
  const netCents = estimateNetCents(grossCents);
  return {
    sessions: sessions.length,
    grossCents,
    contributionsCents: grossCents - netCents,
    netCents,
    sessionMinutes,
    travelMinutes,
    totalMinutes,
    hourlyNetCents: totalMinutes > 0 ? Math.round(netCents / (totalMinutes / 60)) : null,
  };
}

// ---------------------------------------------------------------- what a visitor sees

export type CoachFieldFlags = {
  hidden_fields?: readonly string[] | null;
  not_provided?: readonly string[] | null;
  prices_hidden?: boolean | null;
};

/** The coach chose the eye: stored, but never rendered publicly. `prices` also follows `prices_hidden`. */
export function isFieldHidden(coach: CoachFieldFlags, key: CoachFieldKey): boolean {
  if (key === "prices" && coach.prices_hidden) return true;
  return (coach.hidden_fields ?? []).includes(key);
}
/** The coach chose « non renseigné » for an optional field. */
export function isFieldNotProvided(coach: CoachFieldFlags, key: CoachFieldKey): boolean {
  return isOptionalCoachField(key) && (coach.not_provided ?? []).includes(key);
}
/** A field may be rendered on the public profile: neither hidden nor left out. */
export function showsField(coach: CoachFieldFlags, key: CoachFieldKey): boolean {
  return !isFieldHidden(coach, key) && !isFieldNotProvided(coach, key);
}
/** Athletes see « Prix sur demande » instead of the prices. */
export function arePricesHidden(coach: CoachFieldFlags): boolean {
  return isFieldHidden(coach, "prices");
}

export type CoachPublicSource = CoachFieldFlags &
  PlaceColumns & {
    photo_path?: string | null;
    birth_date?: string | null;
    bio?: string | null;
    palmares?: string | null;
    interventions?: string | null;
    specialties?: readonly string[] | null;
    languages?: readonly string[] | null;
    travel_modes?: readonly string[] | null;
    departments?: readonly string[] | null;
    service_radius_km?: number | null;
    training_school?: string | null;
    monthly_price_cents?: number | null;
    monthly_sessions?: number | null;
  };

export type VisitorView = {
  photoPath: string | null;
  birthDate: string | null;
  bio: string;
  palmares: string;
  interventions: string;
  specialties: string[];
  languages: string[];
  formats: CoachPlaceFormat[];
  travelModes: TravelMode[];
  departments: IdfDepartment[];
  radiusKm: number | null;
  school: string | null;
  /** False: show « Prix sur demande » and no amount anywhere. */
  pricesShown: boolean;
  monthlyPriceCents: number | null;
  monthlySessions: number | null;
};

/**
 * The profile as a visitor may see it: every field the coach hid (or left as « non
 * renseigné ») comes back empty, whatever the row holds. Render from this, never from the row.
 */
export function visitorView(coach: CoachPublicSource): VisitorView {
  const shown = (key: CoachFieldKey) => showsField(coach, key);
  const pricesShown = shown("prices");
  return {
    photoPath: shown("photo") ? (coach.photo_path ?? null) : null,
    birthDate: shown("birth_date") ? (coach.birth_date ?? null) : null,
    bio: shown("bio") ? (coach.bio ?? "").trim() : "",
    palmares: shown("palmares") ? (coach.palmares ?? "").trim() : "",
    interventions: shown("interventions") ? (coach.interventions ?? "").trim() : "",
    specialties: shown("specialties") ? strings(coach.specialties) : [],
    languages: shown("languages") ? strings(coach.languages) : [],
    formats: shown("formats") ? coachPlaceFormats(coach) : [],
    travelModes: shown("travel_modes") ? strings(coach.travel_modes).filter(isTravelMode) : [],
    departments: shown("departments") ? cleanDepartments(coach.departments) : [],
    radiusKm: shown("radius") ? (coach.service_radius_km ?? null) : null,
    school: shown("school") ? (coach.training_school ?? "").trim() || null : null,
    pricesShown,
    monthlyPriceCents: pricesShown ? (coach.monthly_price_cents ?? null) : null,
    monthlySessions: pricesShown ? (coach.monthly_sessions ?? null) : null,
  };
}

/** Age in whole years on a given Paris day (YYYY-MM-DD), or null when the date is missing or absurd. */
export function ageOn(birthDate: string | null | undefined, todayKey: string): number | null {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const years = Number(todayKey.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (todayKey.slice(5) < birthDate.slice(5) ? 1 : 0);
  return years >= 16 && years <= 100 ? years : null;
}

/** The SAP badge (« Crédit d'impôt 50 % ») needs a `sap` document approved by an administrator: a declaration is not enough. */
export function hasApprovedSap(documents: readonly { type_code: string; status: string }[]): boolean {
  return documents.some((document) => document.type_code === "sap" && document.status === "approved");
}
