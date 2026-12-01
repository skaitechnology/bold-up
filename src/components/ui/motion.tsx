"use client";

import { clsx } from "clsx";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { intlLocale, type Locale } from "@/lib/i18n/config";
import { useMediaQuery } from "@/lib/use-media-query";

/** True once the element has scrolled into view (and stays true). */
function useInView<T extends Element>(margin = "0px 0px -10% 0px") {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || seen) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { rootMargin: margin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [margin, seen]);
  return [ref, seen] as const;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * A number that counts up to its value the first time it is seen.
 * With reduced motion it is simply shown. The final value is always in the markup for
 * screen readers and for anyone who lands before the animation runs.
 */
export function CountUp({
  value,
  locale = "fr",
  decimals = 0,
  duration = 900,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  locale?: Locale;
  decimals?: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const [ref, seen] = useInView<HTMLSpanElement>();
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [shown, setShown] = useState<number | null>(null);
  const format = (n: number) => new Intl.NumberFormat(intlLocale(locale), { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n);

  useEffect(() => {
    if (!seen || reduced) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setShown(value * easeOut(progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [seen, reduced, value, duration]);

  const current = reduced || shown === null ? (seen || reduced ? value : 0) : shown;
  return (
    <span ref={ref} className={clsx("tabular", className)} aria-label={`${prefix}${format(value)}${suffix}`}>
      <span aria-hidden>
        {prefix}
        {format(current)}
        {suffix}
      </span>
    </span>
  );
}

/** A progress bar that fills when it comes into view. */
export function Meter({ value, max = 100, label, className, tone = "volt" }: { value: number; max?: number; label?: string; className?: string; tone?: "volt" | "white" }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div
      ref={ref}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={clsx("h-2 w-full overflow-hidden rounded-full bg-sand2", className)}
    >
      <div
        className={clsx("h-full rounded-full transition-[width] duration-[1100ms] ease-out-soft", tone === "volt" ? "bg-volt" : "bg-white")}
        style={{ width: seen ? `${pct}%` : "0%" }}
      />
    </div>
  );
}

/**
 * An activity ring: how far along a goal one is. Draws itself when it comes into view.
 * Put the figure in `children`; it sits in the middle.
 */
export function ActivityRing({
  value,
  max,
  size = 132,
  stroke = 12,
  label,
  children,
  className,
}: {
  value: number;
  max: number;
  size?: number;
  stroke?: number;
  label: string;
  children?: ReactNode;
  className?: string;
}) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  return (
    <div ref={ref} role="img" aria-label={label} className={clsx("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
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
          strokeDashoffset={seen ? circumference * (1 - ratio) : circumference}
          className="stroke-volt transition-[stroke-dashoffset] duration-[1300ms] ease-out-soft"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

/** The tick that draws itself when something has gone through (a booking, a save). */
export function SuccessMark({ size = 76, className }: { size?: number; className?: string }) {
  return (
    <span className={clsx("animate-scale-in inline-flex items-center justify-center rounded-full bg-volt text-black", className)} style={{ width: size, height: size, animation: "bu-scale-in 420ms var(--ease-spring) both, bu-pulse-volt 1.6s ease-out 380ms 2" }}>
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={100} style={{ strokeDasharray: 100, "--len": 100, animation: "bu-draw 480ms var(--ease-in-out-soft) 260ms both" } as CSSProperties} />
      </svg>
    </span>
  );
}

/** Children rise into place the first time they are seen. */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const [ref, seen] = useInView<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={clsx("transition-[opacity,transform] duration-700 ease-out-soft motion-reduce:transition-none", seen ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100", className)}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

/** Bars that grow from the baseline (a week of activity, months of revenue). Values are scaled to the tallest. */
export function BarChart({
  data,
  height = 120,
  highlight,
  className,
  format,
}: {
  data: { key: string; label: string; value: number }[];
  height?: number;
  /** Key of the bar to draw in volt (today, the current month). The others are grey. */
  highlight?: string;
  className?: string;
  format?: (value: number) => string;
}) {
  const [ref, seen] = useInView<HTMLDivElement>();
  const top = Math.max(1, ...data.map((item) => item.value));
  return (
    <div ref={ref} className={clsx("flex items-end gap-2", className)} style={{ height: height + 22 }}>
      {data.map((item, index) => (
        <div key={item.key} className="flex min-w-0 flex-1 flex-col items-center gap-1.5" title={format ? `${item.label} : ${format(item.value)}` : undefined}>
          <div className="flex w-full items-end justify-center" style={{ height }}>
            <div
              className={clsx("w-full max-w-9 origin-bottom rounded-t-lg transition-transform duration-700 ease-out-soft", item.key === highlight ? "bg-volt" : "bg-line2")}
              style={{ height: `${Math.max(3, (item.value / top) * 100)}%`, transform: seen ? "scaleY(1)" : "scaleY(0)", transitionDelay: `${index * 45}ms` }}
            />
          </div>
          <span className={clsx("truncate text-[10.5px] font-semibold uppercase tracking-[0.06em]", item.key === highlight ? "text-volt" : "text-faint")}>{item.label}</span>
        </div>
      ))}
    </div>
  );
}
