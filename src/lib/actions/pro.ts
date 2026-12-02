"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { HOUR_PRESET_KEYS, formatColumns, mergeOwnedKeys, presetRules, presetsFromRules } from "@/components/pro/profile-draft";
import { NOTIFICATION_PREF_KEYS } from "@/components/pro/settings";
import {
  COACH_FIELD_KEYS,
  COACH_PLACE_FORMATS,
  COACH_PLANS,
  FORMATS,
  IDF_DEPARTMENTS,
  LEVELS,
  QUALIFICATION_KINDS,
  TRAVEL_MODES,
  cleanFieldKeys,
  isCancelFeePct,
  isCancelFreeHours,
  withFieldKey,
  type CoachFieldKey,
} from "@/lib/domain";
import type { Database } from "@/lib/database.types";
import { fail, ok, toErrorCode, type ActionResult, type ErrorCode } from "@/lib/errors";
import { jitter } from "@/lib/geo";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

type CoachUpdate = Database["public"]["Tables"]["coach_profiles"]["Update"];

/** Result of a form submitted with useActionState. */
export type FormState = { ok?: boolean; error?: ErrorCode };

async function coachContext() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims?.sub ?? null };
}

// Reading back the coach's own personal columns (`hidden_fields`, `not_provided`,
// `photo_path`…) goes through `coach_profiles_private`: the table no longer gives them to
// the API roles (20261130100300_noir_volt_privacy.sql). Writes, and `.select("slug")` after
// a write, stay on `coach_profiles`.

function refresh(slug?: string | null) {
  for (const path of ["/pro", "/pro/profil", "/pro/documents", "/pro/agenda", "/pro/bienvenue", "/pro/abonnement", "/pro/revenus"]) revalidatePath(path);
  if (slug) revalidatePath(`/coach/${slug}`);
  revalidatePath("/recherche");
}

const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

// ---------------------------------------------------------------- identity

const birthDate = z
  .union([z.literal(""), z.iso.date()])
  .refine((value) => value === "" || (value >= "1920-01-01" && value <= new Date().toISOString().slice(0, 10)))
  .transform((value) => value || null);

const IDENTITY_KEYS = ["photo", "birth_date", "bio"] as const satisfies readonly CoachFieldKey[];

const identitySchema = z.object({
  display_name: z.string().trim().min(2).max(80),
  headline: text(120),
  bio: text(1200),
  birth_date: birthDate.optional(),
  hidden: z.array(z.enum(IDENTITY_KEYS)).optional(),
  skipped: z.array(z.enum(IDENTITY_KEYS)).optional(),
});

export async function saveIdentityAction(_prev: FormState, formData: FormData): Promise<FormState> {
  // `flags` is sent by the settings form (eye and × controls); older callers do not send it.
  const withFlags = formData.get("flags") === "1";
  const parsed = identitySchema.safeParse({
    display_name: formData.get("display_name"),
    headline: formData.get("headline") ?? "",
    bio: formData.get("bio") ?? "",
    birth_date: formData.has("birth_date") ? String(formData.get("birth_date") ?? "") : undefined,
    hidden: withFlags ? formData.getAll("hidden") : undefined,
    skipped: withFlags ? formData.getAll("skipped") : undefined,
  });
  if (!parsed.success) return { error: "invalid_input" };
  const { supabase, userId } = await coachContext();
  if (!userId) return { error: "not_authenticated" };
  const { hidden, skipped, birth_date, ...profile } = parsed.data;
  const update: CoachUpdate = { ...profile };
  if (birth_date !== undefined) update.birth_date = birth_date;
  if (hidden && skipped) {
    const { data: current } = await supabase.from("coach_profiles_private").select("hidden_fields, not_provided").eq("id", userId).maybeSingle();
    if (!current) return { error: "not_a_coach" };
    update.hidden_fields = mergeOwnedKeys(current.hidden_fields, IDENTITY_KEYS, hidden);
    update.not_provided = mergeOwnedKeys(current.not_provided, IDENTITY_KEYS, skipped);
  }
  // Row level security limits the update to the coach's own row; the guard trigger
  // protects the verification columns whatever is sent here.
  const { data, error } = await supabase.from("coach_profiles").update(update).eq("id", userId).select("slug").maybeSingle();
  if (error) return { error: toErrorCode(error) };
  if (!data) return { error: "not_a_coach" };
  refresh(data.slug);
  return { ok: true };
}

