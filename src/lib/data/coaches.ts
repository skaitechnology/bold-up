import "server-only";
import { cache } from "react";
import { visitorView } from "@/lib/domain";
import { createClient } from "@/lib/supabase/server";
import type { CoachCard, SportRef } from "@/lib/search";

// A coach can hide personal fields from the public profile (`coach_profiles.hidden_fields`,
// keys in COACH_FIELD_KEYS) or leave optional ones out (`not_provided`). The masking is
// done by the DATABASE (supabase/migrations/20261130100300_noir_volt_privacy.sql): the
// API roles cannot read those columns of `coach_profiles`, nor `coach_services.price_cents`,
// at all. This file reads `coach_profiles_public` and `coach_services_public`, the views
// that blank what is hidden for everyone, the coach's own preview included ("this is what
// athletes will see"). The switches (`hidden_fields`…) and the date of birth never get
// here; `visitorView` only tidies what the views return (trimmed text, known keys).
// Never read these columns from the table in a public page: the request would be refused.

// ---------------------------------------------------------------- cards (lists and maps)

const CARD_COLUMNS =
  "id, slug, display_name, headline, city, lat, lng, photo_path, service_radius_km, at_home, at_gym, outdoor, online, at_company, years_experience, is_demo, accepting_bookings, prices_hidden, min_price_cents, monthly_price_cents, monthly_sessions, languages, specialties, levels, coach_sports(sports(id, slug, name_fr, name_en, icon, sort_order)), coach_qualifications(status), availability_rules(weekday)";

type CardRow = {
  id: string;
  slug: string;
  display_name: string;
  headline: string;
  city: string | null;
  lat: number | null;
  lng: number | null;
  photo_path: string | null;
  service_radius_km: number | null;
  at_home: boolean | null;
  at_gym: boolean | null;
  outdoor: boolean | null;
  online: boolean | null;
  at_company: boolean | null;
  years_experience: number | null;
  is_demo: boolean;
  accepting_bookings: boolean;
  prices_hidden: boolean | null;
  /** Cheapest active service. Null without one, and whenever the prices are hidden. */
  min_price_cents: number | null;
  monthly_price_cents: number | null;
  monthly_sessions: number | null;
  languages: string[] | null;
  specialties: string[] | null;
  levels: string[] | null;
  coach_sports: { sports: (SportRef & { sort_order: number }) | null }[];
  coach_qualifications: { status: string }[];
  availability_rules: { weekday: number }[];
};

/** `prices_hidden` as the view gives it. Anything but a clear "shown" counts as hidden. */
const pricesHidden = (row: { prices_hidden: boolean | null }) => row.prices_hidden !== false;

/**
 * A row of `coach_profiles_public` as a public card. Hidden fields arrive blank: a hidden
 * photo becomes the monogram, hidden prices become « Prix sur demande », hidden places and
 * languages no longer answer the matching filters, a hidden travel distance is not given.
 */
export function toCoachCard(row: CardRow, sapApproved: ReadonlySet<string> = new Set()): CoachCard {
  const view = visitorView({ ...row, prices_hidden: pricesHidden(row) });
  const sports = row.coach_sports
    .map((entry) => entry.sports)
    .filter((sport): sport is SportRef & { sort_order: number } => Boolean(sport))
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ id, slug, name_fr, name_en, icon }) => ({ id, slug, name_fr, name_en, icon }));
  return {
    id: row.id,
    slug: row.slug,
    displayName: row.display_name,
    headline: row.headline,
    city: row.city,
    lat: row.lat,
    lng: row.lng,
    photoPath: view.photoPath,
    serviceRadiusKm: view.radiusKm,
    atHome: view.formats.includes("home"),
    atGym: view.formats.includes("gym"),
    outdoor: view.formats.includes("outdoor"),
    online: view.formats.includes("online"),
    atCompany: view.formats.includes("company"),
    yearsExperience: row.years_experience,
    isDemo: row.is_demo,
    acceptingBookings: row.accepting_bookings,
    sports,
    weekdays: [...new Set(row.availability_rules.map((rule) => rule.weekday))].sort((a, b) => a - b),
    minPriceCents: view.pricesShown ? row.min_price_cents : null,
    pricesHidden: !view.pricesShown,
    monthlyPriceCents: view.monthlyPriceCents,
    languages: view.languages,
    specialties: view.specialties,
    levels: row.levels ?? [],
    sapApproved: sapApproved.has(row.id),
    diplomaVerified: row.coach_qualifications.some((qualification) => qualification.status === "verified"),
    distanceKm: null,
  };
}

