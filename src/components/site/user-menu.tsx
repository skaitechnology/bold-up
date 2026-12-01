"use client";

import Link from "next/link";
import { ArrowUpRight, CalendarDays, Heart, LayoutDashboard, LogOut, MessageCircle, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { signOutAction } from "@/lib/actions/auth";
import type { UserRole } from "@/lib/auth/session";
import { initials } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { LanguageSwitch } from "./language-switch";
import { ProMark } from "./site-pro-mark";

type Item = { href: string; label: string; icon: LucideIcon; badge?: number };

/** The signed-in person's menu: their pages, the way to BoldUP Pro, the language on phones, and signing out. */
export function UserMenu({ name, email, role, unreadMessages }: { name: string; email: string; role: UserRole; unreadMessages: number }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const nav = t.common.nav;
  const items: Item[] =
    role === "coach"
      ? [
          { href: "/pro", label: nav.coachSpace, icon: LayoutDashboard },
          { href: "/pro/messages", label: nav.messages, icon: MessageCircle, badge: unreadMessages },
          { href: "/compte", label: nav.account, icon: UserRound },
        ]
      : role === "admin"
        ? [
            { href: "/admin", label: nav.admin, icon: ShieldCheck },
            { href: "/compte", label: nav.account, icon: UserRound },
          ]
        : [
            { href: "/reservations", label: nav.bookings, icon: CalendarDays },
            { href: "/messages", label: nav.messages, icon: MessageCircle, badge: unreadMessages },
            { href: "/favoris", label: nav.favorites, icon: Heart },
            { href: "/compte", label: nav.account, icon: UserRound },
          ];
  const row = "press flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-[14.5px] font-medium text-ink2 transition-colors hover:bg-sand2 hover:text-ink focus-visible:!rounded-2xl";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={nav.account}
        onClick={() => setOpen((value) => !value)}
        className="press relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-sand2 font-display text-[13px] font-bold text-ink ring-1 ring-inset ring-line2 transition-colors hover:bg-line focus-visible:!rounded-full aria-expanded:ring-volt"
      >
        {initials(name || email)}
      </button>
      {open ? (
        <div role="menu" className="animate-pop absolute right-0 top-[52px] z-50 w-[272px] origin-top-right overflow-hidden rounded-[24px] border border-line2 bg-sand p-2 shadow-pop">
          <div className="px-3 pb-3 pt-2.5">
            <p className="truncate font-display text-[16px] font-bold text-ink">{name || email}</p>
            <p className="mt-0.5 truncate text-[12.5px] text-muted">{email}</p>
          </div>
          <div className="mx-1 mb-1 h-px bg-line" />
          {items.map((item) => (
            <Link key={item.href} href={item.href} role="menuitem" onClick={() => setOpen(false)} className={row}>
              <item.icon size={17} aria-hidden className="text-muted" />
              <span className="flex-1">{item.label}</span>
              {item.badge ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-volt px-1.5 text-[11px] font-bold text-black">{item.badge > 9 ? "9+" : item.badge}</span>
              ) : null}
            </Link>
          ))}
          {role === "customer" ? (
            <Link href="/devenir-coach" role="menuitem" onClick={() => setOpen(false)} className="press mx-1 my-1.5 flex items-center gap-3 rounded-2xl border border-line2 px-3 py-2.5 transition-colors hover:border-volt-line focus-visible:!rounded-2xl">
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] text-muted">{nav.proQuestion}</span>
                <ProMark className="mt-1 text-[15px]" />
              </span>
              <ArrowUpRight size={16} aria-hidden className="shrink-0 text-volt" />
            </Link>
          ) : null}
          <div className="flex items-center justify-between gap-3 px-3 py-2 md:hidden">
            <span className="text-[13.5px] font-medium text-muted">{nav.language}</span>
            <LanguageSwitch />
          </div>
          <div className="mx-1 my-1 h-px bg-line" />
          <form action={signOutAction}>
            <button type="submit" role="menuitem" className={row}>
              <LogOut size={17} aria-hidden className="text-muted" />
              {nav.logout}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
