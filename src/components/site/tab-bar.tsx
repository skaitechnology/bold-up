"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

export type TabItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  match?: string[];
  badge?: number;
  exact?: boolean;
  /** The magnifier: a raised volt button in the middle of the bar. */
  featured?: boolean;
};

/**
 * Bottom navigation on phones. Hidden from tablet width up, where the header takes over.
 * White marks where one is, a short volt line sits above the current tab, and the one
 * volt surface of the bar is the magnifier.
 */
export function TabBar({ items, label, soon }: { items: (TabItem | "soon")[]; label: string; /** What stands for a "soon" entry. */ soon?: ReactNode }) {
  const pathname = usePathname();
  const [taps, setTaps] = useState(0);
  return (
    <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-base/85 pb-safe backdrop-blur-xl md:hidden">
      <ul className="mx-auto flex max-w-lg items-stretch justify-around px-1.5">
        {items.map((item) => {
          if (item === "soon") {
            return (
              <li key="soon" className="min-w-0 flex-1">
                {soon}
              </li>
            );
          }
          const bases = item.match ?? [item.href];
          const active = item.exact ? pathname === item.href : bases.some((base) => pathname === base || pathname.startsWith(`${base}/`));
          return (
            <li key={item.href} className="min-w-0 flex-1">
              <Link
                href={item.href}
                onClick={item.featured ? () => setTaps((n) => n + 1) : undefined}
                aria-label={item.featured ? item.label : undefined}
                aria-current={active ? "page" : undefined}
                data-featured={item.featured ? "true" : undefined}
                className={clsx(
                  "press relative flex h-[62px] flex-col items-center justify-center gap-[5px] text-[10.5px] font-semibold tracking-[0.01em] transition-colors duration-200",
                  active || item.featured ? "text-ink" : "text-faint",
                )}
              >
                {item.featured ? (
                  <span
                    key={taps}
                    className={clsx(
                      taps > 0 && "search-tap",
                      "-mt-9 flex h-[66px] w-[66px] items-center justify-center rounded-full bg-volt text-black ring-[5px] ring-base transition-transform duration-300 ease-spring",
                      active && "scale-[1.08]",
                    )}
                  >
                    <item.icon size={29} strokeWidth={2.4} aria-hidden />
                  </span>
                ) : (
                  <>
                    <span
                      aria-hidden
                      className={clsx(
                        "absolute left-1/2 top-[-1px] h-[2px] w-7 -translate-x-1/2 rounded-full bg-volt transition-[scale,opacity] duration-300 ease-out-soft",
                        active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0",
                      )}
                    />
                    <span className="relative">
                      <item.icon size={22} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                      {item.badge ? (
                        <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-volt px-1 text-[9.5px] font-bold text-black ring-2 ring-base">
                          {item.badge > 9 ? "9+" : item.badge}
                        </span>
                      ) : null}
                    </span>
                  </>
                )}
                <span className={clsx("max-w-full truncate px-1", item.featured && active && "text-volt")}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
