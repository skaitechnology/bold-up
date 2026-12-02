import type { Metadata } from "next";
import Link from "next/link";
import { clsx } from "clsx";
import { Bell, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { RequestRow } from "@/components/pro/request-row";
import { Button } from "@/components/ui/button";
import { markProNotificationsReadAction } from "@/lib/actions/pro";
import { requireActiveCoach, safeNext } from "@/lib/auth/session";
import { listBookings, type BookingView } from "@/lib/data/bookings";
import { ELSEWHERE_KINDS, listDocumentTypes, listRecentReminders } from "@/lib/data/pro";
import { formatDayShort, formatPrice, formatTime, parisDateKey } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { notificationText } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.notifications.title };
}

const DAY_MS = 24 * 3_600_000;
/** Which block a notification belongs to; whatever is left is about the coach's application. */
const groupOf = (kind: string): "cancelled" | "moved" | "reminders" | "admin" =>
  kind === "booking_cancelled" || kind === "booking_declined" ? "cancelled" : kind === "session_moved" || kind === "booking_moved" ? "moved" : kind === "booking_reminder" ? "reminders" : "admin";

function Group({ title, action, children, testId }: { title: string; action?: ReactNode; children: ReactNode; testId: string }) {
  return (
    <section className="mt-11" data-testid={testId}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-semibold text-ink">{title}</h2>
        {action}
      </div>
      <div className="mt-2 border-y border-line">{children}</div>
    </section>
  );
}

