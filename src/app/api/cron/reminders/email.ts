import "server-only";
import { getDictionary } from "@/lib/i18n";
import { reminderMessage, reminderWhen } from "@/lib/reminders";

// E-mail reminders through Resend (https://resend.com), over fetch. Without both variables the
// channel does not exist: it cannot be chosen, and nothing is claimed from the database.

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.REMINDER_FROM_EMAIL);
}

export type EmailReminder = {
  reminder_id: string;
  email: string;
  customer_name: string;
  coach_name: string;
  service_name: string;
  starts_at: string;
  message: string | null;
  locale: string;
};

/** Sends one reminder. Returns null when the provider accepted it, otherwise why not. */
export async function sendReminderEmail(row: EmailReminder, now: Date = new Date()): Promise<string | null> {
  const locale = row.locale === "en" ? "en" : "fr";
  const words = getDictionary(locale).pro.reminders;
  const body = row.message || reminderMessage(words, { client: row.customer_name, coach: row.coach_name, startsAt: row.starts_at }, now, locale);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(10_000),
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        // the provider drops a second send of the same reminder
        "Idempotency-Key": row.reminder_id,
      },
      body: JSON.stringify({
        from: process.env.REMINDER_FROM_EMAIL,
        to: [row.email],
        subject: words.emailSubject(row.coach_name, reminderWhen(words, row.starts_at, now, locale)).replace(/[\r\n]+/g, " "),
        text: `${body}\n\n${row.service_name}\n\n${words.emailFooter}`,
      }),
    });
    return response.ok ? null : `provider ${response.status}`;
  } catch (error) {
    return error instanceof Error ? error.name : "network";
  }
}