/**
 * Coaches whose SAP document (« Services à la Personne ») was approved by an administrator.
 * Documents are private, so the answer comes from a database function that says only this.
 * A self-declaration (`sap_declared`) never counts.
 */
export const listSapApprovedCoachIds = cache(async (): Promise<Set<string>> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("sap_approved_coach_ids");
  // the badge is a bonus: if the question cannot be answered, nobody gets it
  if (error) return new Set();
  return new Set(data ?? []);
});

/**
 * Every coach visible on the marketplace: approved by an admin AND published.
 * The explicit filters matter: like row level security, the view also gives a coach their
 * own draft, which must never leak into public listings.
 */
export const listPublicCoaches = cache(async (): Promise<CoachCard[]> => {
  const supabase = await createClient();
  const [{ data, error }, sap] = await Promise.all([
    supabase.from("coach_profiles_public").select(CARD_COLUMNS).eq("is_published", true).eq("verification_status", "approved").order("display_name"),
    listSapApprovedCoachIds(),
  ]);
  if (error) throw new Error(`listPublicCoaches: ${error.message}`);
  return data.map((row) => toCoachCard(row, sap));
});

export const listCoachCardsByIds = cache(async (ids: string[]): Promise<CoachCard[]> => {
  if (ids.length === 0) return [];
  const supabase = await createClient();
  const [{ data, error }, sap] = await Promise.all([
    supabase.from("coach_profiles_public").select(CARD_COLUMNS).in("id", ids).eq("is_published", true).eq("verification_status", "approved"),
    listSapApprovedCoachIds(),
  ]);
  if (error) throw new Error(`listCoachCardsByIds: ${error.message}`);
  return data.map((row) => toCoachCard(row, sap));
});

/** Active sports, in display order, each with the family it belongs to (`group_key`, see lib/disciplines). */
export const listSports = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sports")
    .select("id, slug, name_fr, name_en, icon, sort_order, is_active, group_key")
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw new Error(`listSports: ${error.message}`);
  return data;
});

// ---------------------------------------------------------------- the public profile

const PROFILE_COLUMNS =
  "id, slug, display_name, headline, bio, experience, years_experience, photo_path, city, postal_code, lat, lng, service_radius_km, at_home, at_gym, outdoor, online, at_company, levels, formats, training_school, instagram, website, slot_step_min, min_notice_hours, accepting_bookings, verification_status, is_published, verified_at, is_demo, age, palmares, interventions, specialties, languages, travel_modes, departments, monthly_price_cents, monthly_sessions, prices_hidden, socials, cancel_free_hours, cancel_fee_pct, coach_sports(sports(id, slug, name_fr, name_en, icon, sort_order, group_key)), coach_services:coach_services_public(id, name, description, duration_min, price_cents, format, is_active, sort_order), coach_qualifications(id, kind, title, issuer, year_obtained, status, created_at), coach_media(id, path, sort_order), availability_rules(weekday, start_time, end_time)";

export type SocialLink = { network: "instagram" | "tiktok" | "youtube" | "facebook" | "linkedin"; label: string; href: string };

const SOCIAL_NETWORKS: Record<SocialLink["network"], (handle: string) => string> = {
  instagram: (handle) => `https://www.instagram.com/${encodeURIComponent(handle)}`,
  tiktok: (handle) => `https://www.tiktok.com/@${encodeURIComponent(handle)}`,
  youtube: (handle) => `https://www.youtube.com/results?search_query=${encodeURIComponent(handle)}`,
  facebook: (handle) => `https://www.facebook.com/${encodeURIComponent(handle)}`,
  linkedin: (handle) => `https://www.linkedin.com/in/${encodeURIComponent(handle)}`,
};

/** Only http(s) links ever reach an `href`: a stored value can never become a `javascript:` URL. */
function safeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * The coach's networks as links. `socials` is a free JSON object ({ instagram: "@lea", … });
 * a value is either a handle or a full link. The older `instagram` column is used as a fallback.
 */
