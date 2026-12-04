import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { destinationFor, safeNext } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/** An account is "new" for this long after its creation (the time to come back from Google). */
const NEW_ACCOUNT_MS = 10 * 60 * 1000;

/**
 * Landing point for every e-mail link and OAuth provider:
 * exchanges the one-time code (or token hash) for a session cookie, then redirects.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next"));
  const wantsCoach = searchParams.get("role") === "coach";

  if (!isSupabaseConfigured) return NextResponse.redirect(`${origin}/connexion?erreur=lien`);
  const supabase = await createClient();
  let failed = true;
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    failed = Boolean(error);
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    failed = Boolean(error);
  }
  if (failed) return NextResponse.redirect(`${origin}/connexion?erreur=lien`);

  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return NextResponse.redirect(`${origin}/connexion?erreur=lien`);

  // "Continue with Google" from the coach sign-up screen: OAuth accounts start as customers,
  // the database function upgrades them to a (draft) coach account. Only an account created by
  // this very sign-in: an athlete who already had an account and used the coach screen keeps it
  // as it is, and is offered the explicit « Devenir coach » page instead (an athlete account
  // turned into a coach account lands in BoldUP Pro at every sign-in from then on).
  if (wantsCoach) {
    const { data: auth } = await supabase.auth.getUser();
    const created = auth.user?.created_at ? Date.parse(auth.user.created_at) : NaN;
    if (Date.now() - created < NEW_ACCOUNT_MS) await supabase.rpc("become_coach");
    else {
      const { data: existing } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
      if (existing?.role === "customer") return NextResponse.redirect(`${origin}/devenir-coach`);
    }
  }

  const { data: profile } = await supabase.from("profiles").select("role, is_suspended").eq("id", userId).maybeSingle();
  if (!profile || profile.is_suspended) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/connexion?erreur=suspendu`);
  }
  return NextResponse.redirect(`${origin}${destinationFor(profile.role, next)}`);
}
