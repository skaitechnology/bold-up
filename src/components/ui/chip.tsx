import Link from "next/link";
import { clsx } from "clsx";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Filter chip: a hairline pill, volt when selected. `tone` (a sport slug, a place category,
 * an event kind, "partner" or "listed") is passed down as `data-tone` so that an icon inside
 * can use the tone utilities; the selected state itself is always volt.
 *
 * `quiet` is for the choice that is selected by default (« Tous », « Partout », « Toutes les
 * dates »): it is shown as current with a white hairline, so that volt only appears once a
 * person has actually narrowed something down. A row of filters at rest is not green.
 */
export function chipClass({ active, quiet, size = "md", className }: { active?: boolean; quiet?: boolean; size?: "sm" | "md"; className?: string } = {}) {
  return clsx(
    "press inline-flex shrink-0 select-none items-center gap-2 whitespace-nowrap rounded-full border font-medium focus-visible:!rounded-full",
    size === "sm" ? "h-9 px-3.5 text-[13px]" : "h-10 px-4 text-[13.5px]",
    // opaque on purpose: chips also float over the map and over photos
    active
      ? quiet
        ? "border-ink3 bg-sand font-semibold text-ink"
        : "border-volt bg-volt font-semibold text-black"
      : "border-line2 bg-paper text-ink2 hover:border-faint hover:bg-sand hover:text-ink",
    className,
  );
}

type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
  active?: boolean;
  /** Selected by default: shown as current without volt (see `chipClass`). */
  quiet?: boolean;
  tone?: string;
  size?: "sm" | "md";
  className?: string;
  children: ReactNode;
};

export function Chip({ active, quiet, tone, size, className, children, type = "button", ...rest }: ChipProps) {
  return (
    <button {...rest} type={type} aria-pressed={active} data-tone={tone} className={chipClass({ active, quiet, size, className })}>
      {children}
    </button>
  );
}

/** Same look, as a link (for filters that live in the URL and are rendered on the server). */
export function ChipLink({
  href,
  active,
  quiet,
  tone,
  size,
  className,
  children,
  ...rest
}: {
  href: string;
  active?: boolean;
  /** Selected by default: shown as current without volt (see `chipClass`). */
  quiet?: boolean;
  tone?: string;
  size?: "sm" | "md";
  className?: string;
  children: ReactNode;
  "data-testid"?: string;
}) {
  return (
    <Link {...rest} href={href} scroll={false} aria-current={active ? "true" : undefined} data-tone={tone} className={chipClass({ active, quiet, size, className })}>
      {children}
    </Link>
  );
}