/** Called after the browser uploaded the image to the coach's own folder in public storage. */
export async function savePhotoAction(path: string): Promise<ActionResult> {
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  if (!new RegExp(`^${userId}/[a-z0-9-]+\\.(jpg|jpeg|png|webp)$`).test(path)) return fail("invalid_input");
  const { data: current } = await supabase.from("coach_profiles_private").select("photo_path, slug").eq("id", userId).maybeSingle();
  if (!current) return fail("not_a_coach");
  const { error } = await supabase.from("coach_profiles").update({ photo_path: path }).eq("id", userId);
  if (error) return fail(toErrorCode(error));
  if (current.photo_path && current.photo_path !== path && current.photo_path.startsWith(`${userId}/`)) {
    await supabase.storage.from("coach-media").remove([current.photo_path]);
  }
  refresh(current.slug);
  return ok();
}

// ---------------------------------------------------------------- coaching

const coachingSchema = z.object({
  sports: z.array(z.uuid()).max(10),
  levels: z.array(z.enum(LEVELS)),
  formats: z.array(z.enum(FORMATS)),
  years_experience: z.union([z.literal(""), z.coerce.number().int().min(0).max(60)]).transform((value) => (value === "" ? null : value)),
  experience: text(2000),
});

export async function saveCoachingAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = coachingSchema.safeParse({
    sports: formData.getAll("sports"),
    levels: formData.getAll("levels"),
    formats: formData.getAll("formats"),
    years_experience: formData.get("years_experience") ?? "",
    experience: formData.get("experience") ?? "",
  });
  if (!parsed.success) return { error: "invalid_input" };
  const { supabase, userId } = await coachContext();
  if (!userId) return { error: "not_authenticated" };

  const { sports, ...profile } = parsed.data;
  const { data, error } = await supabase.from("coach_profiles").update(profile).eq("id", userId).select("slug").maybeSingle();
  if (error) return { error: toErrorCode(error) };
  if (!data) return { error: "not_a_coach" };

  const { data: existing } = await supabase.from("coach_sports").select("sport_id").eq("coach_id", userId);
  const current = new Set((existing ?? []).map((row) => row.sport_id));
  const wanted = new Set(sports);
  const toRemove = [...current].filter((id) => !wanted.has(id));
  const toAdd = [...wanted].filter((id) => !current.has(id));
  if (toRemove.length) await supabase.from("coach_sports").delete().eq("coach_id", userId).in("sport_id", toRemove);
  if (toAdd.length) {
    const { error: insertError } = await supabase.from("coach_sports").insert(toAdd.map((sport_id) => ({ coach_id: userId, sport_id })));
    if (insertError) return { error: toErrorCode(insertError) };
  }
  refresh(data.slug);
  return { ok: true };
}

// ---------------------------------------------------------------- services

const serviceSchema = z.object({
  id: z.union([z.literal(""), z.uuid()]).optional(),
  name: z.string().trim().min(2).max(80),
  description: text(400),
  duration_min: z.coerce.number().int().min(15).max(240),
  price: z.coerce.number().min(0).max(1000),
  format: z.enum(FORMATS),
  is_active: z.boolean(),
});

export async function saveServiceAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = serviceSchema.safeParse({
    id: formData.get("id") ?? "",
    name: formData.get("name"),
    description: formData.get("description") ?? "",
    duration_min: formData.get("duration_min"),
    price: String(formData.get("price") ?? "").replace(",", "."),
    format: formData.get("format") ?? "private",
    is_active: formData.get("is_active") === "on",
  });
  if (!parsed.success) return { error: "invalid_input" };
  const { supabase, userId } = await coachContext();
  if (!userId) return { error: "not_authenticated" };

  const { id, price, ...rest } = parsed.data;
  const row = { ...rest, price_cents: Math.round(price * 100) };
  const { error } = id
    ? await supabase.from("coach_services").update(row).eq("id", id).eq("coach_id", userId)
    : await supabase.from("coach_services").insert({ ...row, coach_id: userId });
  if (error) return { error: toErrorCode(error) };
  const { data } = await supabase.from("coach_profiles").select("slug").eq("id", userId).maybeSingle();
  refresh(data?.slug);
  return { ok: true };
}

export async function deleteServiceAction(serviceId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(serviceId).success) return fail("invalid_input");
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  const { error } = await supabase.from("coach_services").delete().eq("id", serviceId).eq("coach_id", userId);
  if (error) return fail(toErrorCode(error));
  const { data } = await supabase.from("coach_profiles").select("slug").eq("id", userId).maybeSingle();
  refresh(data?.slug);
  return ok();
}

// ---------------------------------------------------------------- « Où coachez-vous ? »

