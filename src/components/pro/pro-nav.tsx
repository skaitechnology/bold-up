"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { Bell, CalendarDays, CircleHelp, CreditCard, FileCheck2, LayoutGrid, MessageCircle, TrendingUp, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { toast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/client";

export type ProCounts = { messages: number; documents: number; notifications: number };

const under = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/** Which phone tab a screen belongs to: what is not today nor the agenda opens from « Profil ». */
function tabOf(pathname: string): "today" | "agenda" | "profile" | null {
  if (pathname === "/pro") return "today";
  if (under(pathname, "/pro/agenda")) return "agenda";
  if (["/pro/profil", "/pro/documents", "/pro/abonnement", "/pro/messages", "/pro/clients", "/pro/revenus"].some((base) => under(pathname, base))) return "profile";
  return null;
}

/** Volt pill with a count. The key replays the small pop when the number changes. */
export function CountPill({ value, className }: { value: number; className?: string }) {
  if (value <= 0) return null;
  return (
    <span key={value} className={clsx("animate-pop inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-volt px-1.5 text-[11px] font-bold tabular text-black", className)}>
      {value > 99 ? "99+" : value}
    </span>
  );
}

/** Desktop side navigation of BoldUP Pro. */
export function ProSidebarNav({ counts }: { counts: ProCounts }) {
  const { t } = useI18n();
  const s = t.pro.shell;
  const pathname = usePathname();
  const items: { href: string; label: string; icon: LucideIcon; exact?: boolean; badge?: number; title?: string; testId?: string }[] = [
    { href: "/pro", label: s.today, icon: LayoutGrid, exact: true },
    { href: "/pro/agenda", label: s.agenda, icon: CalendarDays },
    { href: "/pro/clients", label: s.clients, icon: UsersRound },
    { href: "/pro/messages", label: s.messages, icon: MessageCircle, badge: counts.messages, title: s.messagesCount(counts.messages) },
    { href: "/pro/notifications", label: s.notifications, icon: Bell, badge: counts.notifications, title: s.notificationsCount(counts.notifications), testId: "sidebar-notifications" },
    { href: "/pro/profil", label: s.profileLong, icon: UserRound },
    { href: "/pro/documents", label: s.documents, icon: FileCheck2, badge: counts.documents },
    { href: "/pro/revenus", label: s.revenue, icon: TrendingUp },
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
            title={item.title}
            aria-current={active ? "page" : undefined}
            data-testid={item.testId}
            className={clsx(
              "press group relative flex h-11 items-center gap-3 rounded-full pl-4 pr-3 text-[14.5px] font-medium transition-colors",
              active ? "bg-sand2 text-ink" : "text-muted hover:bg-sand hover:text-ink",
            )}
          >
            <span aria-hidden className={clsx("absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-volt transition-opacity duration-200", active ? "opacity-100" : "opacity-0")} />
            <item.icon size={18} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            <CountPill value={item.badge ?? 0} />
          </Link>
        );
      })}
      <button
        type="button"
        aria-disabled
        aria-label={s.soonLabel}
        onClick={() => toast.info(s.soonToast)}
        className="press flex h-11 w-full items-center gap-3 rounded-full pl-4 pr-3 text-left text-[14.5px] font-medium text-faint"
        data-testid="pro-soon"
      >
        <CircleHelp size={18} strokeWidth={1.8} aria-hidden />
        <span className="min-w-0 flex-1 truncate">{s.soon}</span>
      </button>
    </nav>
  );
}

/** Phone navigation: Aujourd'hui · Profil · Agenda, then the locked « ? — Bientôt », last and next to the agenda. */
export function ProTabBar({ counts }: { counts: ProCounts }) {
  const { t } = useI18n();
  const s = t.pro.shell;
  const current = tabOf(usePathname());
  const tabs = [
    { key: "today", href: "/pro", label: s.today, icon: LayoutGrid, dot: false },
    { key: "profile", href: "/pro/profil", label: s.profile, icon: UserRound, dot: counts.messages > 0 || counts.documents > 0 },
    { key: "agenda", href: "/pro/agenda", label: s.agenda, icon: CalendarDays, dot: false },
  ] as const;
  const cell = "press relative flex h-[62px] w-full flex-col items-center justify-center gap-[5px] text-[10.5px] font-semibold tracking-[0.01em] transition-colors duration-200";
  return (
    <nav aria-label={s.menu} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-base/85 pb-safe backdrop-blur-xl lg:hidden" data-testid="pro-tab-bar">
      <ul className="mx-auto flex max-w-md items-stretch justify-around px-2">
        {tabs.map((tab) => {
          const active = tab.key === current;
          return (
            <li key={tab.key} className="min-w-0 flex-1">
              <Link href={tab.href} aria-current={active ? "page" : undefined} className={clsx(cell, active ? "text-ink" : "text-muted")} data-testid={`pro-tab-${tab.key}`}>
                <span
                  aria-hidden
                  className={clsx(
                    "absolute left-1/2 top-[-1px] h-[2px] w-8 -translate-x-1/2 rounded-full bg-volt transition-[scale,opacity] duration-300 ease-out-soft",
                    active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
                  )}
                />
                <span className="relative">
                  <tab.icon size={22} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                  {tab.dot ? <span aria-hidden className="animate-pop absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full bg-volt ring-2 ring-base" /> : null}
                </span>
                <span className="max-w-full truncate px-1">{tab.label}</span>
              </Link>
            </li>
          );
        })}
        <li className="min-w-0 flex-1">
          <button type="button" aria-disabled aria-label={s.soonLabel} onClick={() => toast.info(s.soonToast)} className={clsx(cell, "text-faint")} data-testid="pro-soon">
            <CircleHelp size={22} strokeWidth={1.8} aria-hidden />
            <span className="max-w-full truncate px-1">{s.soon}</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}

/** Phone header: the theme, and one bell with what is waiting. */
export function ProHeaderLinks({ counts }: { counts: ProCounts }) {
  const { t } = useI18n();
  const s = t.pro.shell;
  const active = under(usePathname(), "/pro/notifications");
  return (
    <div className="flex items-center gap-1">
      <ThemeToggle className="!h-11 !w-11" />
      <Link
        href="/pro/notifications"
        aria-label={s.notificationsCount(counts.notifications)}
        title={s.notificationsCount(counts.notifications)}
        aria-current={active ? "page" : undefined}
        className={clsx("press relative inline-flex h-11 w-11 items-center justify-center rounded-full", active ? "bg-sand2 text-ink" : "text-ink2 hover:bg-sand")}
        data-testid="header-notifications"
      >
        <Bell size={20} strokeWidth={1.9} aria-hidden />
        {counts.notifications > 0 ? (
          <span key={counts.notifications} className="animate-pop absolute right-1 top-1 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-volt px-1 text-[10px] font-bold tabular text-black ring-2 ring-base">
            {counts.notifications > 9 ? "9+" : counts.notifications}
          </span>
        ) : null}
      </Link>
    </div>
  );
}
