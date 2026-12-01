"use client";

import { clsx } from "clsx";
import { CalendarDays, Clock, Globe, MapPin, Phone, Signal, Ticket, X } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { EventIcon, PlaceIcon } from "@/components/brand/kind-icon";
import { CoachPortrait } from "@/components/coach/coach-portrait";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { demoCodeMatrix, demoOfferCode, type OnlineShop } from "@/lib/demo/partners";
import { isPlaceFeature } from "@/lib/domain";
import { monogram } from "@/lib/explore";
import { formatDateKey, formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { mediaUrl } from "@/lib/media";
import type { EventCard } from "@/lib/search";
import { useMediaQuery } from "@/lib/use-media-query";
import { PreviewActions, PreviewEssentials, previewId, type PreviewItem } from "./map-preview";
import type { MapCoach, MapPlace } from "./markers";
import { expandProgress, measureSnaps, releaseVelocity, resolveSnap, rubberBand, type SheetSnap, type SnapHeights } from "./sheet-snap";

// ---------------------------------------------------------------- the full card, by kind

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-5">
      <h3 className="eyebrow text-faint">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function InfoRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3.5 py-2.5">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink3">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] text-faint">{label}</p>
        <div className="mt-0.5 break-words text-[14.5px] leading-snug text-ink2">{children}</div>
      </div>
    </div>
  );
}

const Tags = ({ items }: { items: string[] }) => (
  <ul className="flex flex-wrap gap-1.5">
    {items.map((item) => (
      <li key={item} className="inline-flex h-8 items-center rounded-full border border-line2 px-3 text-[13px] text-ink2">
        {item}
      </li>
    ))}
  </ul>
);

const Note = ({ children }: { children: ReactNode }) => <p className="border-t border-line pt-4 text-[12.5px] leading-snug text-faint">{children}</p>;

/**
 * A partner's offer. The code a member would show at the till is a demonstration: no
 * redemption system is connected, so the block is labelled and says so.
 * Opens on its own button, or is driven from outside (`open` / `onToggle`).
 */
function OfferCard({ offer, seed, open, onToggle }: { offer: string; seed: string; open?: boolean; onToggle?: () => void }) {
  const { t } = useI18n();
  const m = t.map.sheet;
  const [own, setOwn] = useState(false);
  const shown = open ?? own;
  const toggle = onToggle ?? (() => setOwn((value) => !value));
  const matrix = useMemo(() => demoCodeMatrix(seed), [seed]);
  return (
    <div className="rounded-[22px] bg-volt-soft p-4 ring-1 ring-inset ring-volt-line" data-testid="map-offer">
      <div className="flex items-center justify-between gap-2">
        <p className="eyebrow text-volt">{m.offerTitle}</p>
        <DemoBadge label={t.common.demo} className="!border-volt-line !text-volt" />
      </div>
      <p className="display mt-2.5 text-[24px] leading-[1.05] text-ink">{offer}</p>
      <p className="mt-2 text-[13px] leading-snug text-muted">{m.offerText}</p>
      {shown ? (
        <div className="animate-fade-up mt-4 flex items-center gap-4 rounded-[18px] bg-black p-3.5" data-testid="map-offer-code">
          <svg viewBox="0 0 21 21" className="h-[84px] w-[84px] shrink-0 rounded-[10px] bg-white p-1.5 text-black" shapeRendering="crispEdges" aria-hidden>
            {matrix.flatMap((cells, y) => cells.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="currentColor" /> : null)))}
          </svg>
          <div className="min-w-0">
            <p className="stat text-[21px] text-volt">{demoOfferCode(seed)}</p>
            <p className="mt-2 text-[13px] font-medium leading-snug text-ink2">{m.offerCode}</p>
            <p className="text-[12.5px] text-muted">{m.offerValid}</p>
          </div>
        </div>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* driven from outside: the button is the sheet's own action, not repeated here */}
        {onToggle ? null : (
          <Button variant={shown ? "secondary" : "inverse"} size="sm" icon={shown ? undefined : Ticket} onClick={toggle} aria-expanded={shown}>
            {shown ? m.offerHide : m.offerActivate}
          </Button>
        )}
        <p className="min-w-0 flex-1 basis-40 text-[12px] leading-snug text-faint">{m.offerDemo}</p>
      </div>
    </div>
  );
}