const placeSchema = z.object({
  name: z.string().trim().min(1).max(80),
  postcode: z.string().trim().max(10).optional(),
  lat: z.number().min(41).max(51.5),
  lng: z.number().min(-5.5).max(10),
});
const fieldKeys = z.array(z.enum(COACH_FIELD_KEYS)).max(COACH_FIELD_KEYS.length);
const formatKeys = z.array(z.enum(COACH_PLACE_FORMATS.map((format) => format.key) as [string, ...string[]])).max(COACH_PLACE_FORMATS.length);
const travelKeys = z.array(z.enum(TRAVEL_MODES.map((mode) => mode.key) as [string, ...string[]])).max(TRAVEL_MODES.length);
const departmentCodes = z.array(z.enum(IDF_DEPARTMENTS.map((department) => department.code) as [string, ...string[]])).max(IDF_DEPARTMENTS.length);
const tags = z.array(z.string().trim().min(1).max(40)).max(40);

const WHERE_FIELD_KEYS = ["formats", "travel_modes", "departments", "radius", "school"] as const satisfies readonly CoachFieldKey[];
const PARCOURS_FIELD_KEYS = ["palmares", "interventions", "specialties", "languages"] as const satisfies readonly CoachFieldKey[];

const whereSchema = z.object({
  /** Sent only when the coach picked another town. */
  place: placeSchema.nullable(),
  formats: formatKeys,
  travelModes: travelKeys,
  departments: departmentCodes,
  radius: z.number().int().min(1).max(50),
  school: text(120),
  hidden: fieldKeys,
  skipped: fieldKeys,
});
export type WhereInput = z.input<typeof whereSchema>;

/**
 * Privacy: we store a point near the town centre, moved by a fixed offset per coach.
 * Never a street address, never the browser's position.
 */
function approximatePoint(place: z.output<typeof placeSchema>, userId: string) {
  const point = jitter({ lat: place.lat, lng: place.lng }, userId);
  return { city: place.name, postal_code: place.postcode || null, lat: point.lat, lng: point.lng };
}

export async function saveWhereAction(input: WhereInput): Promise<ActionResult> {
  const parsed = whereSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  const { data: current } = await supabase.from("coach_profiles_private").select("hidden_fields, not_provided").eq("id", userId).maybeSingle();
  if (!current) return fail("not_a_coach");
  const value = parsed.data;
  const { data, error } = await supabase
    .from("coach_profiles")
    .update({
      ...(value.place ? approximatePoint(value.place, userId) : {}),
      ...formatColumns(value.formats),
      travel_modes: value.travelModes,
      departments: value.departments,
      service_radius_km: value.radius,
      training_school: value.school || null,
      hidden_fields: mergeOwnedKeys(current.hidden_fields, WHERE_FIELD_KEYS, value.hidden),
      not_provided: mergeOwnedKeys(current.not_provided, WHERE_FIELD_KEYS, value.skipped),
    })
    .eq("id", userId)
    .select("slug")
    .maybeSingle();
  if (error) return fail(toErrorCode(error));
  refresh(data?.slug);
  return ok();
}

// ---------------------------------------------------------------- parcours

const parcoursSchema = z.object({
  palmares: text(1200),
  interventions: text(1200),
  specialties: tags,
  languages: tags,
  hidden: fieldKeys,
  skipped: fieldKeys,
});
export type ParcoursInput = z.input<typeof parcoursSchema>;

export async function saveParcoursAction(input: ParcoursInput): Promise<ActionResult> {
  const parsed = parcoursSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  const { data: current } = await supabase.from("coach_profiles_private").select("hidden_fields, not_provided").eq("id", userId).maybeSingle();
  if (!current) return fail("not_a_coach");
  const value = parsed.data;
  const { data, error } = await supabase
    .from("coach_profiles")
    .update({
      palmares: value.palmares,
      interventions: value.interventions,
      specialties: [...new Set(value.specialties)],
      languages: [...new Set(value.languages)],
      hidden_fields: mergeOwnedKeys(current.hidden_fields, PARCOURS_FIELD_KEYS, value.hidden),
      not_provided: mergeOwnedKeys(current.not_provided, PARCOURS_FIELD_KEYS, value.skipped),
    })
    .eq("id", userId)
    .select("slug")
    .maybeSingle();
  if (error) return fail(toErrorCode(error));
  refresh(data?.slug);
  return ok();
}

// ---------------------------------------------------------------- onboarding, step 1

