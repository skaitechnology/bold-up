"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { ArrowRight, ChevronRight } from "lucide-react";
import { useState } from "react";
import { PlaceIcon } from "@/components/brand/kind-icon";
import { DemoBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { placeHref } from "@/lib/domain";
import { monogram } from "@/lib/explore";
import { formatDistance } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { mediaUrl } from "@/lib/media";

export type HomePlaceTab = "all" | "partners" | "gyms" | "clubs" | "spots" | "shops";

/** A place as the home page shows it. Everything comes from the `venues` table. */
export type HomePlace = {
  id: string;
  slug: string;
  name: string;
  category: string;
  city: string | null;
  distanceKm: number | null;
  /** `venues.partner_status = 'partner'`: an official partner, never a guess. */
  partner: boolean;
  /** `venues.partner_offer`, when the partner has one. */
  offer: string | null;
  /** `venues.brand_initials`: the monogram of the partner's tile. */
  monogram: string | null;
  isDemo: boolean;
  photoPath: string | null;
};

export type HomePlaceGroup = { key: HomePlaceTab; count: number; items: HomePlace[]; href: string };

function PlaceRow({ place }: { place: HomePlace }) {
  const { t, locale } = useI18n();
  const p = t.athlete.home.places;
  const category = t.common.venueCategories[place.category as keyof typeof t.common.venueCategories] ?? place.category;
  return (
    <li>
      <Link href={placeHref(place)} data-tone={place.partner ? "partner" : "listed"} className="press group flex items-center gap-4 py-4" data-testid="home-place">
        {/* a partner carries its monogram on volt; a simple listing stays grey */}
        <span
          aria-hidden
          className={clsx(
            "flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] transition-transform duration-300 ease-spring group-hover:scale-105",
            place.partner ? "bg-volt text-black" : "bg-sand text-muted",
          )}
        >
          {place.partner ? <span className="display text-[17px]">{monogram(place.name, place.monogram)}</span> : <PlaceIcon category={place.category} size={22} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[16px] font-semibold tracking-tight text-ink">{place.name}</span>
            {place.isDemo ? <DemoBadge label={t.common.demo} className="shrink-0" /> : null}
          </span>
          <span className="mt-0.5 block truncate text-[13.5px] text-muted">
            {[category, place.city, place.distanceKm != null ? formatDistance(place.distanceKm, locale) : null].filter(Boolean).join(" · ")}
          </span>
          {place.partner ? (
            <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] font-semibold text-volt">
              {p.partner}
              {place.offer ? <span className="rounded-full bg-volt-soft px-2 py-0.5 text-volt ring-1 ring-inset ring-volt-line">{place.offer}</span> : null}
            </span>
          ) : null}
        </span>
        <ChevronRight size={18} className="shrink-0 text-faint transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </li>
  );
}

/** The partner shown first, with its photo: partners are the places BoldUP recommends. */
function FeaturedPartner({ place }: { place: HomePlace }) {
  const { t, locale } = useI18n();
  const p = t.athlete.home.places;
  const photo = mediaUrl(place.photoPath, "venue-media");
  const category = t.common.venueCategories[place.category as keyof typeof t.common.venueCategories] ?? place.category;
  return (
    <Link
      href={placeHref(place)}
      data-tone="partner"
      data-testid="home-partner"
      className="press group relative isolate flex min-h-[240px] flex-col justify-end overflow-hidden rounded-[28px] bg-sand p-6 md:min-h-[320px] md:p-8"
    >
      {photo ? (
        <img src={photo} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover brightness-[0.55] grayscale transition-transform duration-700 ease-out-soft group-hover:scale-[1.04]" />
      ) : null}
      <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/40 to-transparent" />
      <span className="absolute left-6 top-6 flex items-center gap-2 md:left-8 md:top-8">
        <span className="display flex h-12 w-12 items-center justify-center rounded-[16px] bg-volt text-[15px] text-black">{monogram(place.name, place.monogram)}</span>
        {place.isDemo ? <DemoBadge label={t.common.demo} className="!border-white/40 !text-white/80" /> : null}
      </span>
      <span className="eyebrow text-volt">{p.featured}</span>
      <span className="display mt-2 block text-[28px] text-white md:text-[36px]">{place.name}</span>
      <span className="mt-2 block text-[14px] text-white/75">
        {[category, place.city, place.distanceKm != null ? formatDistance(place.distanceKm, locale) : null].filter(Boolean).join(" · ")}
      </span>
      <span className="mt-4 flex flex-wrap items-center gap-3">
        {place.offer ? <span className="rounded-full bg-volt px-3 py-1 text-[13px] font-bold text-black">{place.offer}</span> : null}
        <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-white">
          {p.viewPlace}
          <ArrowRight size={16} className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
        </span>
      </span>
    </Link>
  );
}

/**
 * « Près de chez vous »: local recommendations, partners first, then gyms, clubs, street
 * workout spots and shops. One list, filtered in place by kind; no wall of cards.
 */
export function HomePlaces({ groups }: { groups: HomePlaceGroup[] }) {
  const { t } = useI18n();
  const p = t.athlete.home.places;
  const shown = groups.filter((group) => group.count > 0);
  const [tab, setTab] = useState<HomePlaceTab>("all");
  const current = shown.find((group) => group.key === tab) ?? shown[0];
  if (!current) return <p className="mt-8 text-[15px] text-muted">{p.empty}</p>;
  const featured = current.key === "all" || current.key === "partners" ? current.items.find((place) => place.partner) : undefined;
  const rows = current.items.filter((place) => place.id !== featured?.id);

  return (
    <div className="mt-7">
      <div className="no-scrollbar -mx-6 flex gap-2 overflow-x-auto px-6 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label={p.filter}>
        {shown.map((group) => (
          <Chip key={group.key} active={group.key === current.key} onClick={() => setTab(group.key)} data-testid={`home-places-${group.key}`}>
            {p.tabs[group.key]}
            <span className={clsx("tabular text-[12px]", group.key === current.key ? "opacity-70" : "text-faint")}>{group.count}</span>
          </Chip>
        ))}
      </div>

      <div key={current.key} className={clsx("mt-6 grid grid-cols-1 gap-x-12 gap-y-6", featured && "lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start")}>
        {featured ? (
          <div className="animate-fade-up min-w-0">
            <FeaturedPartner place={featured} />
          </div>
        ) : null}
        <ul className={clsx("stagger min-w-0 divide-y divide-line border-y border-line", !featured && "md:grid md:grid-cols-2 md:gap-x-12 md:divide-y-0 md:border-y-0 md:[&>li]:min-w-0 md:[&>li]:border-t md:[&>li]:border-line")}>
          {rows.map((place) => (
            <PlaceRow key={place.id} place={place} />
          ))}
        </ul>
      </div>

      <div className="mt-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <p className="max-w-xl text-[12.5px] leading-relaxed text-faint">{p.demoNote}</p>
        <Link href={current.href} className={buttonClass({ variant: "secondary", className: "shrink-0 max-md:w-full" })}>
          {p.seeAll[current.key]}
          <ArrowRight size={17} aria-hidden />
        </Link>
      </div>
    </div>
  );
}