/** One place for everything that is waiting or that happened, grouped. Requests are answered here. */
export default async function ProNotificationsPage() {
  const user = await requireActiveCoach("/pro/notifications");
  const [{ t, locale }, supabase, types, bookings, reminders] = await Promise.all([getI18n(), createClient(), listDocumentTypes(), listBookings("coach", user.id), listRecentReminders(user.id)]);
  const { data: rows } = await supabase
    .from("notifications")
    .select("id, kind, data, link, read_at, created_at")
    .eq("user_id", user.id)
    .not("kind", "in", `(${ELSEWHERE_KINDS.join(",")})`)
    .order("created_at", { ascending: false })
    .limit(60);
  const n = t.pro.notifications;
  const items = rows ?? [];
  const unread = items.some((item) => !item.read_at);
  const now = new Date();
  const todayKey = parisDateKey(now);
  const pending = bookings.filter((booking) => booking.status === "requested" && new Date(booking.starts_at) > now);
  const isNew = (booking: BookingView) => now.getTime() - new Date(booking.created_at).getTime() < DAY_MS;
  const fresh = pending.filter(isNew);
  const waiting = pending.filter((booking) => !isNew(booking));
  const documentName = (code: string) => {
    const type = types.find((item) => item.code === code);
    return type ? localizedName(type, locale) : code;
  };
  const when = (iso: string) => (parisDateKey(iso) === todayKey ? formatTime(iso, locale) : `${formatDayShort(iso, locale)} · ${formatTime(iso, locale)}`);

  const requestList = (list: BookingView[]) => (
    <div className="divide-y divide-line">
      {list.map((booking) => (
        <RequestRow
          key={booking.id}
          request={{
            id: booking.id,
            customerName: booking.customer.name,
            line: `${formatDayShort(booking.starts_at, locale)} · ${formatTime(booking.starts_at, locale)} · ${booking.service_name} · ${booking.location_kind === "to_agree" ? t.pro.session.toAgree : t.common.locations[booking.location_kind]}`,
            price: formatPrice(booking.price_cents, locale),
            message: booking.message,
          }}
        />
      ))}
    </div>
  );
  const lines = (group: ReturnType<typeof groupOf>) => items.filter((item) => groupOf(item.kind) === group);
  const lineList = (group: ReturnType<typeof groupOf>) =>
    lines(group).map((item) => (
      <li key={item.id}>
        <Link href={safeNext(item.link) ?? "/pro"} className="press flex min-h-[64px] items-center gap-3.5 py-3.5 hover:bg-paper" data-testid="notification" data-unread={item.read_at ? "false" : "true"}>
          <span className={clsx("h-2 w-2 shrink-0 rounded-full", item.read_at ? "bg-transparent" : "bg-volt")} role={item.read_at ? undefined : "img"} aria-label={item.read_at ? undefined : n.unread} />
          <span className="min-w-0 flex-1">
            <span className={clsx("block text-[14.5px] leading-snug", item.read_at ? "text-ink2" : "font-semibold text-ink")}>{notificationText(item, t, documentName)}</span>
            <span className="mt-0.5 block text-[12.5px] tabular text-muted">{when(item.created_at)}</span>
          </span>
          <ChevronRight size={17} aria-hidden className="shrink-0 text-faint" />
        </Link>
      </li>
    ));
  const all = (
    <Link href="/pro/demandes" className="inline-flex min-h-8 shrink-0 items-center gap-0.5 text-[13.5px] font-semibold text-ink2 underline-offset-4 hover:text-ink hover:underline">
      {n.allRequests}
      <ChevronRight size={15} aria-hidden />
    </Link>
  );
  const empty = pending.length === 0 && items.length === 0 && reminders.length === 0;

  return (
    <div className="mx-auto max-w-[720px]">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <h1 className="display text-[36px] text-ink md:text-[54px]">{n.title}</h1>
        {unread ? (
          <form action={markProNotificationsReadAction}>
            <Button type="submit" variant="secondary" size="sm" data-testid="notifications-read-all">
              {t.common.actions.markAllRead}
            </Button>
          </form>
        ) : null}
      </div>

      {empty ? (
        <div className="flex flex-col items-center py-24 text-center">
          <Bell size={44} strokeWidth={1.4} aria-hidden className="text-faint" />
          <p className="mt-6 text-[18px] font-semibold text-ink">{n.empty}</p>
          <p className="mt-1.5 max-w-sm text-[14px] leading-relaxed text-muted">{n.emptyText}</p>
        </div>
      ) : null}

      {fresh.length ? (
        <Group title={n.groups.requests} action={all} testId="group-requests">
          {requestList(fresh)}
        </Group>
      ) : null}
      {waiting.length ? (
        <Group title={n.groups.toConfirm} action={fresh.length ? undefined : all} testId="group-to-confirm">
          {requestList(waiting)}
        </Group>
      ) : null}
      {(["cancelled", "moved"] as const).map((group) =>
        lines(group).length ? (
          <Group key={group} title={n.groups[group]} testId={`group-${group}`}>
            <ul className="divide-y divide-line">{lineList(group)}</ul>
          </Group>
        ) : null,
      )}
      {reminders.length || lines("reminders").length ? (
        <Group title={n.groups.reminders} testId="group-reminders">
          <ul className="divide-y divide-line">
            {lineList("reminders")}
            {reminders.map((row) => {
              const booking = bookings.find((item) => item.id === row.booking_id);
              return (
                <li key={row.id}>
                  <Link href={`/pro/agenda?cal=jour&date=${parisDateKey(row.session_at)}`} className="press flex min-h-[64px] items-center gap-3.5 py-3.5 hover:bg-paper" data-testid="reminder-line" data-status={row.status}>
                    <span aria-hidden className="h-2 w-2 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] leading-snug text-ink2">{n.reminderLine(booking?.customer.name ?? "", `${formatDayShort(row.session_at, locale)} ${formatTime(row.session_at, locale)}`)}</span>
                      <span className="mt-0.5 block text-[12.5px] tabular text-muted">
                        {row.kind === "manual" ? t.pro.reminders.kinds.manual : t.pro.reminders.kinds.auto} · {when(row.sent_at ?? row.created_at)}
                      </span>
                    </span>
                    <span className={clsx("shrink-0 text-[13px] font-semibold", row.status === "sent" ? "text-volt" : "text-danger")}>{row.status === "sent" ? t.pro.reminders.statuses.sent : t.pro.reminders.statuses.failed}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Group>
      ) : null}
      {lines("admin").length ? (
        <Group title={n.groups.admin} testId="group-admin">
          <ul className="divide-y divide-line">{lineList("admin")}</ul>
        </Group>
      ) : null}
    </div>
  );
}