const onboardingSchema = z.object({
  firstName: text(40),
  lastName: text(40),
  birthDate,
  phone: text(20).regex(/^[0-9+().\s-]*$/),
  address: text(200),
  postalCode: text(10),
  addressCity: text(80),
  yearsExperience: z.number().int().min(0).max(60).nullable(),
  experience: text(2000),
  headline: text(120),
  bio: text(1200),
  sports: z.array(z.uuid()).max(10),
  palmares: text(1200),
  interventions: text(1200),
  specialties: tags,
  languages: tags,
  /** The main qualification: declared once, then corrected in place. */
  diploma: z.object({ kind: z.enum(QUALIFICATION_KINDS), title: text(160) }).nullable(),
  place: placeSchema.nullable(),
  formats: formatKeys,
  travelModes: travelKeys,
  departments: departmentCodes,
  radius: z.number().int().min(1).max(50),
  school: text(120),
  /** Used while the weekly hours are not set day by day. */
  hourPresets: z.array(z.enum(HOUR_PRESET_KEYS as [string, ...string[]])).max(HOUR_PRESET_KEYS.length),
  sessionPrice: z.number().min(0).max(1000).nullable(),
  monthlyPrice: z.number().min(0).max(10000).nullable(),
  hidden: fieldKeys,
  skipped: fieldKeys,
});
export type OnboardingInput = z.input<typeof onboardingSchema>;

/**
 * Saves everything the first onboarding step holds, complete or not: called on its own while
 * the coach types, and by « Continuer ». Saving twice the same thing changes nothing. What
 * "complete" means is decided elsewhere (the screen shows the gaps, the database decides
 * whether the profile can be submitted).
 */
