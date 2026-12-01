"use client";

import { clsx } from "clsx";
import { Globe, Heart, Navigation, Phone, ShieldCheck, Tag, Ticket, X } from "lucide-react";
import type { ReactNode } from "react";
import { EventIcon, PlaceIcon } from "@/components/brand/kind-icon";
import { CoachPortrait } from "@/components/coach/coach-portrait";
import { DemoBadge } from "@/components/ui/badge";
import { Button, buttonClass, ButtonLink } from "@/components/ui/button";
import type { OnlineShop } from "@/lib/demo/partners";
import { placeHref } from "@/lib/domain";
import { directionsHref, monogram } from "@/lib/explore";
import { formatDistance, formatPrice, parisDateKey } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { daysUntil, type CoachCard, type EventCard, type VenueCard } from "@/lib/search";
import { shortDate, type MapCoach, type MapPlace } from "./markers";

export type PreviewItem =
  | { type: "coach"; coach: MapCoach }
  | { type: "place"; place: MapPlace }
  | { type: "event"; event: EventCard }
  /** A partner that only sells online (demonstration data): it has a sheet, but no pin. */
  | { type: "online"; shop: OnlineShop };

export const previewId = (item: PreviewItem) => (item.type === "coach" ? item.coach.id : item.type === "place" ? item.place.id : item.type === "event" ? item.event.id : item.shop.id);
export const previewName = (item: PreviewItem) =>
  item.type === "coach" ? item.coach.displayName : item.type === "place" ? item.place.name : item.type === "event" ? item.event.name : item.shop.name;

/** "Aujourd'hui", "Demain", "J-12"… for an event, from today's Paris date. */
export function useCountdown() {
  const { t } = useI18n();
  const c = t.map.countdown;
  return (event: Pick<EventCard, "startsOn" | "endsOn">, today = parisDateKey(new Date())) => {
    const days = daysUntil(event.startsOn, today);
    if (days < 0) return c.ongoing;
    if (days === 0) return c.today;
    if (days === 1) return c.tomorrow;
    return c.inDays(days);
  };
}

/** Small pill used under the title of a preview. `volt` is for what belongs to a partner or to the coach's availability. */
export function Fact({ volt, children }: { volt?: boolean; children: ReactNode }) {
  return (
    <span
      className={clsx(
        "inline-flex h-7 max-w-full items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold",
        volt ? "bg-volt-soft text-volt ring-1 ring-inset ring-volt-line" : "bg-sand2 text-ink2",
      )}
    >
      {children}
    </span>
  );
}

/** What stands for the thing in a preview: the coach's portrait, a partner's monogram, a place's icon, an event's date. */
export function PreviewVisual({ item, size = 56 }: { item: PreviewItem; size?: number }) {
  const { locale } = useI18n();
  const box = { width: size, height: size };
  if (item.type === "coach") {
    return (
      <span className="shrink-0 rounded-full p-[3px] ring-[2.5px] ring-volt" style={box}>
        <span className="block h-full w-full overflow-hidden rounded-full bg-sand2">
          <CoachPortrait photoPath={item.coach.photoPath} name={item.coach.displayName} className="grayscale" />
        </span>
      </span>
    );
  }
  if (item.type === "event") {
    return (
      <span className="flex shrink-0 flex-col items-center justify-center rounded-[16px] bg-white leading-none text-black" style={box}>
        <span className="stat text-[22px]">{Number(item.event.startsOn.slice(8))}</span>
        <span className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.08em]">{shortDate(item.event.startsOn, locale).replace(/^\d+\s*/, "").replace(".", "")}</span>
      </span>
    );
  }
  if (item.type === "online" || item.place.partner) {
    const letters = item.type === "online" ? item.shop.initials : monogram(item.place.name, item.place.brandInitials);
    return (
      <span className="wordmark flex shrink-0 items-center justify-center rounded-[16px] bg-volt text-black" style={{ ...box, fontSize: letters.length > 2 ? size * 0.3 : size * 0.38 }}>
        {letters}
      </span>
    );
  }
  return (
    <span className="flex shrink-0 items-center justify-center rounded-[16px] bg-sand2 text-ink3" style={box}>
      <PlaceIcon category={item.place.category} size={Math.round(size * 0.42)} />
    </span>
  );
}

