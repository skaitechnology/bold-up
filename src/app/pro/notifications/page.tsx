import type { Metadata } from "next";
import Link from "next/link";
import { clsx } from "clsx";
import { Bell, CalendarPlus, ChevronRight, FileCheck2, MessageCircle, ShieldCheck, type LucideIcon } from "lucide-react";
import { RequestRow } from "@/components/pro/request-row";
import { Button } from "@/components/ui/button";
import { markProNotificationsReadAction } from "@/lib/actions/pro";
import { requireCoach, safeNext } from "@/lib/auth/session";
import { listBookings } from "@/lib/data/bookings";
import { listDocumentTypes } from "@/lib/data/pro";
import { formatDayShort, formatPrice, formatTime, parisDateKey } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { notificationText } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.notifications.title };
}

const iconOf = (kind: string): LucideIcon =>
  kind.startsWith("booking_") ? CalendarPlus : kind === "message_received" ? MessageCircle : kind.startsWith("document_") ? FileCheck2 : kind.startsWith("profile_") ? ShieldCheck : Bell;

/** Notifications without leaving BoldUP Pro: pending requests can be answered in place. */
export default async function ProNotificationsPage() {
  const user = await requireCoach("/pro/notifications");
  const [{ t, locale }, supabase, types, bookings] = await Promise.all([getI18n(), createClient(), listDocumentTypes(), listBookings("coach", user.id)]);
  const { data: rows } = await supabase.from("notifications").select("id, kind, data, link, read_at, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(60);
  const n = t.pro.notifications;
  const now = new Date();
  const todayKey = parisDateKey(now);
  const pending = bookings.filter((booking) => booking.status === "requested" && new Date(booking.starts_at) > now);
  // a request shown as a card above does not need its own line below
  const items = (rows ?? []).filter((item) => !(item.kind === "booking_requested" && pending.length > 0));
  const unread = (rows ?? []).filter((item) => !item.read_at).length;
  const documentName = (code: string) => {
    const type = types.find((item) => item.code === code);
    return type ? localizedName(type, locale) : code;
  };
  const groups = [
    { key: "today", label: n.today, list: items.filter((item) => parisDateKey(item.created_at) === todayKey) },
    { key: "earlier", label: n.earlier, list: items.filter((item) => parisDateKey(item.created_at) !== todayKey) },
  ].filter((group) => group.list.length > 0);

  return (
    <div className="mx-auto max-w-[720px]">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="display text-[34px] text-ink md:text-[48px]">{n.title}</h1>
          <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-muted">{n.text}</p>
        </div>
      </div>
      {unread > 0 ? (
        <form action={markProNotificationsReadAction} className="mt-5">
          <Button type="submit" variant="secondary" size="sm" data-testid="notifications-read-all">
            {t.common.actions.markAllRead}
          </Button>
        </form>
      ) : null}

      {pending.length > 0 ? (
        <section className="mt-9">
          <h2 className="eyebrow text-muted">{n.requests}</h2>
          <div className="mt-1 divide-y divide-line border-b border-line">
            {pending.map((booking) => (
              <RequestRow
                key={booking.id}
                request={{
                  id: booking.id,
                  customerName: booking.customer.name,
                  line: `${formatDayShort(booking.starts_at, locale)} · ${formatTime(booking.starts_at, locale)} · ${booking.service_name} · ${t.common.locations[booking.location_kind]}`,
                  price: formatPrice(booking.price_cents, locale),
                }}
              />
            ))}
          </div>
        </section>
      ) : null}

      {groups.length === 0 && pending.length === 0 ? (
        <div className="mt-14 flex flex-col items-center text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sand2 text-ink2">
            <Bell size={24} aria-hidden />
          </span>
          <p className="mt-5 text-[18px] font-semibold text-ink">{n.empty}</p>
          <p className="mt-1.5 max-w-sm text-[14px] leading-relaxed text-muted">{n.emptyText}</p>
        </div>
      ) : null}

      {groups.map((group) => (
        <section key={group.key} className="mt-9">
          <h2 className="eyebrow text-muted">{group.label}</h2>
          <ul className="stagger mt-2 divide-y divide-line border-y border-line">
            {group.list.map((item) => {
              const Icon = iconOf(item.kind);
              const href = safeNext(item.link) ?? "/pro";
              return (
                <li key={item.id}>
                  <Link href={href} className="press flex items-center gap-3.5 py-4 hover:bg-paper" data-testid="notification" data-unread={item.read_at ? "false" : "true"}>
                    <span className={clsx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", item.read_at ? "bg-sand text-muted" : "bg-volt-soft text-volt")}>
                      <Icon size={18} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={clsx("block text-[14.5px] leading-snug", item.read_at ? "text-ink2" : "font-semibold text-ink")}>{notificationText(item, t, documentName)}</span>
                      <span className="mt-0.5 block text-[12.5px] tabular text-faint">
                        {parisDateKey(item.created_at) === todayKey ? formatTime(item.created_at, locale) : `${formatDayShort(item.created_at, locale)} · ${formatTime(item.created_at, locale)}`}
                      </span>
                    </span>
                    {item.read_at ? null : <span className="h-2 w-2 shrink-0 rounded-full bg-volt" role="img" aria-label={n.unread} />}
                    <ChevronRight size={17} aria-hidden className="shrink-0 text-faint" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