export async function saveOnboardingAction(input: OnboardingInput, autosave = false): Promise<ActionResult> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const value = parsed.data;
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");

  const [{ data: current }, { data: services }, { data: qualifications }, { data: rules }, { data: existingSports }, { data: account }] = await Promise.all([
    supabase.from("coach_profiles").select("display_name, headline, city, slug").eq("id", userId).maybeSingle(),
    supabase.from("coach_services").select("id").eq("coach_id", userId).order("sort_order").order("created_at"),
    supabase.from("coach_qualifications").select("id, kind, title").eq("coach_id", userId).order("created_at").limit(1),
    supabase.from("availability_rules").select("weekday, start_time, end_time").eq("coach_id", userId),
    supabase.from("coach_sports").select("sport_id").eq("coach_id", userId),
    supabase.from("profiles").select("address, postal_code, city").eq("id", userId).maybeSingle(),
  ]);
  if (!current || !account) return fail("not_a_coach");

  const displayName = `${value.firstName} ${value.lastName}`.trim();
  const city = value.place?.name ?? current.city;
  let headline = value.headline || current.headline;
  if (!headline && value.sports.length && city) {
    // A plain, factual line built from the coach's own answers; they can rewrite it at any time.
    const [{ data: sport }, { locale }] = await Promise.all([supabase.from("sports").select("name_fr, name_en").eq("id", value.sports[0]!).maybeSingle(), getI18n()]);
    if (sport) headline = `Coach ${(locale === "fr" ? sport.name_fr : sport.name_en).toLowerCase()} · ${city}`.slice(0, 120);
  }

  const hidden = cleanFieldKeys(value.hidden);
  const { data, error } = await supabase
    .from("coach_profiles")
    .update({
      ...(displayName.length >= 2 ? { display_name: displayName.slice(0, 80) } : {}),
      headline,
      bio: value.bio,
      birth_date: value.birthDate,
      years_experience: value.yearsExperience,
      experience: value.experience,
      palmares: value.palmares,
      interventions: value.interventions,
      specialties: [...new Set(value.specialties)],
      languages: [...new Set(value.languages)],
      ...(value.place ? approximatePoint(value.place, userId) : {}),
      ...formatColumns(value.formats),
      travel_modes: value.travelModes,
      departments: value.departments,
      service_radius_km: value.radius,
      training_school: value.school || null,
      monthly_price_cents: value.monthlyPrice == null ? null : Math.round(value.monthlyPrice * 100),
      hidden_fields: hidden,
      not_provided: cleanFieldKeys(value.skipped),
      prices_hidden: hidden.includes("prices"),
    })
    .eq("id", userId)
    .select("slug")
    .maybeSingle();
  if (error) return fail(toErrorCode(error));

  // The account carries the same name (it signs messages and bookings), and the private details.
  const address = { address: value.address || null, postal_code: value.postalCode || null, city: value.addressCity || null };
  const moved = address.address !== account.address || address.postal_code !== account.postal_code || address.city !== account.city;
  const { error: accountError } = await supabase
    .from("profiles")
    .update({
      ...(displayName.length >= 2 ? { full_name: displayName.slice(0, 80) } : {}),
      phone: value.phone || null,
      // a point computed for the previous address no longer applies
      ...(moved ? { ...address, lat: null, lng: null } : {}),
    })
    .eq("id", userId);
  if (accountError) return fail(toErrorCode(accountError));

  // disciplines
  const had = new Set((existingSports ?? []).map((row) => row.sport_id));
  const wanted = new Set(value.sports);
  const toRemove = [...had].filter((id) => !wanted.has(id));
  const toAdd = [...wanted].filter((id) => !had.has(id));
  if (toRemove.length) await supabase.from("coach_sports").delete().eq("coach_id", userId).in("sport_id", toRemove);
  if (toAdd.length) {
    const { error: sportsError } = await supabase.from("coach_sports").insert(toAdd.map((sport_id) => ({ coach_id: userId, sport_id })));
    if (sportsError) return fail(toErrorCode(sportsError));
  }

  // the per-session price is the coach's first service
  if (value.sessionPrice != null && value.sessionPrice > 0) {
    const price_cents = Math.round(value.sessionPrice * 100);
    const first = services?.[0];
    if (first) {
      await supabase.from("coach_services").update({ price_cents }).eq("id", first.id).eq("coach_id", userId);
    } else {
      const { t } = await getI18n();
      const { error: serviceError } = await supabase
        .from("coach_services")
        .insert({ coach_id: userId, name: t.pro.onboarding.profile.defaultServiceName, duration_min: 60, price_cents, format: "private" });
      if (serviceError) return fail(toErrorCode(serviceError));
    }
  }

  // The database forces status = 'declared': only an administrator verifies a qualification.
  if (value.diploma && value.diploma.title.length >= 2) {
    const main = qualifications?.[0];
    const changed = !main || main.kind !== value.diploma.kind || main.title !== value.diploma.title;
    const { error: qualificationError } = !changed
      ? { error: null }
      : main
        ? await supabase.from("coach_qualifications").update({ kind: value.diploma.kind, title: value.diploma.title }).eq("id", main.id).eq("coach_id", userId)
        : await supabase.from("coach_qualifications").insert({ coach_id: userId, kind: value.diploma.kind, title: value.diploma.title });
    if (qualificationError) return fail(toErrorCode(qualificationError));
  }

  // Presets only replace presets: hours set day by day are never overwritten here.
  const presets = presetsFromRules(rules ?? []);
  if (presets && HOUR_PRESET_KEYS.some((key) => presets.includes(key) !== value.hourPresets.includes(key))) {
    const { error: clearError } = await supabase.from("availability_rules").delete().eq("coach_id", userId);
    if (clearError) return fail(toErrorCode(clearError));
    if (value.hourPresets.length) {
      const { error: rulesError } = await supabase.from("availability_rules").insert(presetRules(value.hourPresets).map((rule) => ({ ...rule, coach_id: userId })));
      if (rulesError) return fail(toErrorCode(rulesError));
    }
  }

  if (autosave) revalidatePath("/pro/bienvenue");
  else refresh(data?.slug);
  return ok();
}

// ---------------------------------------------------------------- qualifications & links

const qualificationSchema = z.object({
  kind: z.enum(QUALIFICATION_KINDS),
  title: z.string().trim().min(2).max(160),
  issuer: optionalText(120),
  year_obtained: z.union([z.literal(""), z.coerce.number().int().min(1960).max(new Date().getFullYear())]).transform((value) => (value === "" ? null : value)),
});

export async function addQualificationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = qualificationSchema.safeParse({
    kind: formData.get("kind"),
    title: formData.get("title"),
    issuer: formData.get("issuer") ?? "",
    year_obtained: formData.get("year_obtained") ?? "",
  });
  if (!parsed.success) return { error: "invalid_input" };
  const { supabase, userId } = await coachContext();
  if (!userId) return { error: "not_authenticated" };
  // The database forces status = 'declared' for coaches and flags the change for review
  // when the profile is already approved.
  const { error } = await supabase.from("coach_qualifications").insert({ ...parsed.data, coach_id: userId });
  if (error) return { error: toErrorCode(error) };
  const { data } = await supabase.from("coach_profiles").select("slug").eq("id", userId).maybeSingle();
  refresh(data?.slug);
  return { ok: true };
}

