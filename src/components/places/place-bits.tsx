import Link from "next/link";
import { clsx } from "clsx";
import type { ReactNode } from "react";
import { PlaceIcon } from "@/components/brand/kind-icon";
import { SportIcon } from "@/components/brand/sport-icon";
import { isPlaceFeature } from "@/lib/domain";
import { localizedName, type Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { buildSearchUrl } from "@/lib/search-params";
import { FeatureIcon } from "./feature-icon";

export type SportLite = { slug: string; name_fr: string; name_en: string; icon: string };

/** Label of a facility: translated when it is a known key, shown as written otherwise. */
export function featureLabel(feature: string, t: Dictionary): string {
  return isPlaceFeature(feature) ? t.places.features[feature] : feature;
}

/** Keeps the sports of a place that exist in the catalogue, in catalogue order. */
export function sportsOf(slugs: readonly string[], sports: readonly SportLite[]): SportLite[] {
  return sports.filter((sport) => slugs.includes(sport.slug));
}

/** The letters of a partner's monogram: the ones it chose, or the initials of its name. */
export function monogramOf(name: string, initials?: string | null): string {
  const chosen = initials?.trim();
  if (chosen) return chosen.slice(0, 3).toUpperCase();
  const words = name
    .replace(/[^\p{L}\p{N}\s'’-]/gu, " ")
    .split(/[\s'’-]+/)
    // "L'Atelier Boxe" is AB, not LA: articles and link words carry no identity
    .filter((word) => word.length > 2 || /^\p{Lu}/u.test(word))
    .filter((word) => !/^(le|la|les|l|du|de|des|d|et|the|of|and)$/i.test(word));
  return (words.length ? words : [name])
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

/**
 * What stands for a place in a list or at the top of its page.
 * A partner gets its monogram on a volt tile; a public listing gets the grey icon of its
 * category. The difference is meant to be seen at a glance.
 */
export function PlaceTile({
  category,
  name,
  partner,
  initials,
  size = "md",
  icon,
  className,
}: {
  category: string;
  name: string;
  partner?: boolean;
  initials?: string | null;
  size?: "md" | "lg" | "xl";
  /** Replaces the category icon of a listing (a club shows its first discipline). Ignored for a partner. */
  icon?: ReactNode;
  className?: string;
}) {
  const box = size === "xl" ? "h-[92px] w-[92px] rounded-[26px] text-[34px]" : size === "lg" ? "h-[72px] w-[72px] rounded-[22px] text-[26px]" : "h-14 w-14 rounded-[18px] text-[19px]";
  if (partner) {
    return (
      <span data-tone="partner" aria-hidden className={clsx("flex shrink-0 items-center justify-center bg-volt font-display font-black tracking-[-0.04em] text-black [font-stretch:112%]", box, className)}>
        {monogramOf(name, initials)}
      </span>
    );
  }
  return (
    <span data-tone="listed" aria-hidden className={clsx("flex shrink-0 items-center justify-center border border-line bg-sand text-ink3", box, className)}>
      {icon ?? <PlaceIcon category={category} size={size === "xl" ? 36 : size === "lg" ? 28 : 22} />}
    </span>
  );
}

/** Small discipline pill, grey like every label. Becomes a link to the coach search when `link` is set. */
export function SportPill({ sport, locale, size = "sm", link }: { sport: SportLite; locale: Locale; size?: "sm" | "md"; link?: boolean }) {
  const className = clsx(
    "inline-flex shrink-0 items-center whitespace-nowrap rounded-full font-medium text-ink2 ring-1 ring-inset ring-line2",
    size === "sm" ? "h-6 gap-1.5 px-2.5 text-[11.5px]" : "press h-10 gap-2 px-4 text-[14px] font-semibold",
    link && "transition-colors hover:bg-volt hover:text-black hover:ring-volt focus-visible:!rounded-full",
  );
  const content = (
    <>
      <SportIcon icon={sport.icon} size={size === "sm" ? 12 : 16} />
      {localizedName(sport, locale)}
    </>
  );
  if (link) {
    return (
      <Link href={buildSearchUrl({ sport: sport.slug })} className={className} data-testid="place-sport">
        {content}
      </Link>
    );
  }
  return <span className={className}>{content}</span>;
}

/** Facility pills for a card: the first few, then "+n". */
export function FeaturePills({ features, t, max = 3 }: { features: readonly string[]; t: Dictionary; max?: number }) {
  const shown = features.slice(0, max);
  const rest = features.length - shown.length;
  return (
    <>
      {shown.map((feature) => (
        <span key={feature} className="inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium text-ink2 ring-1 ring-inset ring-line2">
          <FeatureIcon feature={feature} size={12} />
          {featureLabel(feature, t)}
        </span>
      ))}
      {rest > 0 ? <span className="inline-flex h-6 shrink-0 items-center px-1 text-[11.5px] font-semibold text-faint">{t.places.list.more(rest)}</span> : null}
    </>
  );
}

/** Facilities of a detail page: one line each, the icon then the label, separated by hairlines. */
export function FeatureGrid({ features, t }: { features: readonly string[]; t: Dictionary; /** Kept for callers written when places had colours. */ tone?: string }) {
  return (
    <ul className="stagger grid gap-x-10 border-t border-line sm:grid-cols-2">
      {features.map((feature) => (
        <li key={feature} className="flex items-center gap-3.5 border-b border-line py-3.5" data-testid="place-feature">
          <FeatureIcon feature={feature} size={18} className="shrink-0 text-muted" />
          <span className="min-w-0 text-[14.5px] font-medium text-ink">{featureLabel(feature, t)}</span>
        </li>
      ))}
    </ul>
  );
}
