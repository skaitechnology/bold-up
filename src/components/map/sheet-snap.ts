// Snap maths of the map's bottom sheet. Pure functions: the component (`map-sheet.tsx`)
// measures, listens to the finger and applies the result as a transform.

/** Where the sheet can rest. Heights are the visible part of the sheet, in pixels. */
export type SheetSnap = "closed" | "peek" | "full";
export type SnapHeights = { peek: number; full: number };

export const snapHeight = (snap: SheetSnap, heights: SnapHeights): number => (snap === "closed" ? 0 : heights[snap]);

/** A flick faster than this (px per ms) decides the direction on its own. */
export const FLICK_VELOCITY = 0.45;
/** How far ahead (ms) a slow release is projected before picking the nearest rest. */
const COAST_MS = 160;

/**
 * Where a released sheet settles.
 * `visible` is the height showing when the finger lifts; `velocity` is in px per ms,
 * positive when the sheet is growing (finger moving up).
 */
export function resolveSnap(visible: number, velocity: number, heights: SnapHeights): SheetSnap {
  const { peek, full } = heights;
  if (velocity >= FLICK_VELOCITY) return visible >= peek ? "full" : "peek";
  if (velocity <= -FLICK_VELOCITY) return visible > peek ? "peek" : "closed";
  const projected = visible + velocity * COAST_MS;
  if (projected < peek * 0.6) return "closed";
  if (projected < peek + (full - peek) * 0.4) return "peek";
  return "full";
}

/** Follows the finger between closed and full, and resists beyond full. */
export function rubberBand(visible: number, heights: SnapHeights): number {
  if (visible <= 0) return 0;
  if (visible <= heights.full) return visible;
  return heights.full + (visible - heights.full) * 0.18;
}

/** 0 at peek (and below), 1 at full: drives the scrim behind the sheet. */
export function expandProgress(visible: number, heights: SnapHeights): number {
  const span = heights.full - heights.peek;
  if (span <= 0) return 0;
  return Math.min(1, Math.max(0, (visible - heights.peek) / span));
}

/**
 * Speed of the finger at release, in px per ms, from the last positions recorded
 * (`y` is the pointer's clientY, so moving up gives a positive value: the sheet grows).
 * Only the last `windowMs` count, so a pause before lifting reads as no flick.
 */
export function releaseVelocity(samples: readonly { t: number; y: number }[], windowMs = 90): number {
  const last = samples[samples.length - 1];
  if (!last) return 0;
  const first = samples.find((sample) => last.t - sample.t <= windowMs) ?? last;
  const elapsed = last.t - first.t;
  if (elapsed <= 0) return 0;
  return (first.y - last.y) / elapsed;
}

/**
 * Heights of the two rests for a given container.
 * The full sheet never hides the very top of the map, and is never taller than its content.
 */
export function measureSnaps(input: { container: number; peekBlock: number; content: number; topGap?: number }): SnapHeights {
  const { container, peekBlock, content, topGap = 56 } = input;
  const ceiling = Math.max(0, container - topGap);
  const peek = Math.min(peekBlock, ceiling);
  const full = Math.max(peek, Math.min(ceiling, peekBlock + content));
  return { peek, full };
}