/** A partner shop that only sells online: demonstration data, so it says so, and it has no address to show. */
function OnlineDetails({ shop, offerOpen, onOffer }: { shop: OnlineShop; offerOpen: boolean; onOffer: () => void }) {
  const { t, locale } = useI18n();
  return (
    <>
      <div className="pb-5">
        <OfferCard offer={shop.offer[locale]} seed={shop.id} open={offerOpen} onToggle={onOffer} />
      </div>
      <Section title={t.map.sheet.about}>
        <p className="text-[14.5px] leading-relaxed text-ink2">{shop.tagline[locale]}</p>
        <p className="mt-2 text-[13.5px] leading-snug text-muted">{t.map.online.text}</p>
      </Section>
      <Note>{t.map.online.demo}</Note>
    </>
  );
}

function PlaceDetails({ place, sportName }: { place: MapPlace; sportName: (slug: string) => string }) {
  const { t } = useI18n();
  const m = t.map.sheet;
  const photo = mediaUrl(place.photoPath, "venue-media");
  const address = [place.address, [place.postalCode, place.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const facilities = place.facilities.map((key) => (isPlaceFeature(key) ? t.places.features[key] : key));
  const site = place.website?.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return (
    <>
      <div className={clsx("space-y-3", (photo || place.partner) && "pb-5")}>
        {photo ? (
          <div className="h-40 overflow-hidden rounded-[22px] bg-sand">
            <img src={photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover brightness-75 grayscale" />
          </div>
        ) : place.partner ? (
          <div className="bg-night relative flex h-28 items-end overflow-hidden rounded-[22px] p-4 ring-1 ring-inset ring-line">
            <span aria-hidden className="wordmark absolute -right-1 -top-3 text-[104px] leading-none text-volt/15">
              {monogram(place.name, place.brandInitials)}
            </span>
            <span className="flex items-center gap-2 text-[13px] font-semibold text-ink2">
              <PlaceIcon category={place.category} size={16} />
              {t.common.venueCategories[place.category]}
            </span>
          </div>
        ) : null}
        {place.partner && place.partnerOffer ? <OfferCard key={place.id} offer={place.partnerOffer} seed={place.slug} /> : null}
      </div>

      {place.description ? (
        <Section title={m.about}>
          <p className="text-[14.5px] leading-relaxed text-ink2">{place.description}</p>
        </Section>
      ) : null}

      {place.openingHours || address || place.phone || site ? (
        <div className="border-t border-line py-2.5">
          {place.openingHours ? (
            <InfoRow icon={<Clock size={16} aria-hidden />} label={m.hours}>
              {place.openingHours}
            </InfoRow>
          ) : null}
          {address ? (
            <InfoRow icon={<MapPin size={16} aria-hidden />} label={m.address}>
              {address}
            </InfoRow>
          ) : null}
          {place.phone ? (
            <InfoRow icon={<Phone size={16} aria-hidden />} label={m.phone}>
              <a href={`tel:${place.phone.replace(/[^\d+]/g, "")}`} className="tabular underline decoration-line2 underline-offset-4 hover:text-ink">
                {place.phone}
              </a>
            </InfoRow>
          ) : null}
          {site && place.website ? (
            <InfoRow icon={<Globe size={16} aria-hidden />} label={m.website}>
              <a href={place.website} target="_blank" rel="noopener noreferrer nofollow" className="underline decoration-line2 underline-offset-4 hover:text-ink">
                {site}
              </a>
            </InfoRow>
          ) : null}
        </div>
      ) : null}

      {place.sports.length ? (
        <Section title={m.sports}>
          <Tags items={place.sports.map(sportName)} />
        </Section>
      ) : null}
      {facilities.length ? (
        <Section title={m.facilities}>
          <Tags items={facilities} />
        </Section>
      ) : null}

      <Note>
        {[place.partner ? null : m.listedHint, place.isDemo ? m.demoPlace : null, place.source === "osm" ? m.sourceOsm : null].filter(Boolean).join(" ") ||
          m.partner}
      </Note>
    </>
  );
}

function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="min-w-0 px-3 first:pl-0 last:pr-0">
      <p className="stat truncate text-[24px] text-ink">{value}</p>
      <p className="mt-1.5 truncate text-[11.5px] text-muted">{label}</p>
    </div>
  );
}

function CoachDetails({ coach }: { coach: MapCoach }) {
  const { t, locale } = useI18n();
  const m = t.map.sheet;
  const where = [
    coach.atHome ? t.common.locations.home : null,
    coach.atGym ? t.common.locations.gym : null,
    coach.outdoor ? t.common.locations.outdoor : null,
    coach.online ? t.common.locations.online : null,
    coach.atCompany ? m.atCompany : null,
  ].filter((value): value is string => Boolean(value));
  const priced = coach.minPriceCents != null && !coach.pricesHidden;
  return (
    <>
      {coach.photoPath ? (
        <div className="mb-5 h-44 overflow-hidden rounded-[22px] bg-sand">
          <CoachPortrait photoPath={coach.photoPath} name={coach.displayName} className="grayscale" />
        </div>
      ) : null}

      <div className="grid grid-cols-3 divide-x divide-line pb-5">
        <Stat value={priced ? formatPrice(coach.minPriceCents!, locale) : "—"} label={priced ? `${m.priceFrom}, ${m.perSession}` : m.priceOnRequest} />
        <Stat value={coach.yearsExperience != null ? m.years(coach.yearsExperience) : "—"} label={m.experience} />
        <Stat value={coach.serviceRadiusKm != null ? `${coach.serviceRadiusKm} km` : "—"} label={m.radius} />
      </div>

      {coach.acceptingBookings != null ? (
        <p className={clsx("flex items-center gap-2.5 border-t border-line py-4 text-[14px] font-medium", coach.acceptingBookings ? "text-volt" : "text-muted")}>
          <Signal size={16} aria-hidden />
          {coach.acceptingBookings ? m.accepting : m.notAccepting}
        </p>
      ) : null}

      {coach.bio || coach.headline ? (
        <Section title={m.about}>
          <p className="text-[15px] font-medium leading-snug text-ink">{coach.headline}</p>
          {coach.bio ? <p className="mt-2 line-clamp-6 whitespace-pre-line text-[14.5px] leading-relaxed text-ink2">{coach.bio}</p> : null}
        </Section>
      ) : null}

      {where.length ? (
        <Section title={m.sessions}>
          <Tags items={where} />
        </Section>
      ) : null}

      {coach.weekdays.length ? (
        <Section title={m.days}>
          <ul className="flex gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const on = coach.weekdays.includes(day);
              return (
                <li
                  key={day}
                  aria-label={`${m.weekdayName(day)}${on ? "" : ` : ${m.dayOff}`}`}
                  className={clsx("flex h-9 w-9 items-center justify-center rounded-full text-[12.5px] font-bold", on ? "bg-volt-soft text-volt ring-1 ring-inset ring-volt-line" : "bg-sand text-faint")}
                >
                  <span aria-hidden>{m.weekday(day)}</span>
                </li>
              );
            })}
          </ul>
        </Section>
      ) : null}

      <Section title={m.area}>
        {/* a coach may hide how far they travel: the town alone is shown then */}
        <p className="text-[14.5px] text-ink2">
          {coach.serviceRadiusKm == null ? (coach.city ?? "—") : coach.city ? m.areaValue(coach.city, coach.serviceRadiusKm) : `${coach.serviceRadiusKm} km`}
        </p>
        <p className="mt-1.5 text-[12.5px] leading-snug text-faint">{m.approx}</p>
      </Section>

      {coach.isDemo ? <Note>{m.demoCoach}</Note> : null}
    </>
  );
}

