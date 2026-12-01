import type { Metadata } from "next";
import Link from "next/link";
import { clsx } from "clsx";
import { Bell, Building2, CalendarCheck, CalendarX2, ChevronRight, FileCheck2, FileWarning, MessageCircle, ShieldAlert, ShieldCheck, UserRoundPlus, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { markNotificationsReadAction } from "@/lib/actions/messages";
import { requireUser, safeNext } from "@/lib/auth/session";
import { listDocumentTypes } from "@/lib/data/pro";
import { formatDayShort, formatTime, parisDateKey } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { notificationText } from "@/lib/notifications";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.common.notifications.title, robots: { index: false } };
}

/** What a notification is about, as an icon. Unknown kinds get the bell. */
const ICONS: Record<string, LucideIcon> = {
  booking_requested: CalendarCheck,
  booking_accepted: CalendarCheck,
  booking_declined: CalendarX2,
  booking_cancelled: CalendarX2,
  message_received: MessageCircle,
  document_approved: FileCheck2,
  document_rejected: FileWarning,
  document_info_requested: FileWarning,
  document_expired: FileWarning,
  document_to_review: FileCheck2,
  profile_approved: ShieldCheck,
  profile_rejected: ShieldAlert,
  profile_changes_requested: ShieldAlert,
  profile_suspended: ShieldAlert,
  coach_submitted: UserRoundPlus,
  qualification_changed: ShieldAlert,
  deletion_requested: ShieldAlert,
  venue_inquiry: Building2,
};

export default async function NotificationsPage() {
  const user = await requireUser("/notifications");
  const [{ t, locale }, supabase, types] = await Promise.all([getI18n(), createClient(), listDocumentTypes()]);
  const { data: rows } = await supabase
    .from("notifications")
    .select("id, kind, data, link, read_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(60);
  const notifications = rows ?? [];
  const n = t.common.notifications;
  const unread = notifications.filter((item) => !item.read_at).length;
  const documentName = (code: string) => {
    const type = types.find((item) => item.code === code);
    return type ? localizedName(type, locale) : code;
  };
  const today = parisDateKey(new Date());
  const groups = [
    { key: "today", label: n.today, items: notifications.filter((item) => parisDateKey(item.created_at) === today) },
    { key: "earlier", label: n.earlier, items: notifications.filter((item) => parisDateKey(item.created_at) !== today) },
  ].filter((group) => group.items.length > 0);

  return (
    <div className="mx-auto max-w-[760px] px-6 py-9 md:px-8 md:py-14">
      <PageHeader
        eyebrow={notifications.length ? n.unreadCount(unread) : undefined}
        title={n.title}
        right={
          unread > 0 ? (
            <form action={markNotificationsReadAction}>
              <Button type="submit" variant="secondary" size="sm" data-testid="notifications-read-all">
                {t.common.actions.markAllRead}
              </Button>
            </form>
          ) : undefined
        }
      />
      {notifications.length === 0 ? (
        <EmptyState className="mt-8" icon={Bell} title={n.empty} text={n.emptyText} />
      ) : (
        <div className="mt-8 space-y-9">
          {groups.map((group) => (
            <section key={group.key} aria-label={group.label}>
              <h2 className="eyebrow text-faint">{group.label}</h2>
              <ul className="stagger mt-3 divide-y divide-line border-y border-line">
                {group.items.map((item) => {
                  const href = safeNext(item.link) ?? "#";
                  const Icon = ICONS[item.kind] ?? Bell;
                  const fresh = !item.read_at;
                  return (
                    <li key={item.id}>
                      <Link href={href} className="press group flex items-center gap-4 py-4 focus-visible:!rounded-2xl" data-testid="notification" data-unread={fresh ? "true" : undefined}>
                        <span className={clsx("relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border", fresh ? "border-volt-line bg-volt-soft text-volt" : "border-line bg-sand text-muted")}>
                          <Icon size={19} strokeWidth={1.9} aria-hidden />
                          {fresh ? <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-volt ring-[3px] ring-black" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={clsx("block text-[14.5px] leading-snug", fresh ? "font-semibold text-ink" : "text-ink2")}>{notificationText(item, t, documentName)}</span>
                          <span className="tabular mt-1 block text-[12.5px] text-faint">
                            {group.key === "today" ? formatTime(item.created_at, locale) : `${formatDayShort(item.created_at, locale)} · ${formatTime(item.created_at, locale)}`}
                          </span>
                        </span>
                        <ChevronRight size={18} aria-hidden className="shrink-0 text-faint transition-[color,translate] duration-200 group-hover:translate-x-0.5 group-hover:text-ink" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
