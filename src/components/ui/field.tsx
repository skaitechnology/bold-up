import { clsx } from "clsx";
import type { ComponentProps, ReactNode } from "react";

// A field is a slightly lighter well on black with a hairline; focus turns the hairline volt.
// 16px on phones keeps iOS Safari from zooming into focused fields.
// The radius and the outline are forced: the global :focus-visible rule would otherwise
// square the corners and add a second ring around a field that already shows its focus.
const base =
  "w-full !rounded-2xl border border-line2 bg-sand px-4 text-[16px] text-ink !outline-none md:text-[15px] " +
  "transition-[border-color,box-shadow,background-color] duration-200 ease-out-soft placeholder:text-faint " +
  "hover:border-faint focus:border-volt focus:bg-paper focus:ring-4 focus:ring-volt/15 " +
  "disabled:cursor-not-allowed disabled:border-line disabled:bg-paper disabled:text-faint disabled:hover:border-line " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/20";

/** Class of a text field, for the rare control that cannot use `Input` (a combobox, a search box). */
export const fieldClass = base;

export function Input({ className, ...rest }: ComponentProps<"input">) {
  return <input {...rest} className={clsx(base, "h-12", className)} />;
}

export function Textarea({ className, rows = 4, ...rest }: ComponentProps<"textarea">) {
  return <textarea {...rest} rows={rows} className={clsx(base, "resize-y py-3 leading-relaxed", className)} />;
}

// The chevron is an inline SVG: it goes through `style` because a class cannot carry its spaces.
const SELECT_CHEVRON =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23a1a19c' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='m6 9 6 6 6-6'/></svg>\")";

export function Select({ className, children, style, ...rest }: ComponentProps<"select">) {
  return (
    <select
      {...rest}
      className={clsx(base, "h-12 cursor-pointer appearance-none bg-[length:16px] bg-[right_14px_center] bg-no-repeat pr-10", className)}
      style={{ backgroundImage: SELECT_CHEVRON, ...style }}
    >
      {children}
    </select>
  );
}

type FieldProps = {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  error?: ReactNode;
  optional?: string;
  className?: string;
  children: ReactNode;
};

/** Label + control + hint or error. Wraps the control in a <label> when no htmlFor is given. */
export function Field({ label, htmlFor, hint, error, optional, className, children }: FieldProps) {
  const head = (
    <span className="mb-2 flex items-baseline justify-between gap-3">
      <span className="text-[13px] font-semibold text-ink2">{label}</span>
      {optional ? <span className="text-[12px] text-faint">{optional}</span> : null}
    </span>
  );
  const foot = error ? (
    <span role="alert" className="mt-1.5 block text-[12.5px] font-medium text-danger">
      {error}
    </span>
  ) : hint ? (
    <span className="mt-1.5 block text-[12.5px] leading-snug text-muted">{hint}</span>
  ) : null;

  if (htmlFor) {
    return (
      <div className={className}>
        <label htmlFor={htmlFor} className="block">
          {head}
        </label>
        {children}
        {foot}
      </div>
    );
  }
  return (
    <label className={clsx("block", className)}>
      {head}
      {children}
      {foot}
    </label>
  );
}

/** Selectable pill used for multi-choice options (sports, levels, formats…). Selected = volt. */
export function ChoiceChip({
  name,
  value,
  type = "checkbox",
  defaultChecked,
  checked,
  onChange,
  children,
}: {
  name: string;
  value: string;
  type?: "checkbox" | "radio";
  defaultChecked?: boolean;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="press relative inline-flex cursor-pointer">
      <input
        type={type}
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        checked={checked}
        onChange={onChange ? (e) => onChange(e.target.checked) : undefined}
        className="peer sr-only"
      />
      <span
        className={clsx(
          "inline-flex h-10 items-center gap-2 rounded-full border border-line2 bg-transparent px-4 text-[14px] font-medium text-ink2",
          "transition-[background-color,border-color,color] duration-200 ease-out-soft hover:border-faint",
          "peer-checked:border-volt peer-checked:bg-volt peer-checked:font-semibold peer-checked:text-black",
          "peer-focus-visible:ring-4 peer-focus-visible:ring-volt/25",
        )}
      >
        {children}
      </span>
    </label>
  );
}

/** A switch backed by a real checkbox, so it works in plain forms. On = volt, with a black knob. */
export function Switch({
  name,
  defaultChecked,
  checked,
  onChange,
  label,
  description,
}: {
  name?: string;
  defaultChecked?: boolean;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 py-2">
      <span className="min-w-0">
        <span className="block text-[14.5px] font-medium text-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-[13px] leading-snug text-muted">{description}</span> : null}
      </span>
      <span className="relative inline-flex shrink-0">
        <input
          type="checkbox"
          name={name}
          defaultChecked={defaultChecked}
          checked={checked}
          onChange={onChange ? (e) => onChange(e.target.checked) : undefined}
          className="peer sr-only"
        />
        <span className="h-7 w-12 rounded-full bg-line2 transition-colors duration-200 ease-out-soft peer-checked:bg-volt peer-focus-visible:ring-4 peer-focus-visible:ring-volt/25" />
        <span className="absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-[transform,background-color] duration-300 ease-spring peer-checked:translate-x-5 peer-checked:bg-black" />
      </span>
    </label>
  );
}
