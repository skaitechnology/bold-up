import Link from "next/link";
import { clsx } from "clsx";
import { LoaderCircle, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";

export type ButtonVariant = "primary" | "accent" | "volt" | "secondary" | "ghost" | "inverse" | "outline-inverse" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

type StyleProps = { variant?: ButtonVariant; size?: ButtonSize; block?: boolean; className?: string };

export function buttonClass({ variant = "primary", size = "md", block, className }: StyleProps = {}) {
  return clsx(
    // focus-visible keeps the pill: the global focus rule would otherwise square the corners
    "press inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold focus-visible:!rounded-full",
    "disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100",
    size === "sm" && "h-9 px-4 text-[13px]",
    size === "md" && "h-11 px-5 text-[14.5px]",
    size === "lg" && "h-[52px] px-7 text-[15.5px]",
    // volt is the action: one per screen where possible
    variant === "primary" && "bg-volt text-black hover:brightness-110",
    // the same action, lit: for the single most important call of a page
    variant === "accent" && "bg-volt text-black shadow-glow hover:brightness-110 disabled:shadow-none",
    variant === "volt" && "bg-volt text-black hover:brightness-110",
    variant === "secondary" && "border border-line2 bg-transparent text-ink hover:border-faint hover:bg-sand",
    variant === "ghost" && "text-ink hover:bg-sand",
    variant === "inverse" && "bg-white text-black hover:bg-ink3",
    variant === "outline-inverse" && "border border-white/30 text-white hover:bg-white/10",
    variant === "danger" && "border border-danger/40 bg-transparent text-danger hover:bg-danger-soft",
    block && "w-full",
    className,
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  StyleProps & { loading?: boolean; icon?: LucideIcon; iconRight?: LucideIcon };

export function Button({
  variant,
  size,
  block,
  className,
  loading,
  icon: Icon,
  iconRight: IconRight,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  const iconSize = size === "sm" ? 15 : 17;
  return (
    <button {...rest} type={type} disabled={disabled || loading} className={buttonClass({ variant, size, block, className })}>
      {loading ? <LoaderCircle size={iconSize} className="animate-spin" aria-hidden /> : Icon ? <Icon size={iconSize} aria-hidden /> : null}
      {children}
      {IconRight && !loading ? <IconRight size={iconSize} aria-hidden /> : null}
    </button>
  );
}

type ButtonLinkProps = Omit<ComponentProps<typeof Link>, "className"> &
  StyleProps & { icon?: LucideIcon; iconRight?: LucideIcon; children: ReactNode };

export function ButtonLink({ variant, size, block, className, icon: Icon, iconRight: IconRight, children, ...rest }: ButtonLinkProps) {
  const iconSize = size === "sm" ? 15 : 17;
  return (
    <Link {...rest} className={buttonClass({ variant, size, block, className })}>
      {Icon ? <Icon size={iconSize} aria-hidden /> : null}
      {children}
      {IconRight ? <IconRight size={iconSize} aria-hidden /> : null}
    </Link>
  );
}