export async function deleteQualificationAction(qualificationId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(qualificationId).success) return fail("invalid_input");
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  const { error } = await supabase.from("coach_qualifications").delete().eq("id", qualificationId).eq("coach_id", userId);
  if (error) return fail(toErrorCode(error));
  const { data } = await supabase.from("coach_profiles").select("slug").eq("id", userId).maybeSingle();
  refresh(data?.slug);
  return ok();
}

const linksSchema = z.object({
  training_school: optionalText(120),
  instagram: z
    .string()
    .trim()
    .max(60)
    .regex(/^@?[A-Za-z0-9._]*$/)
    .transform((value) => value.replace(/^@/, "") || null),
  website: z
    .string()
    .trim()
    .max(200)
    .refine((value) => value === "" || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(value))
    .transform((value) => value || null),
});

export async function saveLinksAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = linksSchema.safeParse({
    training_school: formData.get("training_school") ?? "",
    instagram: formData.get("instagram") ?? "",
    website: formData.get("website") ?? "",
  });
  if (!parsed.success) return { error: "invalid_input" };
  const { supabase, userId } = await coachContext();
  if (!userId) return { error: "not_authenticated" };
  const { data, error } = await supabase.from("coach_profiles").update(parsed.data).eq("id", userId).select("slug").maybeSingle();
  if (error) return { error: toErrorCode(error) };
  refresh(data?.slug);
  return { ok: true };
}

// ---------------------------------------------------------------- availability

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const rulesSchema = z
  .array(z.object({ weekday: z.number().int().min(1).max(7), start: time, end: time }))
  .max(28)
  .refine((rules) => {
    // each range must run forward, and ranges of the same day must not overlap
    for (const rule of rules) if (rule.end <= rule.start) return false;
    for (let day = 1; day <= 7; day++) {
      const ranges = rules.filter((rule) => rule.weekday === day).sort((a, b) => a.start.localeCompare(b.start));
      for (let i = 1; i < ranges.length; i++) if (ranges[i]!.start < ranges[i - 1]!.end) return false;
    }
    return true;
  });

export async function saveAvailabilityAction(rules: { weekday: number; start: string; end: string }[]): Promise<ActionResult> {
  const parsed = rulesSchema.safeParse(rules);
  if (!parsed.success) return fail("invalid_input");
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");

  const { error: deleteError } = await supabase.from("availability_rules").delete().eq("coach_id", userId);
  if (deleteError) return fail(toErrorCode(deleteError));
  if (parsed.data.length) {
    const { error } = await supabase
      .from("availability_rules")
      .insert(parsed.data.map((rule) => ({ coach_id: userId, weekday: rule.weekday, start_time: rule.start, end_time: rule.end })));
    if (error) return fail(toErrorCode(error));
  }
  const { data } = await supabase.from("coach_profiles").select("slug").eq("id", userId).maybeSingle();
  refresh(data?.slug);
  return ok();
}

const settingsSchema = z.object({
  slot_step_min: z.coerce.number().refine((value) => [15, 30, 60].includes(value)),
  min_notice_hours: z.coerce.number().int().min(0).max(168),
  accepting_bookings: z.boolean(),
});

export async function saveBookingSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = settingsSchema.safeParse({
    slot_step_min: formData.get("slot_step_min"),
    min_notice_hours: formData.get("min_notice_hours"),
    accepting_bookings: formData.get("accepting_bookings") === "on",
  });
  if (!parsed.success) return { error: "invalid_input" };
  const { supabase, userId } = await coachContext();
  if (!userId) return { error: "not_authenticated" };
  const { data, error } = await supabase.from("coach_profiles").update(parsed.data).eq("id", userId).select("slug").maybeSingle();
  if (error) return { error: toErrorCode(error) };
  refresh(data?.slug);
  return { ok: true };
}

const dayOffSchema = z
  .object({ starts_on: z.iso.date(), ends_on: z.iso.date(), reason: optionalText(120) })
  .refine((value) => value.ends_on >= value.starts_on);

export async function addDayOffAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const startsOn = String(formData.get("starts_on") ?? "");
  const parsed = dayOffSchema.safeParse({
    starts_on: startsOn,
    ends_on: String(formData.get("ends_on") || startsOn),
    reason: formData.get("reason") ?? "",
  });
  if (!parsed.success) return { error: "invalid_input" };
  const { supabase, userId } = await coachContext();
  if (!userId) return { error: "not_authenticated" };
  const { error } = await supabase.from("availability_exceptions").insert({ ...parsed.data, coach_id: userId });
  if (error) return { error: toErrorCode(error) };
  refresh();
  return { ok: true };
}

