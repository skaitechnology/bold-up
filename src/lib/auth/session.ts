import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { mustOnboard, type UserRole } from "./destination";

export { destinationFor, homeFor, safeNext, type UserRole } from "./destination";

export type SessionUser = {
  id: string;
  email: string;
  role: UserRole;
  fullName: string;
  city: string | null;
  isDemo: boolean;
};

/**
 * The signed-in user with their role, or null.
 * The JWT is verified (not just read from the cookie) and the role always comes from the
 * database, never from anything the browser sends. Cached for the duration of one request.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || !userId) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, role, full_name, city, is_demo, is_suspended")
    .eq("id", userId)
    .maybeSingle();
  if (!profile || profile.is_suspended) return null;

  return {
    id: profile.id,
    email: profile.email,
    role: profile.role,
    fullName: profile.full_name,
    city: profile.city,
    isDemo: profile.is_demo,
  };
});

export async function requireUser(next: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/connexion?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireCoach(next = "/pro"): Promise<SessionUser> {
  const user = await requireUser(next);
  if (user.role !== "coach") redirect(user.role === "admin" ? "/admin" : "/devenir-coach");
  return user;
}

/** The signed-in coach's verification state (cached for the request). */
export const getCoachAccess = cache(async (userId: string) => {
  const supabase = await createClient();
  const { data } = await supabase.from("coach_profiles").select("verification_status, verified_at").eq("id", userId).maybeSingle();
  return data;
});

/**
 * Every BoldUP Pro page except the onboarding and the documents: a coach who was never
 * verified is sent back to the onboarding. Checked page by page (a layout does not run again
 * on client navigation); server actions stay protected by the database.
 */
export async function requireActiveCoach(next = "/pro"): Promise<SessionUser> {
  const user = await requireCoach(next);
  if (mustOnboard(await getCoachAccess(user.id))) redirect("/pro/bienvenue");
  return user;
}

/** Admin pages answer 404 to everyone else: the back office does not advertise itself. */
export async function requireAdmin(next = "/admin"): Promise<SessionUser> {
  const user = await requireUser(next);
  if (user.role !== "admin") notFound();
  return user;
}
