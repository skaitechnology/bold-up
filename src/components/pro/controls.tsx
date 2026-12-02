"use client";

import { clsx } from "clsx";
import { Check, CheckCheck, ChevronDown, Eye, EyeOff, Info, Lock, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n/client";

/** The eye: the information stays saved, but the public profile no longer shows it. */
export function EyeToggle({ hidden, onToggle, testId }: { hidden: boolean; onToggle: () => void; testId?: string }) {
  const { t } = useI18n();
  const label = hidden ? t.pro.fields.show : t.pro.fields.hide;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={hidden}
      aria-label={label}
      title={label}
      data-testid={testId}
      className={clsx(
        "press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border",
        hidden ? "border-ink bg-ink text-paper" : "border-line2 text-muted hover:border-ink hover:text-ink",
      )}
    >
      {hidden ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
    </button>
  );
}

/** The ×: an optional field the coach chooses not to provide. */
export function SkipToggle({ skipped, onToggle, testId }: { skipped: boolean; onToggle: () => void; testId?: string }) {
  const { t } = useI18n();
  const label = skipped ? t.pro.fields.skipUndo : t.pro.fields.skip;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={skipped}
      aria-label={label}
      title={label}
      data-testid={testId}
      className={clsx(
        "press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border",
        skipped ? "border-ink bg-ink text-paper" : "border-dashed border-line2 text-muted hover:border-ink hover:text-ink",
      )}
    >
      <X size={17} aria-hidden />
    </button>
  );
}

export function FieldTag({ children }: { children: ReactNode }) {
  return <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-sand2 px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink3">{children}</span>;
}

export type Requirement = "required" | "optional" | "private";

/** « Obligatoire », « Facultatif », « Privé », in plain words next to a label. */
export function RequirementTags({ kinds, className }: { kinds: readonly Requirement[]; className?: string }) {
  const { t } = useI18n();
  const r = t.pro.onboarding.requirement;
  return (
    <span className={clsx("flex flex-wrap items-center gap-x-2 text-[12px] font-medium leading-snug", className)}>
      {kinds.map((kind) => (
        <span key={kind} className={clsx("inline-flex items-center gap-1", kind === "required" ? "text-volt" : "text-muted")} data-requirement={kind}>
          {kind === "private" ? <Lock size={11} aria-hidden /> : null}
          {r[kind]}
        </span>
      ))}
    </span>
  );
}

/** The red « ! » next to a label the coach still has to fill in. */
export function MissingMark() {
  const { t } = useI18n();
  return (
    <span
      role="img"
      aria-label={t.pro.fields.missing}
      title={t.pro.fields.missing}
      className="animate-pop ml-2 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-danger align-middle text-[11px] font-bold leading-none text-paper"
      data-testid="field-missing"
    >
      !
    </span>
  );
}

/**
 * One field of the profile: its label, the « Masqué » tag, the × and eye controls, then the
 * control itself. A field marked « non renseigné » stays on screen, switched off.
 */
export function FieldGroup({
  id,
  label,
  hint,
  missing,
  hidden,
  onHide,
  skipped,
  onSkip,
  requirement,
  children,
  className,
}: {
  id?: string;
  label: string;
  hint?: ReactNode;
  missing?: boolean;
  hidden?: boolean;
  onHide?: () => void;
  skipped?: boolean;
  onSkip?: () => void;
  /** Shown under the label (onboarding). */
  requirement?: readonly Requirement[];
  children: ReactNode;
  className?: string;
}) {
  const { t } = useI18n();
  const labelId = useId();
  return (
    <div id={id} role="group" aria-labelledby={labelId} data-missing={missing ? "true" : undefined} className={clsx("scroll-mt-28", className)}>
      <div className="flex min-h-10 items-center gap-2">
        <p id={labelId} className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-ink">
          {label}
          {missing ? <MissingMark /> : null}
          {requirement ? <RequirementTags kinds={requirement} className="mt-0.5 flex" /> : null}
        </p>
        {skipped ? <FieldTag>{t.pro.fields.skippedTag}</FieldTag> : hidden ? <FieldTag>{t.pro.fields.hiddenTag}</FieldTag> : null}
        {onSkip ? <SkipToggle skipped={Boolean(skipped)} onToggle={onSkip} /> : null}
        {onHide ? <EyeToggle hidden={Boolean(hidden)} onToggle={onHide} /> : null}
      </div>
      {hint ? <p className="mt-0.5 max-w-xl text-[13px] leading-snug text-muted">{hint}</p> : null}
      <fieldset disabled={skipped} className={clsx("mt-3 min-w-0 transition-opacity duration-200", skipped && "opacity-35 [&_input]:line-through [&_textarea]:line-through")}>
        {children}
      </fieldset>
    </div>
  );
}

/** « Que veulent dire les icônes ? » */
export function IconLegend({ className }: { className?: string }) {
  const { t } = useI18n();
  const f = t.pro.fields;
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rows: { key: string; icon: ReactNode; title: string; text: string }[] = [
    {
      key: "hide",
      icon: (
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-line2 text-ink2">
          <EyeOff size={16} aria-hidden />
        </span>
      ),
      ...f.legend.hide,
    },
    {
      key: "skip",
      icon: (
        <span className="flex h-9 w-9 items-center justify-center rounded-full border border-dashed border-line2 text-ink2">
          <X size={16} aria-hidden />
        </span>
      ),
      ...f.legend.skip,
    },
    {
      key: "verified",
      icon: (
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-volt text-black">
          <Check size={17} strokeWidth={3} aria-hidden />
        </span>
      ),
      ...f.legend.verified,
    },
    {
      key: "double",
      icon: (
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-volt text-black">
          <CheckCheck size={17} strokeWidth={2.6} aria-hidden />
        </span>
      ),
      ...f.legend.double,
    },
  ];
  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="press inline-flex h-10 items-center gap-2 rounded-full border border-line2 px-4 text-[13.5px] font-semibold text-ink hover:border-ink"
        data-testid="legend-toggle"
      >
        {open ? <ChevronDown size={16} aria-hidden /> : <Info size={16} aria-hidden />}
        {f.legendToggle}
      </button>
      {open ? (
        <div id={panelId} className="animate-fade-up mt-3 rounded-[24px] bg-sand p-5" data-testid="legend">
          <ul className="space-y-4">
            {rows.map((row) => (
              <li key={row.key} className="flex gap-3.5">
                <span className="shrink-0">{row.icon}</span>
                <span className="min-w-0">
                  <span className="block text-[14.5px] font-semibold text-ink">{row.title}</span>
                  <span className="mt-0.5 block text-[13.5px] leading-snug text-muted">{row.text}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-line2 pt-4 text-[13px] leading-relaxed text-ink2">{f.legend.note}</p>
        </div>
      ) : null}
    </div>
  );
}

/** A switch that acts at once (no form around it). Volt when on. */
export function ProSwitch({
  checked,
  onChange,
  label,
  disabled,
  testId,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Accessible name. */
  label: string;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      data-testid={testId}
      className={clsx(
        "relative inline-flex h-11 w-[52px] shrink-0 items-center disabled:cursor-not-allowed disabled:opacity-50",
      )}
    >
      <span className={clsx("h-7 w-[52px] rounded-full transition-colors duration-200", checked ? "bg-volt" : "bg-line2")} />
      <span
        className={clsx(
          "absolute left-[3px] top-1/2 h-[22px] w-[22px] -translate-y-1/2 rounded-full transition-transform duration-200 ease-spring",
          checked ? "translate-x-6 bg-black" : "bg-ink",
        )}
      />
    </button>
  );
}
