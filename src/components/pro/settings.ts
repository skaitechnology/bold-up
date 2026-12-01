// Small pure pieces shared by the settings screens and their server actions.

/** Stored in `coach_profiles.notification_prefs`. A missing key means the default below. */
export const NOTIFICATION_PREF_KEYS = ["requests", "messages", "reminders", "news"] as const;
export type NotificationPref = (typeof NOTIFICATION_PREF_KEYS)[number];
export const NOTIFICATION_PREF_DEFAULTS: Record<NotificationPref, boolean> = { requests: true, messages: true, reminders: true, news: false };

export function readNotificationPrefs(stored: unknown): Record<NotificationPref, boolean> {
  const source = (stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {}) as Record<string, unknown>;
  return Object.fromEntries(
    NOTIFICATION_PREF_KEYS.map((key) => [key, typeof source[key] === "boolean" ? (source[key] as boolean) : NOTIFICATION_PREF_DEFAULTS[key]]),
  ) as Record<NotificationPref, boolean>;
}

export const SOCIAL_KEYS = ["instagram", "tiktok", "youtube"] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];

/** `coach_profiles.socials` as the three handles the profile shows (the older `instagram` column is the fallback). */
export function readSocials(stored: unknown, legacyInstagram?: string | null): Record<SocialKey, string> {
  const source = (stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {}) as Record<string, unknown>;
  const value = (key: SocialKey) => (typeof source[key] === "string" ? (source[key] as string).trim() : "");
  return { instagram: value("instagram") || (legacyInstagram ?? "").trim(), tiktok: value("tiktok"), youtube: value("youtube") };
}

/** Where a handle leads. A YouTube entry may already be a link. */
export function socialUrl(key: SocialKey, handle: string): string {
  const clean = handle.trim().replace(/^@/, "");
  if (/^https?:\/\//i.test(handle.trim())) return handle.trim();
  if (key === "instagram") return `https://www.instagram.com/${clean}`;
  if (key === "tiktok") return `https://www.tiktok.com/@${clean}`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(clean)}`;
}
