"use client";

import Link from "next/link";
import { clsx } from "clsx";
import type { CSSProperties, ReactNode } from "react";

export type SegmentedOption<T extends string = string> = {
  value: T;
  label: ReactNode;
  /** When set, the segment is a link (state kept in the URL) instead of a button. */
  href?: string;
  /** Accessible name, when `label` is an icon. */
  ariaLabel?: string;
  testId?: string;
  disabled?: boolean;
};

/**
 * A row of two to five exclusive choices with a thumb that slides to the selected one
 * (Jour / Semaine / Mois, Liste / Carte…). Segments share the width equally.
 *
 *   <SegmentedControl label="Vue" value={view} onChange={setView}
 *     options={[{ value: "day", label: "Jour" }, { value: "week", label: "Semaine" }]} />
 *
 * Give an option an `href` to keep the choice in the URL: the control then needs no `onChange`.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
  tone = "volt",
  block,
  className,
}: {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange?: (value: T) => void;
  /** Accessible name of the group. */
  label: string;
  size?: "sm" | "md";
  /** Colour of the thumb: volt (the active state) or white (when volt is already taken on the screen). */
  tone?: "volt" | "white";
  /** Take the full width of the container. */
  block?: boolean;
  className?: string;
}) {
  const count = Math.max(1, options.length);
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const thumb: CSSProperties = { width: `calc((100% - 8px) / ${count})`, transform: `translateX(${index * 100}%)` };
  const segment = (selected: boolean, disabled?: boolean) =>
    clsx(
      "relative z-10 inline-flex min-w-0 items-center justify-center gap-1.5 rounded-full px-3 font-semibold transition-colors duration-200",
      size === "sm" ? "h-8 text-[12.5px]" : "h-10 text-[13.5px]",
      selected ? (tone === "volt" ? "text-black" : "text-paper") : "text-muted hover:text-ink",
      disabled && "pointer-events-none opacity-40",
    );

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={clsx("relative grid rounded-full border border-line bg-sand p-1", block ? "w-full" : "inline-grid", className)}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden
        className={clsx("absolute bottom-1 left-1 top-1 rounded-full transition-transform duration-300 ease-spring", tone === "volt" ? "bg-volt" : "bg-ink")}
        style={thumb}
      />
      {options.map((option) => {
        const selected = option.value === value;
        const content = <span className="truncate">{option.label}</span>;
        if (option.href) {
          return (
            <Link
              key={option.value}
              href={option.href}
              scroll={false}
              role="radio"
              aria-checked={selected}
              aria-label={option.ariaLabel}
              data-testid={option.testId}
              className={segment(selected, option.disabled)}
            >
              {content}
            </Link>
          );
        }
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.ariaLabel}
            disabled={option.disabled}
            data-testid={option.testId}
            onClick={() => onChange?.(option.value)}
            className={segment(selected, option.disabled)}
          >
            {content}
          </button>
        );
      })}
    </div>
  );
}