function toSocialLinks(socials: unknown, instagram: string | null): SocialLink[] {
  const source = socials && typeof socials === "object" && !Array.isArray(socials) ? (socials as Record<string, unknown>) : {};
  const links: SocialLink[] = [];
  for (const network of Object.keys(SOCIAL_NETWORKS) as SocialLink["network"][]) {
    const stored = typeof source[network] === "string" ? (source[network] as string) : network === "instagram" ? (instagram ?? "") : "";
    const raw = stored.trim().slice(0, 200);
    if (!raw) continue;
    if (/^https?:\/\//i.test(raw)) {
      const href = safeUrl(raw);
      const path = href ? new URL(href).pathname.replace(/^\/+|\/+$/g, "") : "";
      if (href) links.push({ network, label: path || network, href });
      continue;
    }
    const handle = raw.replace(/^@/, "");
    if (handle) links.push({ network, label: network === "youtube" ? handle : `@${handle}`, href: SOCIAL_NETWORKS[network](handle) });
  }
  return links;
}

export type CoachProfile = NonNullable<Awaited<ReturnType<typeof getCoachBySlug>>>;

/**
 * Full coach profile by public slug. The database decides who may read it, with the same
 * rule as row level security on the table: everyone for an approved and published profile,
 * otherwise only the owner, admins and the customers who dealt with the coach.
 *
 * What is returned is the PUBLIC face, for every caller: the view blanks each field the
 * coach hides and withholds the prices when they are hidden. The raw columns
 * (`hidden_fields`, `birth_date`, `socials_hidden`…) are not readable here at all.
 */
export const getCoachBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("coach_profiles_public").select(PROFILE_COLUMNS).eq("slug", slug).maybeSingle();
  if (error) throw new Error(`getCoachBySlug: ${error.message}`);
  if (!data) return null;

  const { age, socials, prices_hidden, instagram, service_radius_km, coach_services, ...rest } = data;
  const view = visitorView({ ...data, prices_hidden: pricesHidden({ prices_hidden }), service_radius_km });

  const sports = data.coach_sports
    .map((entry) => entry.sports)
    .filter((sport): sport is NonNullable<typeof sport> => Boolean(sport))
    .sort((a, b) => a.sort_order - b.sort_order);
  const services = coach_services
    // the figure itself is withheld by the view, not only its display
    .map((service) => ({ ...service, price_cents: view.pricesShown ? service.price_cents : null }))
    // cheapest first within a rank; with hidden prices the amounts play no part, so the order says nothing about them
    .sort((a, b) => a.sort_order - b.sort_order || (a.price_cents ?? 0) - (b.price_cents ?? 0) || a.name.localeCompare(b.name));
  const sapApproved = (await listSapApprovedCoachIds()).has(data.id);

  return {
    ...rest,
    photo_path: view.photoPath,
    bio: view.bio,
    palmares: view.palmares,
    interventions: view.interventions,
    specialties: view.specialties,
    languages: view.languages,
    travel_modes: view.travelModes,
    departments: view.departments,
    training_school: view.school,
    at_gym: view.formats.includes("gym"),
    at_home: view.formats.includes("home"),
    outdoor: view.formats.includes("outdoor"),
    online: view.formats.includes("online"),
    at_company: view.formats.includes("company"),
    /** Null when the coach hides how far they travel. */
    radius_km: view.radiusKm,
    /** Age in whole years, computed by the database: the date of birth never leaves it. Null when not given or hidden. */
    age,
    prices_hidden: !view.pricesShown,
    monthly_price_cents: view.monthlyPriceCents,
    monthly_sessions: view.monthlySessions,
    /** Empty when the coach hides their networks (the view then returns none of them). */
    social_links: toSocialLinks(socials, instagram),
    website: safeUrl(data.website),
    /** True only when an administrator approved the coach's SAP document. */
    sap_approved: sapApproved,
    sports,
    services,
  };
});

export const getFavoriteCoachIds = cache(async (userId: string): Promise<string[]> => {
  const supabase = await createClient();
  const { data } = await supabase.from("favorites").select("coach_id").eq("customer_id", userId);
  return (data ?? []).map((row) => row.coach_id);
});
