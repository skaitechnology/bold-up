import { clsx } from "clsx";
import type { LucideIcon } from "lucide-react";
import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { initials } from "@/lib/format";

/** A hairline surface on black. Use sparingly: a list separated by hairlines often reads better than cards. */
export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={clsx("rounded-[24px] border border-line bg-paper", className)}>
      {children}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  text?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-col items-center rounded-[24px] border border-line bg-paper px-6 py-14 text-center", className)}>
      <span className="animate-scale-in flex h-14 w-14 items-center justify-center rounded-full border border-line2 bg-sand text-ink">
        <Icon size={22} strokeWidth={1.9} aria-hidden />
      </span>
      <h3 className="display mt-5 text-[20px] text-ink">{title}</h3>
      {text ? <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-muted">{text}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function ProgressBar({ value, className, label }: { value: number; className?: string; label?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={clsx("h-1.5 w-full overflow-hidden rounded-full bg-sand2", className)}
    >
      <div className="h-full rounded-full bg-volt transition-[width] duration-700 ease-out-soft" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 92, stroke = 8, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const pct = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-sand2" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - pct / 100)}
          className="stroke-volt transition-[stroke-dashoffset] duration-700 ease-out-soft"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

/** Round portrait, or initials on grey. Photos are shown in black and white, like everywhere else. */
export function Avatar({ src, name, size = 44, className }: { src?: string | null; name: string; size?: number; className?: string }) {
  return (
    <span
      className={clsx("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-sand2 font-display font-bold text-ink2 ring-1 ring-inset ring-white/10", className)}
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36) }}
    >
      {src ? <img src={src} alt="" className="h-full w-full object-cover grayscale" loading="lazy" /> : initials(name)}
    </span>
  );
}

/** The one headline of a screen, with its optional label above, sentence below and actions on the right. */
export function PageHeader({
  eyebrow,
  title,
  text,
  right,
  className,
}: {
  eyebrow?: string;
  title: string;
  text?: ReactNode;
  right?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-col gap-5 md:flex-row md:items-end md:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-3 text-volt">{eyebrow}</p> : null}
        <h1 className="display text-[34px] text-ink md:text-[46px]">{title}</h1>
        {text ? <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">{text}</p> : null}
      </div>
      {right ? <div className="flex shrink-0 flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}

/**
 * An inline message. The text stays white or grey whatever the tone: only the icon, the
 * title and the hairline take the tone, so a long explanation never turns a screen green or red.
 */
export function Notice({
  tone = "neutral",
  icon: Icon,
  title,
  children,
  className,
}: {
  tone?: "neutral" | "gold" | "success" | "warn" | "danger";
  icon?: LucideIcon;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  const volt = tone === "gold" || tone === "success";
  return (
    <div
      className={clsx(
        "flex gap-3 rounded-2xl border px-4 py-3.5 text-[14px] leading-relaxed",
        tone === "neutral" && "border-line bg-paper text-ink2",
        volt && "border-volt-line bg-volt-soft text-ink2",
        tone === "warn" && "border-line2 bg-sand text-ink2",
        tone === "danger" && "border-danger/35 bg-danger-soft text-ink2",
        className,
      )}
    >
      {Icon ? <Icon size={18} className={clsx("mt-0.5 shrink-0", volt ? "text-volt" : tone === "danger" ? "text-danger" : tone === "warn" ? "text-ink" : "text-muted")} aria-hidden /> : null}
      <div className="min-w-0">
        {title ? <p className={clsx("font-semibold", tone === "danger" ? "text-danger" : "text-ink")}>{title}</p> : null}
        {children ? <div className={clsx(title && "mt-0.5")}>{children}</div> : null}
      </div>
    </div>
  );
}

/** A shimmering block shaped like what is loading. Size it with classes: `<Skeleton className="h-10 w-64" />`. */
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden className={clsx("skeleton", className)} style={style} />;
}

const LINE_WIDTHS = ["100%", "92%", "78%", "86%", "64%"];

/** A paragraph that is loading: a few lines of uneven length. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div aria-hidden className={clsx("space-y-2.5", className)}>
      {Array.from({ length: lines }).map((_, index) => (
        <div key={index} className="skeleton h-3.5 !rounded-full" style={{ width: index === lines - 1 && lines > 1 ? "56%" : LINE_WIDTHS[index % LINE_WIDTHS.length] }} />
      ))}
    </div>
  );
}

/** A list whose rows are separated by hairlines: the default way to show several things, instead of a grid of cards. */
export function HairlineList({ className, children, ...rest }: HTMLAttributes<HTMLUListElement>) {
  return (
    <ul {...rest} className={clsx("divide-y divide-line border-y border-line", className)}>
      {children}
    </ul>
  );
}

// The segmented control is a client component (it slides); it is re-exported here so that it
// can be found next to the rest of the kit.
export { SegmentedControl, type SegmentedOption } from "./segmented";
