import Link from "next/link";
import { clsx } from "clsx";
import { ArrowUpRight, MapPin } from "lucide-react";
import { SportIcon } from "@/components/brand/sport-icon";
import { RatingLine } from "@/components/reviews/stars";
import { DemoBadge, PartnerBadge } from "@/components/ui/badge";
import { placeHref } from "@/lib/domain";
import { formatDistance } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import type { VenueCard } from "@/lib/search";
import { splitFacilities, SPOT_EQUIPMENT } from "./params";
import type { PartnerExtra } from "./partners";
import { FeaturePills, PlaceTile, SportPill, sportsOf, type SportLite } from "./place-bits";

/**
 * A club, a street workout spot, a gym or a shop in a list.
 *
 * `layout="row"` (listings): one line between two hairlines, the tile on the left.
 * `layout="card"` (the default, for small grids such as "other places nearby"): a hairline card.
 *
 * A partner shows its monogram on volt, the « Partenaire BoldUP » label and its offer; any
 * other place keeps the grey icon of its category. Pass `partner` (see `listPartnerExtras`)
 * for the monogram and the offer.
 */
export function PlaceCard({
  place,
  sports,
  t,
  locale,
  compact,
  partner,
  layout = "card",
}: {
  place: VenueCard;
  sports: readonly SportLite[];
  t: Dictionary;
  locale: Locale;
  compact?: boolean;
  partner?: PartnerExtra;
  layout?: "card" | "row";
}) {
  const isSpot = place.category === "street_workout";
  const placeSports = sportsOf(place.sports, sports);
  const { known, other } = splitFacilities(place.facilities);
  // apparatus first: it is what a visitor looks for on a spot
  const equipment = [...known.filter((item) => (SPOT_EQUIPMENT as readonly string[]).includes(item)), ...known.filter((item) => !(SPOT_EQUIPMENT as readonly string[]).includes(item))];
  const row = layout === "row";
  const max = compact ? 2 : 3;

  const facts = [
    t.common.venueCategories[place.category],
    isSpot && place.isFree ? t.places.spots.free : null,
    isSpot && place.alwaysOpen ? t.places.spots.alwaysOpen : null,
  ].filter(Boolean);

  const pills = isSpot ? (
    <FeaturePills features={equipment} t={t} max={max} />
  ) : placeSports.length ? (
    <>
      {placeSports.slice(0, max).map((sport) => (
        <SportPill key={sport.slug} sport={sport} locale={locale} />
      ))}
      {placeSports.length > max ? <span className="inline-flex h-6 items-center px-1 text-[11.5px] font-semibold text-faint">{t.places.list.more(placeSports.length - max)}</span> : null}
    </>
  ) : other.length ? (
    <FeaturePills features={other} t={t} max={max} />
  ) : null;

  return (
    <article
      data-kind={place.category}
      data-partner={place.partner ? "true" : undefined}
      className={clsx(
        "group relative",
        row ? "flex items-start gap-4 py-5 md:items-center md:gap-5" : "hover-lift flex h-full flex-col rounded-[24px] border bg-paper p-5",
        !row && (place.partner ? "border-volt-line" : "border-line"),
        compact && "w-[280px] shrink-0 snap-start",
      )}
    >
      <div className={clsx(!row && "flex items-start justify-between gap-3")}>
        <PlaceTile
          category={place.category}
          name={place.name}
          partner={place.partner}
          initials={partner?.initials}
          // a club is told apart by what is practised there
          icon={place.category === "club" && placeSports[0] ? <SportIcon icon={placeSports[0].icon} size={22} /> : undefined}
          className="transition-transform duration-300 ease-out-soft group-hover:-translate-y-0.5"
        />
        {!row && place.partner ? <PartnerBadge label={t.places.partner.badge} size="sm" /> : null}
      </div>

      <div className={clsx("min-w-0 flex-1", !row && "mt-5 flex flex-col")}>
        {row && place.partner ? <PartnerBadge label={t.places.partner.badge} size="sm" className="mb-2" /> : null}
        <p className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
          {facts.map((fact, index) => (
            <span key={fact} className={clsx(index > 0 && "before:mr-2 before:text-faint before:content-['·']")}>
              {fact}
            </span>
          ))}
          {place.isDemo ? <DemoBadge label={t.common.demo} className="!tracking-[0.08em]" /> : null}
        </p>
        <h3 className={clsx("display mt-2 leading-[1.1] text-ink", row ? "text-[18.5px] md:text-[22px]" : "text-[20px]")}>
          <Link
            href={placeHref(place)}
            className={clsx("outline-none after:absolute after:inset-0 focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-volt", row ? "focus-visible:after:rounded-2xl" : "after:rounded-[24px]")}
            data-testid="place-card"
            data-kind={place.category}
          >
            {place.name}
          </Link>
        </h3>
        <p className="mt-2 flex items-center gap-1.5 text-[13.5px] text-muted">
          <MapPin size={13} aria-hidden className="shrink-0 text-faint" />
          <span className="truncate">
            {place.city}
            {place.distanceKm != null ? ` · ${formatDistance(place.distanceKm, locale)}` : ""}
          </span>
        </p>
        {isSpot ? (
          <p className="mt-2">
            {place.rating ? <RatingLine rating={place.rating} t={t} locale={locale} /> : <span className="text-[13px] text-faint">{t.reviews.noneShort}</span>}
          </p>
        ) : null}
        {place.partner && partner?.offer ? (
          <p className="mt-3 inline-flex max-w-full items-center self-start rounded-full bg-volt-soft px-3 py-1.5 text-[12.5px] font-semibold text-volt ring-1 ring-inset ring-volt-line">
            <span className="truncate">{partner.offer}</span>
          </p>
        ) : null}
        {pills ? <div className={clsx("flex flex-wrap items-center gap-1.5", row ? "mt-3" : "mt-auto pt-4")}>{pills}</div> : null}
      </div>

      <span
        aria-hidden
        className={clsx(
          "h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line2 text-ink transition-[background-color,border-color,color] duration-300 ease-out-soft group-hover:border-volt group-hover:bg-volt group-hover:text-black",
          row ? "hidden md:flex" : "absolute bottom-5 right-5 hidden",
        )}
      >
        <ArrowUpRight size={17} />
      </span>
    </article>
  );
}