export async function deleteDayOffAction(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("invalid_input");
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  const { error } = await supabase.from("availability_exceptions").delete().eq("id", id).eq("coach_id", userId);
  if (error) return fail(toErrorCode(error));
  refresh();
  return ok();
}

// ---------------------------------------------------------------- publication

/** A coach may hide or show their own listing. It is only ever public once approved. */
export async function setVisibilityAction(published: boolean): Promise<ActionResult> {
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  const { data, error } = await supabase.from("coach_profiles").update({ is_published: published }).eq("id", userId).select("slug").maybeSingle();
  if (error) return fail(toErrorCode(error));
  refresh(data?.slug);
  return ok();
}

/** Sends the profile to the human review queue. The database checks that it is complete. */
export async function submitProfileAction(): Promise<ActionResult> {
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  const { error } = await supabase.rpc("submit_coach_profile");
  if (error) return fail(toErrorCode(error));
  refresh();
  revalidatePath("/admin");
  return ok();
}

// ---------------------------------------------------------------- one-tap settings

async function patchOwnProfile(patch: CoachUpdate): Promise<ActionResult> {
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  const { data, error } = await supabase.from("coach_profiles").update(patch).eq("id", userId).select("slug").maybeSingle();
  if (error) return fail(toErrorCode(error));
  if (!data) return fail("not_a_coach");
  refresh(data.slug);
  return ok();
}

/** « Disponible pour de nouvelles demandes »: pauses new requests without hiding the profile. */
export async function setAcceptingAction(accepting: boolean): Promise<ActionResult> {
  if (typeof accepting !== "boolean") return fail("invalid_input");
  return patchOwnProfile({ accepting_bookings: accepting });
}

/** Shows or hides one field of the public profile (the eye). `prices` also drives « Prix sur demande ». */
export async function setFieldHiddenAction(key: string, hidden: boolean): Promise<ActionResult> {
  const parsed = z.object({ key: z.enum(COACH_FIELD_KEYS), hidden: z.boolean() }).safeParse({ key, hidden });
  if (!parsed.success) return fail("invalid_input");
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  const { data: current } = await supabase.from("coach_profiles_private").select("hidden_fields").eq("id", userId).maybeSingle();
  if (!current) return fail("not_a_coach");
  return patchOwnProfile({
    hidden_fields: withFieldKey(current.hidden_fields, parsed.data.key, parsed.data.hidden),
    ...(parsed.data.key === "prices" ? { prices_hidden: parsed.data.hidden } : {}),
  });
}

/** « Afficher mes prix »: off, athletes see « Prix sur demande » (both flags are kept in step). */
export async function setPricesShownAction(shown: boolean): Promise<ActionResult> {
  if (typeof shown !== "boolean") return fail("invalid_input");
  return setFieldHiddenAction("prices", !shown);
}

const packageSchema = z.object({
  monthlyPrice: z.number().min(0).max(10000).nullable(),
  monthlySessions: z.number().int().min(1).max(60).nullable(),
});

/** The optional monthly package shown next to the per-session services. */
export async function savePackageAction(input: z.input<typeof packageSchema>): Promise<ActionResult> {
  const parsed = packageSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const { monthlyPrice, monthlySessions } = parsed.data;
  return patchOwnProfile({
    monthly_price_cents: monthlyPrice == null ? null : Math.round(monthlyPrice * 100),
    monthly_sessions: monthlyPrice == null ? null : monthlySessions,
  });
}

const policySchema = z.object({ freeHours: z.number().refine(isCancelFreeHours), feePct: z.number().refine(isCancelFeePct) });

/** The coach's own cancellation and no-show policy. */
export async function savePolicyAction(input: { freeHours: number; feePct: number }): Promise<ActionResult> {
  const parsed = policySchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  return patchOwnProfile({ cancel_free_hours: parsed.data.freeHours, cancel_fee_pct: parsed.data.feePct });
}

/**
 * What the coach declares about the « Services à la Personne » approval. A declaration
 * never produces the public badge: that needs a `sap` document approved by an administrator.
 */
export async function setSapDeclaredAction(declared: boolean): Promise<ActionResult> {
  if (typeof declared !== "boolean") return fail("invalid_input");
  return patchOwnProfile({ sap_declared: declared });
}

const handle = z
  .string()
  .trim()
  .max(60)
  .regex(/^@?[A-Za-z0-9._-]*$/)
  .transform((value) => value.replace(/^@/, ""));
