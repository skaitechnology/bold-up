import Link from "next/link";
import { clsx } from "clsx";
import { MapPin } from "lucide-react";
import { DemoBadge } from "@/components/ui/badge";
import { formatDistance, formatPrice } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import type { CoachCard as Coach } from "@/lib/search";
import { CoachPortrait } from "./coach-portrait";
import { FavoriteButton } from "./favorite-button";
import { TrustBadges } from "./trust-badges";

type Props = {
  coach: Coach;
  t: Dictionary;
  locale: Locale;
  favorite: boolean;
  signedIn: boolean;
  eager?: boolean;
};

/** What the coach teaches, in a line; their own headline when no discipline is set. */
function disciplines(coach: Coach, locale: Locale): string {
  if (coach.sports.length === 0) return coach.headline;
  return coach.sports
    .slice(0, 3)
    .map((sport) => localizedName(sport, locale))
    .join(" · ");
}

function Where({ coach, locale, className }: Pick<Props, "coach" | "locale"> & { className?: string }) {
  if (!coach.city && coach.distanceKm == null) return null;
  return (
    <p className={clsx("flex min-w-0 items-center gap-1.5 text-[13px] text-muted", className)}>
      <MapPin size={13} aria-hidden className="shrink-0" />
      <span className="truncate">{[coach.city, coach.distanceKm != null ? formatDistance(coach.distanceKm, locale) : null].filter(Boolean).join(" · ")}</span>
    </p>
  );
}

/** The starting price as a figure, or « Prix sur demande » when the coach hides their prices. */
function Price({ coach, t, locale }: Pick<Props, "coach" | "t" | "locale">) {
  if (coach.pricesHidden) return <p className="max-w-[92px] shrink-0 text-right text-[12.5px] font-semibold leading-tight text-ink2">{t.site.search.onRequest}</p>;
  if (coach.minPriceCents == null) return null;
  return (
    <p className="shrink-0 text-right leading-none">
      <span className="mb-1 block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-faint">{t.common.from}</span>
      <span className="stat text-[22px] text-ink">{formatPrice(coach.minPriceCents, locale)}</span>
    </p>
  );
}

/** The marks worth a place on a card: a human approved the profile; the SAP document was approved too. Tapping one explains it. */
function Marks({ coach, t }: Pick<Props, "coach" | "t">) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
      {/* every coach in a public list is approved: the queries ask for nothing else */}
      <TrustBadges verified sap={coach.sapApproved} demo={coach.isDemo} variant="inline" />
      {coach.isDemo ? <DemoBadge label={t.common.demo} /> : null}
    </span>
  );
}

/** The link of a card covers all of it; the badges and the heart sit above, as separate buttons. */
const stretched = "after:absolute after:inset-0 after:content-[''] focus-visible:!outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-volt";

/** Portrait card for grids: the photo carries the card, the name sits on it. */
export function CoachCard({ coach, t, locale, favorite, signedIn, eager }: Props) {
  return (
    <article className="group relative">
      <Link href={`/coach/${coach.slug}`} className={clsx("block after:rounded-[24px]", stretched)} data-testid="coach-card">
        <div data-theme="dark" className="relative aspect-[4/5] overflow-hidden rounded-[24px] bg-sand2">
          <div className="h-full w-full transition-transform duration-700 ease-out-soft group-hover:scale-[1.04]">
            <CoachPortrait photoPath={coach.photoPath} name={coach.displayName} eager={eager} />
          </div>
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
          <span aria-hidden className="absolute inset-x-0 bottom-0 z-10 h-1 origin-left scale-x-0 bg-volt transition-transform duration-500 ease-out-soft group-hover:scale-x-100" />
          <div className="absolute inset-x-0 bottom-0 p-4">
            <h3 className="display text-[23px] text-white">{coach.displayName}</h3>
            <p className="mt-1.5 line-clamp-1 text-[13px] text-white/75">{disciplines(coach, locale)}</p>
          </div>
        </div>
      </Link>
      <div className="mt-3 flex items-end justify-between gap-3 px-1">
        <div className="min-w-0 space-y-1.5">
          <Where coach={coach} locale={locale} />
          <Marks coach={coach} t={t} />
        </div>
        <Price coach={coach} t={t} locale={locale} />
      </div>
      <FavoriteButton coachId={coach.id} initial={favorite} signedIn={signedIn} className="absolute right-3 top-3 z-10" />
    </article>
  );
}

/**
 * A result of the search: photo, name, what they coach, where, and the price as a figure.
 * `compact` is the version that sits over the map in the phone's result rail.
 */
export function CoachRow({
  coach,
  t,
  locale,
  favorite,
  signedIn,
  active,
  onHover,
  compact,
}: Props & { active?: boolean; onHover?: (id: string | null) => void; compact?: boolean }) {
  return (
    <article
      className={clsx(
        "group relative rounded-[22px] transition-colors duration-200",
        compact ? "bg-sand p-2" : "p-2.5",
        active ? "bg-sand ring-1 ring-inset ring-volt-line" : !compact && "hover:bg-sand/70",
      )}
      onMouseEnter={onHover ? () => onHover(coach.id) : undefined}
      onMouseLeave={onHover ? () => onHover(null) : undefined}
      data-coach-id={coach.id}
      data-active={active ? "true" : undefined}
    >
      <div className="flex gap-3.5">
        <div className={clsx("relative shrink-0 overflow-hidden rounded-[16px] bg-sand2", compact ? "h-[92px] w-[76px]" : "h-[116px] w-[94px]")}>
          <div className="h-full w-full transition-transform duration-500 ease-out-soft group-hover:scale-[1.05]">
            <CoachPortrait photoPath={coach.photoPath} name={coach.displayName} />
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col py-0.5">
          <h3 className={clsx("display truncate pr-10 text-ink", compact ? "text-[18px]" : "text-[20px]")}>
            <Link href={`/coach/${coach.slug}`} className={clsx("after:rounded-[22px]", stretched)} data-testid="coach-card">
              {coach.displayName}
            </Link>
          </h3>
          <p className="mt-1.5 truncate text-[13px] text-ink3">{disciplines(coach, locale)}</p>
          <Where coach={coach} locale={locale} className="mt-1" />
          <div className="mt-auto flex items-end justify-between gap-3 pt-1.5">
            <Marks coach={coach} t={t} />
            <Price coach={coach} t={t} locale={locale} />
          </div>
        </div>
      </div>
      <FavoriteButton coachId={coach.id} initial={favorite} signedIn={signedIn} variant="bare" className="absolute z-10 right-1.5 top-1.5" />
    </article>
  );
}
