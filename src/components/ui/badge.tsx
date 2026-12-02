import { clsx } from "clsx";
import { BadgeCheck, HandHeart, ShieldCheck, ShieldQuestion, type LucideIcon } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";

export type BadgeTone = "neutral" | "ink" | "gold" | "success" | "warn" | "danger" | "outline" | "glass" | "tone" | "tone-solid";

/**
 * Small status pill. On black, a badge is a grey chip by default; volt is kept for what a
 * person earned or what is live (`gold`, `success`), white for the one strong label of a row (`ink`).
 */
export function Badge({
  tone = "neutral",
  icon: Icon,
  size = "md",
  className,
  children,
  ...rest
}: {
  tone?: BadgeTone;
  icon?: LucideIcon;
  size?: "sm" | "md";
  className?: string;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLSpanElement>, "className" | "children">) {
  return (
    <span
      {...rest}
      className={clsx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold",
        size === "sm" ? "h-6 px-2.5 text-[11.5px]" : "h-7 px-3 text-[12.5px]",
        tone === "neutral" && "bg-sand2 text-ink2",
        tone === "ink" && "bg-ink text-paper",
        tone === "gold" && "bg-volt-soft text-volt ring-1 ring-inset ring-volt-line",
        tone === "success" && "bg-volt-soft text-volt",
        tone === "warn" && "bg-sand2 text-ink ring-1 ring-inset ring-line2",
        tone === "danger" && "bg-danger-soft text-danger",
        tone === "outline" && "text-muted ring-1 ring-inset ring-line2",
        tone === "glass" && "bg-black/55 text-white ring-1 ring-inset ring-white/20 backdrop-blur",
        // coloured by the nearest data-tone (set it on the badge itself with the `data-tone` prop)
        tone === "tone" && "tone-soft",
        tone === "tone-solid" && "tone-solid",
        className,
      )}
    >
      {Icon ? <Icon size={size === "sm" ? 12 : 13.5} aria-hidden /> : null}
      {children}
    </span>
  );
}

/** Shown only when the real verification workflow ended with a human approval. */
export function VerifiedBadge({ label, size = "md", glass }: { label: string; size?: "sm" | "md"; glass?: boolean }) {
  return (
    <Badge tone={glass ? "glass" : "gold"} icon={ShieldCheck} size={size}>
      {label}
    </Badge>
  );
}

/**
 * Second badge of a coach: an administrator approved their SAP document. It sits next to the
 * first one (white on black, black on white) and promises nothing about taxes.
 */
export function SapBadge({ label, size = "md" }: { label: string; size?: "sm" | "md" }) {
  return (
    <Badge tone="ink" icon={HandHeart} size={size}>
      {label}
    </Badge>
  );
}

/** Seen only in a preview and by administrators: nobody has approved this profile. */
export function UnverifiedBadge({ label, size = "md" }: { label: string; size?: "sm" | "md" }) {
  return (
    <Badge tone="warn" icon={ShieldQuestion} size={size}>
      {label}
    </Badge>
  );
}

/**
 * « Partenaire BoldUP »: the one solid volt label a place can carry. Only for places whose
 * `partner_status` is `partner`; a public listing never gets it.
 */
export function PartnerBadge({ label, size = "md", className }: { label: string; size?: "sm" | "md"; className?: string }) {
  return (
    <span
      data-tone="partner"
      className={clsx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-volt font-bold uppercase tracking-[0.06em] text-black",
        size === "sm" ? "h-6 px-2.5 text-[10.5px]" : "h-7 px-3 text-[11.5px]",
        className,
      )}
    >
      <BadgeCheck size={size === "sm" ? 12 : 14} strokeWidth={2.4} aria-hidden />
      {label}
    </span>
  );
}

/** Marks seeded, fictional content so it is never mistaken for a real professional. */
export function DemoBadge({ label, className }: { label: string; className?: string }) {
  return (
    <span
      className={clsx(
        "inline-flex h-5 items-center rounded-md border border-dashed border-line2 px-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted",
        className,
      )}
    >
      {label}
    </span>
  );
}

/**
 * One line that says what on the screen is demonstration data, next to the « Démo » tag:
 *
 *   <DemoNote>Pas et calories fictifs : la connexion à une application santé est prévue.</DemoNote>
 *
 * `label` is the tag itself (pass `t.common.demo` to follow the language).
 */
export function DemoNote({ children, className, label = "Démo" }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <p className={clsx("flex items-start gap-2 text-[12.5px] leading-snug text-muted", className)} data-demo-note>
      <DemoBadge label={label} className="mt-px shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
