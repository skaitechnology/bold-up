// Where a person lands after signing in. Pure: no I/O, unit-tested (tests/unit/destination.test.ts).

import type { Database } from "@/lib/database.types";

export type UserRole = Database["public"]["Enums"]["user_role"];

export function homeFor(role: UserRole): string {
  if (role === "coach") return "/pro";
  if (role === "admin") return "/admin";
  return "/";
}

/** Only same-site relative paths are accepted as a post-login destination. */
export function safeNext(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return null;
  // control characters are dropped by browsers: "/\t/other.site" would become "//other.site"
  if ([...raw].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return null;
  return raw;
}

/** The area a path belongs to, once "..", "//" and percent-encoding are resolved. */
function areaOf(path: string): "pro" | "admin" | "site" {
  let pathname = new URL(path, "http://local").pathname;
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    // malformed escape: judged as written
  }
  const first = new URL(pathname.replace(/\/{2,}/g, "/"), "http://local").pathname.split("/").filter(Boolean)[0]?.toLowerCase();
  return first === "pro" ? "pro" : first === "admin" ? "admin" : "site";
}

/**
 * `next` when the role may go there, otherwise the role's own home: an athlete never reaches
 * the coaches' side or the back office this way, a coach never the back office, an
 * administrator never a coach's dashboard.
 */
export function destinationFor(role: UserRole, next?: string | null): string {
  const path = safeNext(next);
  if (!path) return homeFor(role);
  const area = areaOf(path);
  if (area === "admin" && role !== "admin") return homeFor(role);
  if (area === "pro" && role !== "coach") return homeFor(role);
  return path;
}

/**
 * A coach who was never verified stays in the onboarding. One who was (even if a document
 * has expired since) keeps their agenda and the rest of BoldUP Pro.
 */
export function mustOnboard(coach: { verification_status: string; verified_at: string | null } | null): boolean {
  return !coach || (coach.verified_at == null && coach.verification_status !== "approved");
}