function EventDetails({ event }: { event: EventCard }) {
  const { t, locale } = useI18n();
  const m = t.map.sheet;
  const year = event.startsOn.slice(0, 4);
  const monthName = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", { month: "long", timeZone: "UTC" }).format(new Date(`${event.startsOn}T12:00:00Z`));
  return (
    <>
      <div className="bg-night relative mb-5 flex h-32 items-end justify-between overflow-hidden rounded-[22px] p-4 ring-1 ring-inset ring-line">
        <div>
          <p className="stat text-[56px] text-ink">{Number(event.startsOn.slice(8))}</p>
          <p className="eyebrow mt-1.5 text-volt">
            {monthName} {year}
          </p>
        </div>
        <span className="text-white/15" aria-hidden>
          <EventIcon kind={event.kind} size={72} />
        </span>
      </div>

      {event.summary ? <p className="pb-5 text-[15px] leading-relaxed text-ink2">{event.summary}</p> : null}

      <div className="border-t border-line py-2.5">
        <InfoRow icon={<CalendarDays size={16} aria-hidden />} label={m.when}>
          <span className="capitalize-first inline-block">{formatDateKey(event.startsOn, locale)}</span>
          {event.endsOn && event.endsOn !== event.startsOn ? ` ${m.until(formatDateKey(event.endsOn, locale, "short"))}` : ""}
          {event.startTime ? ` · ${event.startTime.replace(":", locale === "fr" ? " h " : ":")}` : ""}
        </InfoRow>
        {event.placeName || event.city ? (
          <InfoRow icon={<MapPin size={16} aria-hidden />} label={m.where}>
            {[event.placeName, event.city].filter(Boolean).join(", ")}
          </InfoRow>
        ) : null}
        <InfoRow icon={<Signal size={16} aria-hidden />} label={m.level}>
          {t.events.levels[event.level]}
        </InfoRow>
        {event.isFree || event.priceFromCents != null ? (
          <InfoRow icon={<Ticket size={16} aria-hidden />} label={m.price}>
            {event.isFree ? m.freeEntry : `${m.priceFrom} ${formatPrice(event.priceFromCents!, locale)}`}
          </InfoRow>
        ) : null}
      </div>

      {event.formats.length ? (
        <Section title={m.formats}>
          <Tags items={event.formats} />
        </Section>
      ) : null}

      {event.isDemo ? <Note>{m.demoEvent}</Note> : null}
    </>
  );
}

