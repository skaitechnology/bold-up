"use client";

import { clsx } from "clsx";

/** Two-thumb slider (two native range inputs over one track, so keyboard and screen readers work). */
export function RangeSlider({
  label,
  min = 0,
  max,
  step,
  value,
  onChange,
  valueLabel,
  minLabel,
  maxLabel,
  testId,
}: {
  label: string;
  min?: number;
  max: number;
  step: number;
  value: [number, number];
  onChange: (value: [number, number]) => void;
  /** The chosen amounts, shown live. */
  valueLabel: string;
  minLabel: string;
  maxLabel: string;
  testId?: string;
}) {
  const [low, high] = value;
  const at = (amount: number) => ((amount - min) / (max - min)) * 100;
  const input = "bu-range pointer-events-none absolute inset-x-0 top-0 h-10 w-full appearance-none bg-transparent";
  return (
    <div role="group" aria-label={label} data-testid={testId}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[14px] font-semibold text-ink">{label}</p>
        <output className="tabular text-[14px] font-semibold text-volt" aria-live="polite">
          {valueLabel}
        </output>
      </div>
      <div className="relative mt-2 h-10">
        <span aria-hidden className="absolute inset-x-0 top-[18px] h-1 rounded-full bg-line2" />
        <span aria-hidden className="absolute top-[18px] h-1 rounded-full bg-volt" style={{ left: `${at(low)}%`, right: `${100 - at(high)}%` }} />
        <input type="range" aria-label={`${label} · ${minLabel}`} min={min} max={max} step={step} value={low} onChange={(event) => onChange([Math.min(Number(event.target.value), high - step), high])} className={clsx(input, low > (min + max) / 2 && "z-10")} />
        <input type="range" aria-label={`${label} · ${maxLabel}`} min={min} max={max} step={step} value={high} onChange={(event) => onChange([low, Math.max(Number(event.target.value), low + step)])} className={input} />
      </div>
    </div>
  );
}
