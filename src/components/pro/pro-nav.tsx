"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { Activity, Bell, CalendarDays, CreditCard, FileCheck2, Inbox, LayoutGrid, MessageCircle, UserRound, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useI18n } from "@/lib/i18n/client";

export type ProCounts = { requests: number; messages: number; documents: number; notifications: number };

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/** Which of the three phone tabs a screen belongs to. Requests, messages and tracking open from « Aujourd'hui ». */
function tabOf(pathname: string): "today" | "agenda" | "profile" {
  if (under(pathname, "/pro/agenda")) return "agenda";
  if (["/pro/profil", "/pro/documents", "/pro/abonnement"].some((base) => under(pathname, base))) return "profile";
  return "today";
}

/** Desktop side navigation of BoldUP Pro: every screen, one click away. */
export function ProSidebarNav({ counts }: { counts: ProCounts }) {
  const { t } = useI18n();
  const s = t.pro.shell;
  const pathname = usePathname();
  const items: { href: string; label: string; icon: LucideIcon; exact?: boolean; badge?: number; soon?: boolean }[] = [
    { href: "/pro", label: s.today, icon: LayoutGrid, exact: true },
    { href: "/pro/agenda", label: s.agenda, icon: CalendarDays },
    { href: "/pro/demandes", label: s.requests, icon: Inbox, badge: counts.requests },
    { href: "/pro/messages", label: s.messages, icon: MessageCircle, badge: counts.messages },
    { href: "/pro/suivi", label: s.tracking, icon: Activity, soon: true },
    { href: "/pro/profil", label: s.profileLong, icon: UserRound },
    { href: "/pro/documents", label: s.documents, icon: FileCheck2, badge: counts.documents },
    { href: "/pro/abonnement", label: s.subscription, icon: CreditCard },
  ];
  return (
    <nav aria-label={s.menu} className="space-y-0.5">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : under(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "press group relative flex h-11 items-center gap-3 rounded-full pl-4 pr-3 text-[14.5px] font-medium transition-colors",
              active ? "bg-sand2 text-ink" : "text-muted hover:bg-sand hover:text-ink",
            )}
          >
            <span aria-hidden className={clsx("absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-volt transition-opacity duration-200", active ? "opacity-100" : "opacity-0")} />
            <item.icon size={18} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.soon ? <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">{s.soon}</span> : null}
            {item.badge ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-volt px-1.5 text-[11px] font-bold tabular text-black">{item.badge > 99 ? "99+" : item.badge}</span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phone navigation, as in the coach prototype: Aujourd'hui · Agenda · Profil. */
export function ProTabBar() {
  const { t } = useI18n();
  const s = t.pro.shell;
  const current = tabOf(usePathname());
  const tabs = [
    { key: "today", href: "/pro", label: s.today, icon: LayoutGrid },
    { key: "agenda", href: "/pro/agenda", label: s.agenda, icon: CalendarDays },
    { key: "profile", href: "/pro/profil", label: s.profile, icon: UserRound },
  ] as const;
  return (
    <nav aria-label={s.menu} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-black/85 pb-safe backdrop-blur-xl lg:hidden" data-testid="pro-tab-bar">
      <ul className="mx-auto flex max-w-md items-stretch justify-around px-2">
        {tabs.map((tab) => {
          const active = tab.key === current;
          return (
            <li key={tab.key} className="min-w-0 flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "press relative flex h-[62px] flex-col items-center justify-center gap-[5px] text-[10.5px] font-semibold tracking-[0.01em] transition-colors duration-200",
                  active ? "text-ink" : "text-faint",
                )}
                data-testid={`pro-tab-${tab.key}`}
              >
                <span
                  aria-hidden
                  className={clsx(
                    "absolute left-1/2 top-[-1px] h-[2px] w-8 -translate-x-1/2 rounded-full bg-volt transition-[scale,opacity] duration-300 ease-out-soft",
                    active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
                  )}
                />
                <tab.icon size={22} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                <span className="max-w-full truncate px-1">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Header shortcuts on phones: requests, messages and notifications, each with its count. */
export function ProHeaderLinks({ counts }: { counts: ProCounts }) {
  const { t } = useI18n();
  const s = t.pro.shell;
  const pathname = usePathname();
  const links = [
    { href: "/pro/demandes", label: s.requestsCount(counts.requests), icon: Inbox, count: counts.requests, testId: "header-requests" },
    { href: "/pro/messages", label: s.messagesCount(counts.messages), icon: MessageCircle, count: counts.messages, testId: "header-messages" },
    { href: "/pro/notifications", label: s.notificationsCount(counts.notifications), icon: Bell, count: counts.notifications, testId: "header-notifications" },
  ];
  return (
    <div className="flex items-center gap-1">
      {links.map((link) => {
        const active = under(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-label={link.label}
            title={link.label}
            aria-current={active ? "page" : undefined}
            className={clsx("press relative inline-flex h-11 w-11 items-center justify-center rounded-full", active ? "bg-sand2 text-ink" : "text-ink2 hover:bg-sand")}
            data-testid={link.testId}
          >
            <link.icon size={20} strokeWidth={1.9} aria-hidden />
            {link.count > 0 ? (
              <span className="absolute right-1 top-1 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-volt px-1 text-[10px] font-bold tabular text-black ring-2 ring-black">
                {link.count > 9 ? "9+" : link.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}
