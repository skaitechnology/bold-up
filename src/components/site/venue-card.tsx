import Link from "next/link";
import { clsx } from "clsx";
import { ArrowUpRight, MapPin } from "lucide-react";
import { PlaceIcon } from "@/components/brand/kind-icon";
import type { PartnerExtra } from "@/components/places/partners";
import { PlaceTile } from "@/components/places/place-bits";
import { DemoBadge, PartnerBadge } from "@/components/ui/badge";
import { placeHref } from "@/lib/domain";
import { formatDistance } from "@/lib/format";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { mediaUrl } from "@/lib/media";
import type { VenueCard as Venue } from "@/lib/search";

/**
 * A gym, a studio or a shop in the "Salles" listing. An official partner and a public
 * listing never look alike:
 *  - a partner is a full card: its photo in black and white, its monogram on volt, the
 *    « Partenaire BoldUP » label and its offer;
 *  - any other place is one sober line that says it is a public listing.
 */
export function VenueCard({ venue, t, locale, partner }: { venue: Venue; t: Dictionary; locale: Locale; partner?: PartnerExtra }) {
  const p = t.places.partner;
  const where = (
    <p className="mt-2 flex items-center gap-1.5 text-[13.5px] text-muted">
      <MapPin size={13} aria-hidden className="shrink-0 text-faint" />
      <span className="truncate">
        {venue.city}
        {venue.distanceKm != null ? ` · ${formatDistance(venue.distanceKm, locale)}` : ""}
      </span>
    </p>
  );
  const link = (className: string) => (
    <Link href={placeHref(venue)} className={clsx("outline-none after:absolute after:inset-0 focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-volt", className)}>
      {venue.name}
    </Link>
  );

  if (venue.partner) {
    const photo = mediaUrl(venue.photoPath, "venue-media");
    return (
      <article data-tone="partner" data-partner="true" className="hover-lift group relative flex h-full flex-col overflow-hidden rounded-[24px] border border-volt-line bg-paper" data-testid="venue-card">
        <div className="relative aspect-[16/9] overflow-hidden bg-sand">
          {photo ? (
            <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover brightness-[0.8] grayscale transition-transform duration-700 ease-out-soft group-hover:scale-[1.04]" />
          ) : (
            <span aria-hidden className="flex h-full w-full items-center justify-center text-white/10">
              <PlaceIcon category={venue.category} size={96} />
            </span>
          )}
          <PartnerBadge label={p.badge} size="sm" className="absolute left-4 top-4" />
        </div>
        <div className="relative flex flex-1 flex-col px-5 pb-5">
          <PlaceTile category={venue.category} name={venue.name} partner initials={partner?.initials} size="lg" className="-mt-9 ring-[5px] ring-paper" />
          <p className="eyebrow mt-4 flex flex-wrap items-center gap-2 text-muted">
            {t.common.venueCategories[venue.category]}
            {venue.isDemo ? <DemoBadge label={t.common.demo} className="!tracking-[0.08em]" /> : null}
          </p>
          <h3 className="display mt-2 text-[22px] leading-[1.08] text-ink">{link("after:rounded-[24px]")}</h3>
          {where}
          {partner?.offer ? (
            <p className="mt-4 inline-flex max-w-full items-center self-start rounded-full bg-volt-soft px-3 py-1.5 text-[12.5px] font-semibold text-volt ring-1 ring-inset ring-volt-line">
              <span className="truncate">{partner.offer}</span>
            </p>
          ) : null}
        </div>
      </article>
    );
  }

  return (
    <article data-tone="listed" className="group relative flex items-center gap-4 py-4" data-testid="venue-card">
      <PlaceTile category={venue.category} name={venue.name} />
      <div className="min-w-0 flex-1">
        <p className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1 text-faint">
          {t.common.venueCategories[venue.category]}
          <span className="before:mr-2 before:content-['·']">{venue.claimed ? p.claimed : p.listed}</span>
          {venue.isDemo ? <DemoBadge label={t.common.demo} className="!tracking-[0.08em]" /> : null}
        </p>
        <h3 className="mt-1.5 truncate font-display text-[17px] font-bold tracking-[-0.015em] text-ink">{link("focus-visible:after:rounded-2xl")}</h3>
        {where}
      </div>
      <ArrowUpRight size={18} aria-hidden className="shrink-0 text-faint transition-[color,translate] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
    </article>
  );
}
