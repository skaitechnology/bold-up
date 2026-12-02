import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { parisDateKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/**
 * « Exporter mes données »: the signed-in coach's own rows, as one JSON file.
 * Read with their own session, so row level security decides what is in it; uploaded files
 * are listed (name, type, status), not embedded. The profile and the prices come from the
 * `*_private` views, the only place where the coach's own personal columns can be read.
 */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  if (user.role !== "coach") return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const supabase = await createClient();
  const [account, profile, sports, services, qualifications, rules, daysOff, blocks, documents, bookings, conversations] = await Promise.all([
    supabase.from("profiles").select("email, full_name, phone, address, city, postal_code, locale, created_at, deletion_requested_at").eq("id", user.id).maybeSingle(),
    supabase.from("coach_profiles_private").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("coach_sports").select("sports(slug, name_fr, name_en)").eq("coach_id", user.id),
    supabase.from("coach_services_private").select("name, description, duration_min, price_cents, format, is_active, created_at").eq("coach_id", user.id),
    supabase.from("coach_qualifications").select("kind, title, issuer, year_obtained, status, created_at").eq("coach_id", user.id),
    supabase.from("availability_rules").select("weekday, start_time, end_time").eq("coach_id", user.id),
    supabase.from("availability_exceptions").select("starts_on, ends_on, reason").eq("coach_id", user.id),
    supabase.from("availability_blocks").select("starts_at, ends_at, reason").eq("coach_id", user.id),
    supabase.from("coach_documents").select("type_code, file_name, mime_type, size_bytes, status, reference, expires_on, review_note, created_at").eq("coach_id", user.id),
    supabase.from("bookings").select("status, starts_at, ends_at, service_name, duration_min, price_cents, location_kind, created_at").eq("coach_id", user.id).order("starts_at"),
    supabase.from("conversations").select("created_at, last_message_at").eq("coach_id", user.id),
  ]);

  const body = {
    exported_at: new Date().toISOString(),
    source: "BoldUP Pro",
    account: account.data,
    coach_profile: profile.data,
    sports: (sports.data ?? []).map((row) => row.sports),
    services: services.data ?? [],
    qualifications: qualifications.data ?? [],
    availability: { weekly_hours: rules.data ?? [], days_off: daysOff.data ?? [], blocked_hours: blocks.data ?? [] },
    documents: documents.data ?? [],
    bookings: bookings.data ?? [],
    conversations: conversations.data ?? [],
  };

  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="boldup-pro-export-${parisDateKey(new Date())}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
