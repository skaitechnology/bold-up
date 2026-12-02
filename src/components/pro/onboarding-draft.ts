// What is typed in the onboarding and not saved yet, kept in this tab (sessionStorage) so that a
// reload in the middle of a sentence loses nothing. Emptied as soon as the server has it, and gone
// with the tab: it holds private details.

import type { HourPreset, ParcoursValue, WhereValue, FieldFlags } from "./profile-draft";

/** Everything the first step lets a coach edit. */
export type OnboardingDraft = {
  firstName: string;
  lastName: string;
  birthDate: string;
  phone: string;
  address: string;
  postalCode: string;
  addressCity: string;
  headline: string;
  bio: string;
  sportIds: string[];
  years: string;
  experience: string;
  parcours: ParcoursValue;
  where: WhereValue;
  flags: FieldFlags;
  diplomaKind: string;
  diplomaTitle: string;
  presets: HourPreset[];
  sessionPrice: string;
  monthlyPrice: string;
};

const keyOf = (userId: string) => `bu.pro.onboarding.v1.${userId}`;

export function readDraft(userId: string): string | null {
  try {
    return window.sessionStorage.getItem(keyOf(userId));
  } catch {
    return null;
  }
}
export function writeDraft(userId: string, json: string) {
  try {
    window.sessionStorage.setItem(keyOf(userId), json);
  } catch {
    // private browsing or storage full: the server copy, one second later, is enough
  }
}
export function clearDraft(userId: string) {
  try {
    window.sessionStorage.removeItem(keyOf(userId));
  } catch {
    // nothing to clear
  }
}

/** The stored draft on top of what the server knows. Anything unreadable or of another shape is ignored. */
export function mergeDraft(saved: OnboardingDraft, json: string | null): OnboardingDraft {
  if (!json) return saved;
  try {
    const draft = JSON.parse(json) as Record<string, unknown>;
    if (!draft || typeof draft !== "object") return saved;
    const sameShape = (key: keyof OnboardingDraft) => {
      const [a, b] = [saved[key], draft[key]];
      return b !== undefined && b !== null && typeof a === typeof b && Array.isArray(a) === Array.isArray(b);
    };
    return Object.fromEntries((Object.keys(saved) as (keyof OnboardingDraft)[]).map((key) => [key, sameShape(key) ? draft[key] : saved[key]])) as OnboardingDraft;
  } catch {
    return saved;
  }
}
