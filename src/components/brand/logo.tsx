import Link from "next/link";
import { clsx } from "clsx";

/**
 * The official BoldUP mark, redrawn from the brand file (boldup-logo-mark-noir-volt.pdf)
 * on its 100-unit grid: a lower-case "b" (stem, ring, bridge) and the rising arrow that
 * circles it. Its two colours belong to the logo, so they are written here and nowhere else.
 *
 * `tile={false}` drops the dark rounded square, for use on a surface that is already black.
 * `animated` plays the reveal: the "b" rises, then the arrow draws itself.
 */
export function LogoMark({ size = 36, tile = true, animated, className }: { size?: number; tile?: boolean; animated?: boolean; className?: string }) {
  const volt = "#C2F53F";
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={clsx(animated && "bu-logo-reveal", className)} aria-hidden focusable="false">
      {tile ? <rect x="4" y="4" width="92" height="92" rx="24" fill="#111827" /> : null}
      <g className="bu-logo-b">
        <rect x="30" y="20" width="13" height="60" rx="6.5" fill={volt} />
        <circle cx="55" cy="60" r="18" fill="none" stroke={volt} strokeWidth="13" />
        <rect x="30" y="47.5" width="20" height="13" rx="6" fill={volt} />
      </g>
      <path className="bu-logo-arc" d="M55 88A28 28 0 0 0 83 60" fill="none" stroke={volt} strokeWidth="3" strokeLinecap="round" pathLength={100} />
      <path className="bu-logo-tip" d="M83 60l-3 3.2M83 60l3 3.2" fill="none" stroke={volt} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** "BoldUP" as the brand writes it: Bold in white, UP in volt. */
export function Wordmark({ className, pro }: { className?: string; pro?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-2 whitespace-nowrap", className)}>
      <span className="font-display font-extrabold tracking-[-0.03em] [font-stretch:112%]">
        <span className="text-white">Bold</span>
        <span className="text-volt">UP</span>
      </span>
      {pro ? <span className="rounded-full bg-volt-soft px-2 py-[3px] text-[0.42em] font-bold uppercase leading-none tracking-[0.14em] text-volt ring-1 ring-inset ring-volt-line">Pro</span> : null}
    </span>
  );
}

/** Mark and wordmark together, as a link to the home page. */
export function Logo({
  href = "/",
  size = "md",
  pro,
  className,
}: {
  href?: string;
  /** Kept for callers written before the dark theme: the logo no longer has a light version. */
  inverse?: boolean;
  size?: "sm" | "md" | "lg";
  /** BoldUP Pro, the coaches' side. */
  pro?: boolean;
  className?: string;
}) {
  const mark = size === "sm" ? 26 : size === "lg" ? 44 : 32;
  return (
    <Link href={href} aria-label={pro ? "BoldUP Pro" : "BoldUP"} className={clsx("press inline-flex items-center gap-2.5", className)}>
      <LogoMark size={mark} />
      <Wordmark pro={pro} className={clsx(size === "sm" && "text-[17px]", size === "md" && "text-[21px]", size === "lg" && "text-[30px]")} />
    </Link>
  );
}