/** The essentials of a pin: what it is, its name, where it is, and the two or three facts that help decide. */
export function PreviewEssentials({ item, today, titleId, className }: { item: PreviewItem; today?: string; titleId?: string; className?: string }) {
  const { t, locale } = useI18n();
  const m = t.map.sheet;
  const countdown = useCountdown();
  const name = previewName(item);
  const city = item.type === "coach" ? item.coach.city : item.type === "place" ? item.place.city : item.type === "event" ? item.event.city : null;
  const distance = item.type === "coach" ? item.coach.distanceKm : item.type === "place" ? item.place.distanceKm : item.type === "event" ? item.event.distanceKm : null;
  const partner = item.type === "online" || (item.type === "place" && item.place.partner);
  // online shops only exist as demonstration data
  const isDemo = item.type === "coach" ? item.coach.isDemo : item.type === "place" ? item.place.isDemo : item.type === "event" ? item.event.isDemo : true;

  const eyebrow =
    item.type === "coach"
      ? item.coach.sports
          .slice(0, 2)
          .map((sport) => localizedName(sport, locale))
          .join(" · ") || t.map.kind.coach
      : item.type === "place"
        ? t.common.venueCategories[item.place.category]
        : item.type === "event"
          ? t.events.kinds[item.event.kind]
          : t.map.kind.online;

  return (
    <div className={className}>
      <div className="flex items-center gap-3.5">
        <PreviewVisual item={item} />
        <div className="min-w-0 flex-1">
          <p className={clsx("eyebrow flex items-center gap-1.5 truncate !text-[10.5px] !tracking-[0.12em]", partner ? "text-volt" : "text-muted")}>
            {partner ? <span className="shrink-0">{t.map.discover.partner} ·</span> : null}
            {item.type === "event" ? <EventIcon kind={item.event.kind} size={12} /> : null}
            <span className="truncate">{eyebrow}</span>
          </p>
          <h2 id={titleId} className="display mt-1.5 flex items-center gap-1.5 text-[20px] leading-[1.08] text-ink">
            <span className="line-clamp-2 min-w-0">{name}</span>
            {item.type === "coach" ? <ShieldCheck size={16} className="shrink-0 text-volt" aria-label={t.common.verified} /> : null}
          </h2>
          <p className="mt-1.5 flex items-center gap-1.5 truncate text-[13px] text-muted">
            {item.type === "online" ? (
              <>
                <Globe size={13} aria-hidden className="shrink-0" />
                {t.map.online.noAddress}
              </>
            ) : (
              [city, distance != null ? formatDistance(distance, locale) : null].filter(Boolean).join(" · ")
            )}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {item.type === "coach" ? (
          <>
            {item.coach.acceptingBookings === true ? (
              <Fact volt>
                <span className="h-1.5 w-1.5 rounded-full bg-volt" aria-hidden />
                {m.accepting}
              </Fact>
            ) : null}
            <Fact>
              {item.coach.minPriceCents != null && !item.coach.pricesHidden ? (
                <>
                  {m.priceFrom} <span className="tabular text-ink">{formatPrice(item.coach.minPriceCents, locale)}</span>
                </>
              ) : (
                m.priceOnRequest
              )}
            </Fact>
            {/* shown only once an administrator has approved the coach's SAP document */}
            {item.coach.sapApproved === true ? <Fact>{m.taxCredit}</Fact> : null}
          </>
        ) : item.type === "place" ? (
          <>
            {partner && item.place.partnerOffer ? (
              <Fact volt>
                <Tag size={12} aria-hidden className="shrink-0" />
                <span className="truncate">{item.place.partnerOffer}</span>
              </Fact>
            ) : null}
            {item.place.isFree ? <Fact>{m.free}</Fact> : null}
            {item.place.alwaysOpen ? <Fact>{m.alwaysOpen}</Fact> : null}
            {item.place.category === "street_workout" ? <Fact>{m.outdoor}</Fact> : null}
          </>
        ) : item.type === "online" ? (
          <Fact volt>
            <Tag size={12} aria-hidden className="shrink-0" />
            <span className="truncate">{item.shop.offer[locale]}</span>
          </Fact>
        ) : (
          <>
            <Fact>{countdown(item.event, today)}</Fact>
            {item.event.isFree ? (
              <Fact>{m.freeEntry}</Fact>
            ) : item.event.priceFromCents != null ? (
              <Fact>
                {m.priceFrom} <span className="tabular text-ink">{formatPrice(item.event.priceFromCents, locale)}</span>
              </Fact>
            ) : null}
          </>
        )}
        {isDemo ? <DemoBadge label={t.common.demo} /> : null}
      </div>
    </div>
  );
}