// ---------------------------------------------------------------- the sheet

type Props = {
  item: PreviewItem;
  /** False while the sheet plays its exit; `onExited` then tells the parent to unmount it. */
  open: boolean;
  onClose: () => void;
  onExited?: () => void;
  /** Tells the parent how much of the map the sheet covers, so the camera can keep the pin clear. */
  onSnap?: (snap: SheetSnap) => void;
  /** Today in Paris, YYYY-MM-DD. */
  today?: string;
  /** Localised name of a discipline, from its slug. */
  sportName?: (slug: string) => string;
  /** For coaches, when the visitor is signed in. */
  favorite?: { active: boolean; pending?: boolean; toggle: () => void } | null;
};

/**
 * What opens when a pin is selected on the map page.
 *
 * On a phone it is a bottom sheet: it comes up at a peek height with the essentials and
 * the actions, leaving the map free above it; dragging the handle up (or tapping it)
 * expands it to the full card; dragging down collapses, then closes it. The finger is
 * followed directly, a flick is enough, and a drag can interrupt a movement in progress.
 * From tablet width up it is a side panel that shows the full card at once.
 * Escape closes it. It never takes the visitor away from the map on its own.
 */
export function MapSheet({ item, open, onClose, onExited, onSnap, today, sportName = (slug) => slug, favorite }: Props) {
  const { t } = useI18n();
  const m = t.map.sheet;
  const desktop = useMediaQuery("(min-width: 768px)");
  const titleId = useId();
  const id = previewId(item);

  const rootRef = useRef<HTMLElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const peekRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const heights = useRef<SnapHeights>({ peek: 0, full: 0 });
  const visible = useRef(0);
  const draggedAt = useRef(0);
  const [snap, setSnap] = useState<"peek" | "full">("peek");
  /** An online shop's code, shown from the action under its name. */
  const [offerOpen, setOfferOpen] = useState(false);

  // another pin was chosen: back to the peek (derived during render, no effect needed)
  const [seenId, setSeenId] = useState(id);
  if (id !== seenId) {
    setSeenId(id);
    setSnap("peek");
    setOfferOpen(false);
  }
  const toggleOffer = () => {
    // the code is in the full card: open it along with the code
    if (!offerOpen) setSnap("full");
    setOfferOpen((value) => !value);
  };

  const live = useRef({ open, snap, onClose, onExited });
  useEffect(() => {
    live.current = { open, snap, onClose, onExited };
  });

  /** Shows `height` pixels of the sheet (a transform), and dims the map as it grows past the peek. */
  const show = useCallback((height: number) => {
    const root = rootRef.current;
    if (!root) return;
    visible.current = height;
    root.style.transform = `translate3d(0, ${Math.round(heights.current.full - height)}px, 0)`;
    if (scrimRef.current) scrimRef.current.style.opacity = String(expandProgress(height, heights.current));
  }, []);

  const measure = useCallback(() => {
    const root = rootRef.current;
    const container = root?.offsetParent;
    if (!root || !container || !peekRef.current || !contentRef.current) return;
    heights.current = measureSnaps({
      container: container.clientHeight,
      peekBlock: peekRef.current.offsetHeight,
      content: contentRef.current.offsetHeight,
      // on a very short screen the full card may take all the height there is
      topGap: container.clientHeight < 480 ? 8 : 56,
    });
    root.style.height = `${heights.current.full}px`;
  }, []);

  /** Closes the sheet. If the focus was inside it, it goes back to the pin, not to nowhere. */
  const close = useCallback(() => {
    if (rootRef.current?.contains(document.activeElement)) document.querySelector<HTMLElement>('.bu-pin[data-active="true"]')?.focus({ preventScroll: true });
    live.current.onClose();
  }, []);

  /** Lets go of the sheet: it settles on the nearest rest, or closes. */
  const release = useCallback(
    (velocity: number) => {
      const target = resolveSnap(visible.current, velocity, heights.current);
      if (target === "closed") {
        close();
        return;
      }
      setSnap(target);
      show(heights.current[target]);
    },
    [show, close],
  );

  // ---- rest position: follows open / snap / the content shown
  useEffect(() => {
    measure();
    show(open ? heights.current[snap] : 0);
    if (snap === "peek" && bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [open, snap, id, desktop, measure, show]);

  useEffect(() => {
    onSnap?.(open ? snap : "closed");
  }, [open, snap, onSnap]);

  // ---- keep the rests right when the container or the content changes size
  useEffect(() => {
    const root = rootRef.current;
    const container = root?.offsetParent;
    if (!root || !container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (root.dataset.dragging) return;
      measure();
      show(live.current.open ? heights.current[live.current.snap] : 0);
    });
    observer.observe(container);
    if (peekRef.current) observer.observe(peekRef.current);
    if (contentRef.current) observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [measure, show]);

  // ---- once closed, tell the parent (after the exit has played)
  useEffect(() => {
    if (open) return;
    const root = rootRef.current;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      live.current.onExited?.();
    };
    const onEnd = (event: TransitionEvent) => {
      // the bottom sheet slides away with `transform`, the side panel with `translate`
      if (event.target === root && (event.propertyName === "transform" || event.propertyName === "translate")) finish();
    };
    root?.addEventListener("transitionend", onEnd);
    const timer = setTimeout(finish, 520);
    return () => {
      root?.removeEventListener("transitionend", onEnd);
      clearTimeout(timer);
    };
  }, [open]);

  // ---- keyboard: Escape closes; a pin chosen from the keyboard hands the focus to its sheet
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('[role="combobox"], [role="listbox"], dialog')) return; // those close themselves first
      close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, close]);
  useEffect(() => {
    if (open && document.activeElement?.matches(".bu-pin:focus-visible")) rootRef.current?.focus({ preventScroll: true });
  }, [open, id]);

  // ---- drag on the grip (handle and header), phones only
  const drag = useRef<{ pointerId: number; startY: number; startVisible: number; samples: { t: number; y: number }[]; moved: boolean } | null>(null);
  const setDragging = (on: boolean) => {
    for (const element of [rootRef.current, scrimRef.current]) {
      if (!element) continue;
      if (on) element.dataset.dragging = "true";
      else delete element.dataset.dragging;
    }
  };
  /** Where the sheet really is right now, even in the middle of a movement. */
  const currentVisible = () => {
    const root = rootRef.current;
    if (!root) return visible.current;
    return heights.current.full - new DOMMatrixReadOnly(getComputedStyle(root).transform).m42;
  };
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (desktop || !open || (event.pointerType === "mouse" && event.button !== 0)) return;
    if (event.target instanceof Element && event.target.closest("a, button:not(.bu-sheet-handle)")) return;
    drag.current = { pointerId: event.pointerId, startY: event.clientY, startVisible: currentVisible(), samples: [{ t: event.timeStamp, y: event.clientY }], moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const delta = state.startY - event.clientY;
    if (!state.moved) {
      if (Math.abs(delta) < 6) return;
      state.moved = true;
      setDragging(true);
    }
    state.samples.push({ t: event.timeStamp, y: event.clientY });
    if (state.samples.length > 10) state.samples.shift();
    show(rubberBand(state.startVisible + delta, heights.current));
  };
  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    drag.current = null;
    if (!state.moved) return;
    setDragging(false);
    draggedAt.current = performance.now();
    // the moment of release counts: a finger that paused before lifting is not a flick
    state.samples.push({ t: event.timeStamp, y: event.clientY });
    release(event.type === "pointercancel" ? 0 : releaseVelocity(state.samples));
  };
  /** A tap on the handle or the header (not a drag, not a link) toggles peek and full. */
  const onGripClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (desktop || performance.now() - draggedAt.current < 350) return;
    if (event.target instanceof Element && event.target.closest("a, button:not(.bu-sheet-handle)")) return;
    setSnap((current) => (current === "peek" ? "full" : "peek"));
  };

  // ---- the full card pulled down from its top collapses the sheet (instead of doing nothing)
  useEffect(() => {
    const body = bodyRef.current;
    if (!body || desktop) return;
    let pull: { y: number; startVisible: number; samples: { t: number; y: number }[]; active: boolean } | null = null;
    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      pull = live.current.snap === "full" && event.touches.length === 1 && touch ? { y: touch.clientY, startVisible: visible.current, samples: [], active: false } : null;
    };
    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!pull || !touch) return;
      const delta = pull.y - touch.clientY;
      if (!pull.active) {
        if (Math.abs(delta) < 6) return;
        // moving up, or the card is scrolled: that is a scroll, leave it alone
        if (delta > 0 || body.scrollTop > 0) {
          pull = null;
          return;
        }
        pull.active = true;
        pull.y = touch.clientY;
        setDragging(true);
      }
      event.preventDefault();
      pull.samples.push({ t: event.timeStamp, y: touch.clientY });
      if (pull.samples.length > 10) pull.samples.shift();
      show(rubberBand(pull.startVisible + (pull.y - touch.clientY), heights.current));
    };
    const onEnd = (event: TouchEvent) => {
      if (pull?.active) {
        setDragging(false);
        const last = pull.samples[pull.samples.length - 1];
        if (last) pull.samples.push({ t: event.timeStamp, y: last.y });
        release(event.type === "touchcancel" ? 0 : releaseVelocity(pull.samples));
      }
      pull = null;
    };
    body.addEventListener("touchstart", onStart, { passive: true });
    body.addEventListener("touchmove", onMove, { passive: false });
    body.addEventListener("touchend", onEnd);
    body.addEventListener("touchcancel", onEnd);
    return () => {
      body.removeEventListener("touchstart", onStart);
      body.removeEventListener("touchmove", onMove);
      body.removeEventListener("touchend", onEnd);
      body.removeEventListener("touchcancel", onEnd);
    };
  }, [desktop, release, show]);

  const full = snap === "full";
  return (
    <>
      <div ref={scrimRef} className="bu-sheet-scrim" data-on={open && full ? "true" : undefined} onClick={() => setSnap("peek")} aria-hidden />
      <section
        ref={rootRef}
        className="bu-sheet outline-none"
        data-testid="map-preview"
        data-open={open ? "true" : "false"}
        data-snap={snap}
        data-type={item.type}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        tabIndex={-1}
        inert={!open}
      >
        {/* the peek: what shows first. All of it is the grip (links and buttons keep their own taps). */}
        <div
          ref={peekRef}
          className="bu-sheet-grip relative shrink-0 border-b border-line"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onClick={onGripClick}
        >
          <button type="button" className="bu-sheet-handle" aria-expanded={full} aria-label={full ? m.collapse : m.expand} title={full ? m.collapse : m.expand} />
          <PreviewEssentials key={id} item={item} today={today} titleId={titleId} className="animate-fade px-5 pr-14 md:pt-5" />
          <button
            type="button"
            onClick={close}
            aria-label={m.close}
            title={m.close}
            className="press absolute right-4 top-6 inline-flex h-9 w-9 items-center justify-center rounded-full bg-sand2 text-ink2 hover:text-ink md:top-4"
          >
            <X size={16} aria-hidden />
          </button>
          <PreviewActions
            item={item}
            favorite={item.type === "coach" ? favorite : null}
            offer={item.type === "online" ? { open: offerOpen, toggle: toggleOffer } : null}
            className="px-5 pb-6 pt-4 md:pb-5"
          />
        </div>
        <div ref={bodyRef} className="bu-sheet-body">
          <div ref={contentRef} className="px-5 pb-7 pt-5">
            <div key={id} className="animate-fade">
              {item.type === "coach" ? (
                <CoachDetails coach={item.coach} />
              ) : item.type === "place" ? (
                <PlaceDetails place={item.place} sportName={sportName} />
              ) : item.type === "event" ? (
                <EventDetails event={item.event} />
              ) : (
                <OnlineDetails shop={item.shop} offerOpen={offerOpen} onOffer={toggleOffer} />
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
