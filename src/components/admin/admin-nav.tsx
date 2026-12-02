"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { Building2, CalendarDays, LayoutDashboard, MessageSquareText, Settings, UserCheck, Users, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useI18n } from "@/lib/i18n/client";

/**
 * Back-office navigation: a sidebar on desktop, a scrollable row of pills on phones.
 * The current section is white with a volt mark; the count of files waiting is the one volt badge.
 */
export function AdminNav({ pending, reported, orientation }: { pending: number; reported: number; orientation: "vertical" | "horizontal" }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const nav = t.admin.nav;
  const navRef = useRef<HTMLElement>(null);
  // phones: the row of pills scrolls to the current section
  useEffect(() => {
    const row = navRef.current;
    const current = row?.querySelector<HTMLElement>("[aria-current=page]");
    if (row && current) row.scrollTo({ left: current.offsetLeft - 16 });
  }, [pathname]);
  const vertical = orientation === "vertical";
  const items: { href: string; label: string; icon: LucideIcon; badge?: number; exact?: boolean }[] = [
    { href: "/admin", label: nav.dashboard, icon: LayoutDashboard, exact: true },
    { href: "/admin/coachs", label: nav.coaches, icon: UserCheck, badge: pending },
    { href: "/admin/salles", label: nav.venues, icon: Building2 },
    { href: "/admin/evenements", label: t.events.admin.nav, icon: CalendarDays },
    { href: "/admin/avis", label: t.reviews.admin.nav, icon: MessageSquareText, badge: reported },
    { href: "/admin/utilisateurs", label: nav.users, icon: Users },
    { href: "/admin/reglages", label: nav.settings, icon: Settings },
  ];
  return (
    <nav ref={navRef} aria-label={t.common.nav.admin} className={vertical ? "space-y-1" : "no-scrollbar relative flex gap-2 overflow-x-auto px-4 pb-3 pt-0.5"}>
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "press relative flex shrink-0 items-center gap-3 font-medium transition-colors",
              vertical ? "h-11 rounded-2xl px-3.5 text-[14.5px] focus-visible:!rounded-2xl" : "h-9 rounded-full border px-3.5 text-[13px] focus-visible:!rounded-full",
              vertical
                ? active
                  ? "bg-sand font-semibold text-ink"
                  : "text-muted hover:bg-paper hover:text-ink"
                : active
                  ? "border-ink3 bg-ink font-semibold text-paper"
                  : "border-line2 text-ink2",
            )}
          >
            {vertical && active ? <span aria-hidden className="absolute -left-4 bottom-2.5 top-2.5 w-[3px] rounded-r-full bg-volt" /> : null}
            <item.icon size={vertical ? 18 : 15} strokeWidth={active ? 2.2 : 1.9} aria-hidden className={vertical && active ? "text-volt" : undefined} />
            <span className="flex-1">{item.label}</span>
            {item.badge ? <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-volt px-1.5 text-[11px] font-bold text-black">{item.badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