const iconButton = "press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line2 text-ink hover:border-ink hover:bg-sand";

/**
 * What can be done from a preview. One volt action (book a coach, open a place or an
 * event), the rest in outline. A route is only offered to a public address: never to a coach.
 */
export function PreviewActions({
  item,
  favorite,
  offer,
  className,
}: {
  item: PreviewItem;
  /** Shown for coaches when the visitor is signed in. */
  favorite?: { active: boolean; pending?: boolean; toggle: () => void } | null;
  /** For an online shop: shows or hides its (demonstration) code. */
  offer?: { open: boolean; toggle: () => void } | null;
  className?: string;
}) {
  const { t } = useI18n();
  const m = t.map.sheet;
  const row = clsx("flex items-center gap-2", className);

  if (item.type === "online") {
    return (
      <div className={row}>
        <Button variant={offer?.open ? "secondary" : "primary"} icon={offer?.open ? undefined : Ticket} onClick={offer?.toggle} aria-expanded={Boolean(offer?.open)} className="min-w-0 flex-1 !px-3">
          {offer?.open ? m.offerHide : m.offerActivate}
        </Button>
      </div>
    );
  }

  if (item.type === "coach") {
    return (
      <div className={row}>
        <ButtonLink href={`/coach/${item.coach.slug}?reserver=1`} variant="primary" className="min-w-0 flex-1 !px-3">
          {m.book}
        </ButtonLink>
        <ButtonLink href={`/coach/${item.coach.slug}`} variant="secondary" className="min-w-0 flex-1 !px-3">
          {m.viewProfile}
        </ButtonLink>
        {favorite ? (
          <button
            type="button"
            onClick={favorite.toggle}
            disabled={favorite.pending}
            aria-pressed={favorite.active}
            aria-label={favorite.active ? m.favoriteRemove : m.favoriteAdd}
            title={favorite.active ? m.favoriteRemove : m.favoriteAdd}
            className={clsx(iconButton, favorite.active && "!border-volt !text-volt")}
            data-testid="map-favorite"
          >
            <Heart size={18} aria-hidden className={clsx("transition-transform duration-300 ease-spring", favorite.active && "scale-110 fill-volt")} />
          </button>
        ) : null}
      </div>
    );
  }

  const target = item.type === "place" ? item.place : item.event;
  const phone = item.type === "place" ? item.place.phone : null;
  return (
    <div className={row}>
      <ButtonLink href={item.type === "place" ? placeHref(item.place) : `/evenement/${item.event.slug}`} variant="primary" className="min-w-0 flex-1 !px-3">
        {item.type === "place" ? m.viewPlace : m.viewEvent}
      </ButtonLink>
      <a href={directionsHref(target)} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: "secondary", className: "min-w-0 flex-1 !px-3" })}>
        <Navigation size={16} aria-hidden />
        {m.directions}
      </a>
      {phone ? (
        <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} aria-label={m.call} title={m.call} className={iconButton}>
          <Phone size={17} aria-hidden />
        </a>
      ) : null}
    </div>
  );
}

/**
 * The compact card that opens on a pin of a section map (home, coach search): the
 * essentials and the actions, without leaving the map. The map page itself uses the
 * expandable `MapSheet`, built from the same pieces.
 */
export function MapPreview({ item, onClose, className }: { item: PreviewItem; onClose: () => void; className?: string }) {
  const { t } = useI18n();
  return (
    <div key={previewId(item)} data-testid="map-preview" className={clsx("animate-pop relative rounded-[26px] bg-paper p-4 ring-1 ring-line2", className)}>
      <button
        type="button"
        onClick={onClose}
        aria-label={t.map.sheet.close}
        className="press absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-sand2 text-ink2 hover:text-ink"
      >
        <X size={15} aria-hidden />
      </button>
      <PreviewEssentials item={item} className="pr-8" />
      <PreviewActions item={item} className="mt-3.5" />
    </div>
  );
}

/** Finds what a pin id stands for among the things shown on a map. */
export function findPreview(id: string | null, input: { coaches?: CoachCard[]; venues?: VenueCard[]; events?: EventCard[] }): PreviewItem | null {
  if (!id) return null;
  const coach = input.coaches?.find((item) => item.id === id);
  if (coach) return { type: "coach", coach };
  const place = input.venues?.find((item) => item.id === id);
  if (place) return { type: "place", place };
  const event = input.events?.find((item) => item.id === id);
  return event ? { type: "event", event } : null;
}
