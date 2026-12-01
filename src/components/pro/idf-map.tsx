"use client";

import { clsx } from "clsx";
import { IDF_DEPARTMENTS, type IdfDepartment } from "@/lib/domain";
import { useI18n } from "@/lib/i18n/client";

// A schematic Île-de-France: Paris in the middle, the inner ring (92, 93, 94) around it,
// the outer ring (95, 77, 91, 78) beyond, each roughly where it sits on a real map.
// Drawn from a few numbers rather than from a traced outline, so every département is a
// comfortable tap target on a phone, including the four small central ones.
const SIZE = 260;
const C = SIZE / 2;
const PAD = 4; // degrees left empty on each side of a sector

type Shape = { code: IdfDepartment; r0: number; r1: number; from: number; to: number };
// Angles in degrees, clockwise from east (the SVG convention): 270 is north.
const SHAPES: Shape[] = [
  { code: "95", r0: 78, r1: 122, from: 225, to: 315 },
  { code: "77", r0: 78, r1: 122, from: 315, to: 420 },
  { code: "91", r0: 78, r1: 122, from: 420, to: 495 },
  { code: "78", r0: 78, r1: 122, from: 495, to: 585 },
  { code: "93", r0: 34, r1: 64, from: 250, to: 360 },
  { code: "94", r0: 34, r1: 64, from: 360, to: 470 },
  { code: "92", r0: 34, r1: 64, from: 470, to: 610 },
];
const PARIS_RADIUS = 23;

const point = (radius: number, degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  return [C + radius * Math.cos(angle), C + radius * Math.sin(angle)] as const;
};
const n = (value: number) => value.toFixed(1);

function sectorPath({ r0, r1, from, to }: Shape): string {
  // the inner arc is shorter: pad it more so the gap between sectors keeps the same width
  const outerFrom = from + PAD;
  const outerTo = to - PAD;
  const innerPad = PAD * (r1 / r0);
  const innerFrom = from + innerPad;
  const innerTo = to - innerPad;
  const [x0, y0] = point(r1, outerFrom);
  const [x1, y1] = point(r1, outerTo);
  const [x2, y2] = point(r0, innerTo);
  const [x3, y3] = point(r0, innerFrom);
  const large = outerTo - outerFrom > 180 ? 1 : 0;
  return `M${n(x0)} ${n(y0)}A${r1} ${r1} 0 ${large} 1 ${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}A${r0} ${r0} 0 ${large} 0 ${n(x3)} ${n(y3)}Z`;
}

/** Multi-select of the eight départements: tap the map, or the names under it. */
export function IdfMap({ value, onChange, invalid }: { value: readonly IdfDepartment[]; onChange: (next: IdfDepartment[]) => void; invalid?: boolean }) {
  const { t } = useI18n();
  const selected = new Set(value);
  const toggle = (code: IdfDepartment) => {
    const next = new Set(selected);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    onChange(IDF_DEPARTMENTS.filter((department) => next.has(department.code)).map((department) => department.code));
  };
  const name = (code: string) => IDF_DEPARTMENTS.find((department) => department.code === code)?.name ?? code;
  const shapeProps = (code: IdfDepartment) => {
    const on = selected.has(code);
    return {
      role: "checkbox" as const,
      "aria-checked": on,
      "aria-label": `${name(code)} (${code})`,
      tabIndex: 0,
      onClick: () => toggle(code),
      onKeyDown: (event: React.KeyboardEvent) => {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          toggle(code);
        }
      },
      "data-testid": `dept-${code}`,
      "data-selected": on ? "true" : "false",
      // fill and stroke share a colour: the round joins give every sector soft corners
      strokeWidth: 7,
      strokeLinejoin: "round" as const,
      className: clsx(
        "cursor-pointer outline-none transition-colors duration-200 focus-visible:stroke-white",
        on ? "fill-volt stroke-volt" : "fill-sand2 stroke-sand2 hover:fill-line2 hover:stroke-line2",
      ),
    };
  };
  const labelClass = (code: IdfDepartment) =>
    clsx("pointer-events-none select-none font-display text-[15px] font-extrabold transition-colors duration-200", selected.has(code) ? "fill-black" : "fill-ink3");

  return (
    <div className={clsx("rounded-[24px] bg-sand p-4 md:flex md:items-center md:gap-6 md:p-5", invalid && "ring-1 ring-danger")}>
      <div className="relative mx-auto w-full max-w-[280px] shrink-0">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="block w-full" role="group" aria-label={t.pro.where.mapLabel}>
          {SHAPES.map((shape) => {
            const [x, y] = point((shape.r0 + shape.r1) / 2, (shape.from + shape.to) / 2);
            return (
              <g key={shape.code}>
                <path d={sectorPath(shape)} {...shapeProps(shape.code)} />
                <text x={n(x)} y={n(y)} textAnchor="middle" dominantBaseline="central" className={labelClass(shape.code)}>
                  {shape.code}
                </text>
              </g>
            );
          })}
          <g>
            <circle cx={C} cy={C} r={PARIS_RADIUS - 3} {...shapeProps("75")} />
            <text x={C} y={C} textAnchor="middle" dominantBaseline="central" className={labelClass("75")}>
              75
            </text>
          </g>
        </svg>
        <p className="mt-1 text-center text-[11px] uppercase tracking-[0.12em] text-faint">{t.pro.where.mapNote}</p>
      </div>
      <ul className="mt-4 flex flex-wrap justify-center gap-1.5 md:mt-0 md:flex-1 md:justify-start">
        {IDF_DEPARTMENTS.map((department) => {
          const on = selected.has(department.code);
          return (
            <li key={department.code}>
              <button
                type="button"
                onClick={() => toggle(department.code)}
                aria-pressed={on}
                className={clsx(
                  "press inline-flex h-10 items-center gap-2 rounded-full border pl-1.5 pr-3.5 text-[13px] font-medium",
                  on ? "border-volt-line bg-volt-soft text-ink" : "border-transparent text-muted hover:border-line2 hover:text-ink",
                )}
              >
                <span className={clsx("flex h-7 min-w-9 items-center justify-center rounded-full px-1 text-[12px] font-bold tabular", on ? "bg-volt text-black" : "bg-sand2 text-ink3")}>{department.code}</span>
                <span className="whitespace-nowrap">{department.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
