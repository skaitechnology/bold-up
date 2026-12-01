// The optional « Profil sportif » of the athlete's « Mes informations » sheet: date of
// birth, sex, height, weight, sessions per week (the fields of the client's prototype).
//
// The `profiles` table has no column for them, so they are kept in the person's browser
// only and the sheet says so. Nothing in this file touches the network or the database.
// Pure helpers, unit-tested; the React part lives in `profile-menu.tsx`.

export const TRAINING_PROFILE_KEY = "bu.athlete.training.v1";

export const SEXES = ["female", "male", "other"] as const;
export type Sex = (typeof SEXES)[number];
export const SESSIONS_PER_WEEK = ["1", "2", "3", "4", "5+"] as const;
export type SessionsPerWeek = (typeof SESSIONS_PER_WEEK)[number];

export type TrainingProfile = {
  birthDate: string;
  sex: Sex | "";
  /** Centimetres, as typed ("" when empty). */
  height: string;
  /** Kilograms, as typed. */
  weight: string;
  perWeek: SessionsPerWeek | "";
};

export const EMPTY_TRAINING_PROFILE: TrainingProfile = { birthDate: "", sex: "", height: "", weight: "", perWeek: "" };

/** The prototype's bounds: 100 to 250 cm, 30 to 300 kg. */
export const HEIGHT_LIMITS = { min: 100, max: 250 } as const;
export const WEIGHT_LIMITS = { min: 30, max: 300 } as const;

export type BmiBand = "under" | "normal" | "over" | "obese";

/**
 * Body mass index from a height in centimetres and a weight in kilograms, with one
 * decimal, and its band (the prototype's four labels: under 18.5, under 25, under 30,
 * and above). Null when either value is missing or outside the accepted bounds.
 */
export function bodyMassIndex(heightCm: number, weightKg: number): { value: number; band: BmiBand } | null {
  if (!Number.isFinite(heightCm) || !Number.isFinite(weightKg)) return null;
  if (heightCm < HEIGHT_LIMITS.min || heightCm > HEIGHT_LIMITS.max || weightKg < WEIGHT_LIMITS.min || weightKg > WEIGHT_LIMITS.max) return null;
  const metres = heightCm / 100;
  const value = Math.round((weightKg / (metres * metres)) * 10) / 10;
  const band: BmiBand = value < 18.5 ? "under" : value < 25 ? "normal" : value < 30 ? "over" : "obese";
  return { value, band };
}

/** Reads what the browser kept. Anything missing or malformed becomes an empty field. */
export function parseTrainingProfile(raw: string | null | undefined): TrainingProfile {
  if (!raw) return EMPTY_TRAINING_PROFILE;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_TRAINING_PROFILE;
  }
  if (!data || typeof data !== "object") return EMPTY_TRAINING_PROFILE;
  const source = data as Record<string, unknown>;
  const text = (key: string, pattern: RegExp) => (typeof source[key] === "string" && pattern.test(source[key] as string) ? (source[key] as string) : "");
  return {
    birthDate: text("birthDate", /^\d{4}-\d{2}-\d{2}$/),
    sex: (SEXES as readonly string[]).includes(source.sex as string) ? (source.sex as Sex) : "",
    height: text("height", /^\d{2,3}([.,]\d)?$/),
    weight: text("weight", /^\d{2,3}([.,]\d)?$/),
    perWeek: (SESSIONS_PER_WEEK as readonly string[]).includes(source.perWeek as string) ? (source.perWeek as SessionsPerWeek) : "",
  };
}

export const isEmptyTrainingProfile = (profile: TrainingProfile) => !profile.birthDate && !profile.sex && !profile.height && !profile.weight && !profile.perWeek;

/** "58,5" and "58.5" are the same weight. */
export const toNumber = (value: string) => Number(value.replace(",", "."));
