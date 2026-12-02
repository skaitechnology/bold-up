import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isEmailConfigured, sendReminderEmail } from "./email";

export const maxDuration = 60;

/**
 * Delivers the reminders that are due. In the app: the database already does it every minute
 * (pg_cron), this is the fallback. By e-mail: claimed here, only when a provider is configured,
 * and marked sent only once the provider accepted it. Protected by CRON_SECRET.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const admin = createAdminClient();
  const { data: app, error: appError } = await admin.rpc("dispatch_app_reminders");
  if (appError) return NextResponse.json({ error: "failed" }, { status: 500 });
  if (!isEmailConfigured()) return NextResponse.json({ app: app ?? 0, email: "not_configured" });

  const { data: claimed, error } = await admin.rpc("claim_email_reminders", { p_limit: 25 });
  if (error) return NextResponse.json({ app: app ?? 0, error: "failed" }, { status: 500 });
  const counts = { sent: 0, failed: 0 };
  // five at a time: 25 reminders fit in the time limit even when the provider is slow
  for (let index = 0; index < (claimed ?? []).length; index += 5) {
    await Promise.all(
      (claimed ?? []).slice(index, index + 5).map(async (row) => {
        const problem = await sendReminderEmail(row);
        await admin.rpc("finish_reminder", { p_reminder_id: row.reminder_id, p_ok: problem === null, p_error: problem ?? undefined });
        counts[problem === null ? "sent" : "failed"] += 1;
      }),
    );
  }
  return NextResponse.json({ app: app ?? 0, email: counts });
}
