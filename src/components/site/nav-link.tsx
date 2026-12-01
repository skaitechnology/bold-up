"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const isCurrent = (pathname: string, bases: string[]) => bases.some((base) => pathname === base || pathname.startsWith(`${base}/`));

const linkClass = (lit: boolean, className?: string) =>
  clsx(
    "group/nav relative h-[72px] items-center gap-2 whitespace-nowrap px-3.5 text-[14px] font-semibold tracking-[-0.005em] transition-colors duration-200 focus-visible:!rounded-xl",
    lit ? "text-ink" : "text-muted hover:text-ink",
    // a caller may decide from which width the link shows ("hidden lg:inline-flex"); otherwise it always does
    className ?? "inline-flex",
  );

/** The volt line that sits on the header's hairline under the current section. */
function Underline({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden
      className={clsx(
        "absolute inset-x-3.5 bottom-[-1px] h-[2px] origin-left rounded-full bg-volt transition-[scale,opacity] duration-300 ease-out-soft",
        active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0 group-hover/nav:scale-x-100 group-hover/nav:bg-line2 group-hover/nav:opacity-100",
      )}
    />
  );
}

/**
 * Top navigation link that knows when it is the current section: white when current, with
 * a volt line that sits on the header's hairline; grey otherwise.
 */
export function NavLink({
  href,
  match,
  featured,
  className,
  children,
}: {
  href: string;
  /** Path prefixes that count as "this section" (defaults to the link's own path). */
  match?: string | string[];
  /** The map: always white, so it stands first even when another section is open. */
  featured?: boolean;
  /** Display classes, to show the link from a given width only (e.g. "hidden lg:inline-flex"). */
  className?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const bases = match ? (Array.isArray(match) ? match : [match]) : [href.split("?")[0] ?? href];
  const active = isCurrent(pathname, bases);
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={linkClass(active || Boolean(featured), className)}>
      {children}
      <Underline active={active} />
    </Link>
  );
}

export type NavGroupItem = { href: string; label: string; text?: string; icon?: ReactNode; match?: string[] };

/**
 * Several sections under one word of the navigation (« Lieux »: clubs, street workout,
 * gyms, shops). The panel opens on hover and on keyboard focus, with no script, and each
 * line says what it leads to.
 */
export function NavGroup({ label, items, className }: { label: string; items: NavGroupItem[]; className?: string }) {
  const pathname = usePathname();
  const active = items.some((item) => isCurrent(pathname, item.match ?? [item.href.split("?")[0] ?? item.href]));
  return (
    <div className={clsx("group/menu relative", className ?? "block")}>
      <button type="button" aria-haspopup="true" className={linkClass(active, "inline-flex")}>
        {label}
        <ChevronDown size={14} aria-hidden className="text-faint transition-transform duration-200 group-focus-within/menu:rotate-180 group-hover/menu:rotate-180" />
        <Underline active={active} />
      </button>
      <div className="invisible absolute left-0 top-full z-50 w-[300px] -translate-y-1 pt-2 opacity-0 transition-[opacity,translate,visibility] duration-200 ease-out-soft group-focus-within/menu:visible group-focus-within/menu:translate-y-0 group-focus-within/menu:opacity-100 group-hover/menu:visible group-hover/menu:translate-y-0 group-hover/menu:opacity-100">
        <ul className="rounded-[24px] border border-line2 bg-sand p-2 shadow-pop">
          {items.map((item) => {
            const current = isCurrent(pathname, item.match ?? []);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={current ? "page" : undefined}
                  className="press flex items-center gap-3.5 rounded-2xl px-3 py-2.5 transition-colors hover:bg-sand2 focus-visible:!rounded-2xl"
                >
                  {item.icon ? <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full border", current ? "border-volt-line text-volt" : "border-line2 text-ink2")}>{item.icon}</span> : null}
                  <span className="min-w-0">
                    <span className="block text-[14.5px] font-semibold text-ink">{item.label}</span>
                    {item.text ? <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{item.text}</span> : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