const socialsSchema = z.object({
  instagram: handle,
  tiktok: handle,
  /** A channel name, a handle or a link. */
  youtube: z.string().trim().max(120),
  website: z
    .string()
    .trim()
    .max(200)
    .refine((value) => value === "" || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(value)),
});

export async function saveSocialsAction(input: z.input<typeof socialsSchema>): Promise<ActionResult> {
  const parsed = socialsSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const { instagram, tiktok, youtube, website } = parsed.data;
  const socials = Object.fromEntries(Object.entries({ instagram, tiktok, youtube }).filter(([, value]) => value));
  // `instagram` and `website` also keep their own columns, read by older screens.
  return patchOwnProfile({ socials, instagram: instagram || null, website: website || null });
}

export async function setSocialsHiddenAction(hidden: boolean): Promise<ActionResult> {
  if (typeof hidden !== "boolean") return fail("invalid_input");
  return patchOwnProfile({ socials_hidden: hidden });
}

/** The BoldUP Pro plan the coach chooses. Nothing is charged: billing is not connected. */
export async function setPlanAction(plan: string): Promise<ActionResult> {
  const parsed = z.enum(COACH_PLANS.map((item) => item.key) as [string, ...string[]]).safeParse(plan);
  if (!parsed.success) return fail("invalid_input");
  return patchOwnProfile({ plan: parsed.data });
}

const prefsSchema = z.object(Object.fromEntries(NOTIFICATION_PREF_KEYS.map((key) => [key, z.boolean()])) as Record<(typeof NOTIFICATION_PREF_KEYS)[number], z.ZodBoolean>);

export async function saveNotificationPrefsAction(prefs: Record<string, boolean>): Promise<ActionResult> {
  const parsed = prefsSchema.safeParse(prefs);
  if (!parsed.success) return fail("invalid_input");
  return patchOwnProfile({ notification_prefs: parsed.data });
}

const contactSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9+().\s-]*$/)
    .transform((value) => value || null),
});

/** The account holder's name and phone (private: never shown on the public profile). */
export async function saveContactAction(input: z.input<typeof contactSchema>): Promise<ActionResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  // Role and e-mail are frozen by the database; this only touches the two fields below.
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.fullName, phone: parsed.data.phone }).eq("id", userId);
  if (error) return fail(toErrorCode(error));
  revalidatePath("/pro", "layout");
  return ok();
}

// ---------------------------------------------------------------- hour blocks

const HOUR_MS = 3_600_000;

/**
 * Closes one hour of the agenda, or reopens it when it is already closed. The database
 * refuses a block over a session or a pending request (`slot_unavailable`), and from then
 * on `open_slots` and `request_booking` treat the hour as unavailable.
 */
export async function toggleBlockAction(startsAt: string): Promise<ActionResult<{ blocked: boolean }>> {
  const parsed = z.iso.datetime({ offset: true }).safeParse(startsAt);
  if (!parsed.success) return fail("invalid_input");
  const start = new Date(parsed.data);
  // whole hours only (Paris is always a whole number of hours from UTC), from now to three months ahead
  if (start.getTime() % HOUR_MS !== 0) return fail("invalid_input");
  const now = Date.now();
  if (start.getTime() + HOUR_MS <= now || start.getTime() > now + 92 * 24 * HOUR_MS) return fail("invalid_input");

  const { supabase, userId } = await coachContext();
  if (!userId) return fail("not_authenticated");
  const { data: existing, error: readError } = await supabase.from("availability_blocks").select("id").eq("coach_id", userId).eq("starts_at", start.toISOString()).maybeSingle();
  if (readError) return fail(toErrorCode(readError));

  if (existing) {
    const { error } = await supabase.from("availability_blocks").delete().eq("id", existing.id).eq("coach_id", userId);
    if (error) return fail(toErrorCode(error));
  } else {
    const { error } = await supabase
      .from("availability_blocks")
      .insert({ coach_id: userId, starts_at: start.toISOString(), ends_at: new Date(start.getTime() + HOUR_MS).toISOString() });
    if (error) return fail(toErrorCode(error));
  }
  const { data } = await supabase.from("coach_profiles").select("slug").eq("id", userId).maybeSingle();
  refresh(data?.slug);
  return ok({ blocked: !existing });
}

// ---------------------------------------------------------------- notifications

/** « Tout marquer comme lu », from the BoldUP Pro notifications screen. */
export async function markProNotificationsReadAction(): Promise<void> {
  const { supabase, userId } = await coachContext();
  if (!userId) return;
  // The guard trigger only lets a user flip `read_at` on their own notifications.
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
  revalidatePath("/pro", "layout");
  revalidatePath("/notifications");
}
