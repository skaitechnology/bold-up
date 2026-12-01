"use client";

import { clsx } from "clsx";
import { Box, CalendarDays, Globe, Handshake, Layers, LoaderCircle, LocateFixed, Maximize2, Minus, Plus, SearchX, Tag, UserRound } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { EventIcon, PlaceIcon } from "@/components/brand/kind-icon";
import { SportIcon } from "@/components/brand/sport-icon";
import { CoachPortrait } from "@/components/coach/coach-portrait";
import { findPreview, previewId, useCountdown, type PreviewItem } from "@/components/map/map-preview";
import { MapSheet } from "@/components/map/map-sheet";
import { MapView, type MapApi } from "@/components/map/map-view";
import { buildMarkers, shortDate, type MapCoach, type MapPlace } from "@/components/map/markers";
import type { SheetSnap } from "@/components/map/sheet-snap";
import { CityCombobox } from "@/components/site/city-combobox";
import { DemoBadge } from "@/components/ui/badge";
import { Chip } from "@/components/ui/chip";
import { toast } from "@/components/ui/toast";
import { toggleFavoriteAction } from "@/lib/actions/favorites";
import { ONLINE_SHOPS } from "@/lib/demo/partners";
import { discoverRail, EXPLORE_LAYERS, LAYER_PARAM, monogram, PARTNERS_PARAM, placeLayer, type ExploreLayer } from "@/lib/explore";
import { formatDistance, formatPrice } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { searchCoaches, searchEvents, searchVenues, type EventCard, type SportRef } from "@/lib/search";
import { DEFAULT_SEARCH_PLACE, type SearchPlace } from "@/lib/search-params";
import { useMediaQuery } from "@/lib/use-media-query";

type Props = {
  coaches: MapCoach[];
  venues: MapPlace[];
  events: EventCard[];
  sports: SportRef[];
  /** Today in Paris, YYYY-MM-DD: past events are left out. */
  today: string;
  /** The signed-in visitor's favourite coaches; null for a visitor (no heart on the sheet). */
  favorites?: string[] | null;
  initial: {
    layer: ExploreLayer;
    sport: string | null;
    partnersOnly?: boolean;
    place: SearchPlace;
    activeId: string | null;
  };
};

const controlClass = "press inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-line2 bg-paper text-ink hover:border-ink";

function LayerIcon({ layer }: { layer: ExploreLayer }) {
  if (layer === "all") return <Layers size={15} aria-hidden />;
  if (layer === "coaches") return <UserRound size={15} aria-hidden />;
  if (layer === "events") return <CalendarDays size={15} aria-hidden />;
  return <PlaceIcon category={layer === "clubs" ? "club" : layer === "spots" ? "street_workout" : layer === "shops" ? "shop" : "gym"} size={15} />;
}

/** One card of the rail. Each kind keeps the look of its pin, so the rail reads like the map. */
function RailCard({ onClick, visual, eyebrow, voltEyebrow, name, detail, demo, partner }: { onClick: () => void; visual: ReactNode; eyebrow: string; voltEyebrow?: boolean; name: string; detail: ReactNode; demo?: string | null; partner?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-partner={partner ? "true" : undefined}
      className={clsx(
        "press hover-lift flex h-[78px] shrink-0 snap-start items-center gap-3 rounded-[22px] border bg-paper p-2.5 pr-4 text-left",
        partner ? "w-[262px] border-volt-line" : "w-[226px] border-line2",
      )}
    >
      {visual}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className={clsx("truncate text-[10.5px] font-bold uppercase tracking-[0.1em]", voltEyebrow ? "text-volt" : "text-muted")}>{eyebrow}</span>
          {demo ? <DemoBadge label={demo} className="!h-4 shrink-0 !px-1 !text-[9px]" /> : null}
        </span>
        <span className="mt-0.5 block truncate text-[14.5px] font-semibold text-ink">{name}</span>
        <span className="mt-0.5 block truncate text-[12.5px] text-muted">{detail}</span>
      </span>
    </button>
  );
}

/**
 * The map as an experience of its own: everything BoldUP knows about an area on one
 * living map. Layers and disciplines on top, the camera on the right, and at the bottom
 * either what is worth discovering nearby or the sheet of the pin just selected.
 */
export function ExploreMap({ coaches, venues, events, sports, today, favorites = null, initial }: Props) {
  const { t, locale } = useI18n();
  const x = t.map;
  const countdown = useCountdown();
  const desktop = useMediaQuery("(min-width: 768px)");
  const [layer, setLayer] = useState<ExploreLayer>(initial.layer);
  const [sport, setSport] = useState<string | null>(initial.sport);
  const [partnersOnly, setPartnersOnly] = useState(Boolean(initial.partnersOnly));
  const [place, setPlace] = useState<SearchPlace>(initial.place);
  const [activeId, setActiveId] = useState<string | null>(initial.activeId);
  /** An online partner shop (demonstration data): it has a sheet but no pin. */
  const [onlineId, setOnlineId] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ id: string; nonce: number } | null>(initial.activeId ? { id: initial.activeId, nonce: 0 } : null);
  /** The item whose sheet is playing its exit. */
  const [closing, setClosing] = useState<PreviewItem | null>(null);
  const [snap, setSnap] = useState<SheetSnap>("closed");
  const [pitched, setPitched] = useState(false);
  const [recenter, setRecenter] = useState(0);
  const [locating, setLocating] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState(() => new Set(favorites ?? []));
  const [favoritePending, startFavorite] = useTransition();
  const apiRef = useRef<MapApi | null>(null);

  // ---- what is on the map, given the filters
  const shown = useMemo(() => {
    const on = (key: ExploreLayer) => layer === "all" || layer === key;
    return {
      // "partners only" is about places: people and events step aside
      coaches: on("coaches") && !partnersOnly ? (searchCoaches(coaches, { center: place, sport }) as MapCoach[]) : [],
      events: on("events") && !partnersOnly ? searchEvents(events, { center: place, today, sport, sort: "date" }) : [],
      // with a discipline chosen, only the places where it is practised remain
      places: (searchVenues(venues, { center: place, sport }) as MapPlace[]).filter((venue) => on(placeLayer(venue.category)) && (!partnersOnly || venue.partner)),
    };
  }, [coaches, venues, events, layer, sport, partnersOnly, place, today]);

  const counts = useMemo(() => {
    const places = { venues: 0, clubs: 0, spots: 0, shops: 0 };
    for (const venue of venues) places[placeLayer(venue.category)] += 1;
    return { ...places, coaches: coaches.length, events: searchEvents(events, { today }).length, partners: venues.filter((venue) => venue.partner).length };
  }, [coaches, venues, events, today]);

  /** Only the disciplines that have something on the map (plus the one selected). */
  const sportChips = useMemo(
    () =>
      sports.filter(
        (item) =>
          item.slug === sport ||
          coaches.some((coach) => coach.sports.some((entry) => entry.slug === item.slug)) ||
          venues.some((venue) => venue.sports.includes(item.slug)) ||
          events.some((event) => event.sportSlug === item.slug),
      ),
    [sports, sport, coaches, venues, events],
  );

  const markers = useMemo(() => buildMarkers({ coaches: shown.coaches, venues: shown.places, events: shown.events }, locale), [shown, locale]);
  const total = markers.length;
  const rail = useMemo(() => discoverRail({ coaches: shown.coaches, places: shown.places, events: shown.events, today }), [shown, today]);
  // partner shops that only sell online are listed with the shops and with the partners (never as pins)
  const onlineShops = !sport && (layer === "shops" || partnersOnly) ? ONLINE_SHOPS : [];
  const onlineShop = onlineShops.find((shop) => shop.id === onlineId);
  const preview: PreviewItem | null = findPreview(activeId, { coaches: shown.coaches, venues: shown.places, events: shown.events }) ?? (onlineShop ? { type: "online", shop: onlineShop } : null);
  const sheetItem = preview ?? closing;

  // ---- keep the address bar in step, so the view can be shared (no navigation involved)
  useEffect(() => {
    const params = new URLSearchParams();
    if (layer !== "all") params.set("couche", LAYER_PARAM[layer]);
    if (sport) params.set("sport", sport);
    if (partnersOnly) params.set(PARTNERS_PARAM, "1");
    if (place.isMe || place.name !== DEFAULT_SEARCH_PLACE.name) {
      params.set("ville", place.name);
      params.set("lat", place.lat.toFixed(5));
      params.set("lng", place.lng.toFixed(5));
      if (place.isMe) params.set("moi", "1");
    }
    if (activeId) params.set("id", activeId);
    const query = params.toString();
    window.history.replaceState(null, "", query ? `/carte?${query}` : "/carte");
  }, [layer, sport, partnersOnly, place, activeId]);

  // ---- selection
  const select = (id: string | null) => {
    // closing: the sheet keeps its content while it slides away
    setClosing(id === null ? preview : null);
    setActiveId(id);
    setOnlineId(null);
  };
  const chooseOnline = (id: string) => {
    setClosing(null);
    setActiveId(null);
    setOnlineId(id);
  };
  /** Chosen outside the map (the rail): select it and fly to it. */
  const choose = (id: string) => {
    select(id);
    setFocus((current) => ({ id, nonce: (current?.nonce ?? 0) + 1 }));
  };

  // ---- filters (each change re-frames the map smoothly, see `fitKey`)
  const pickLayer = (next: ExploreLayer) => {
    select(null);
    const target = layer === next ? "all" : next;
    setLayer(target);
    if (target === "coaches" || target === "events") setPartnersOnly(false);
  };
  const pickSport = (slug: string | null) => {
    select(null);
    setSport((current) => (current === slug ? null : slug));
  };
  const togglePartners = () => {
    select(null);
    if (!partnersOnly && (layer === "coaches" || layer === "events")) setLayer("all");
    setPartnersOnly((value) => !value);
  };
  const reset = () => {
    select(null);
    setLayer("all");
    setSport(null);
    setPartnersOnly(false);
  };
  const moveTo = (next: SearchPlace) => {
    select(null);
    setPlace(next);
    setRecenter((value) => value + 1);
  };
  const locate = () => {
    if (place.isMe) {
      setRecenter((value) => value + 1);
      return;
    }
    if (!("geolocation" in navigator)) {
      toast.error(x.locationDenied);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        moveTo({ name: x.myPosition, lat: position.coords.latitude, lng: position.coords.longitude, isMe: true });
      },
      () => {
        setLocating(false);
        toast.error(x.locationDenied);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  };

  // ---- favourites (coaches, signed-in visitors): saved for real, shown at once
  const toggleFavorite = (coachId: string) => {
    const next = !favoriteIds.has(coachId);
    const apply = (on: boolean) =>
      setFavoriteIds((current) => {
        const copy = new Set(current);
        if (on) copy.add(coachId);
        else copy.delete(coachId);
        return copy;
      });
    apply(next);
    startFavorite(async () => {
      const result = await toggleFavoriteAction(coachId);
      if (!result.ok) {
        apply(!next);
        toast.error(t.common.errors[result.error]);
        return;
      }
      apply(result.data.favorite);
      toast.success(result.data.favorite ? x.sheet.favoriteAdded : x.sheet.favoriteRemoved);
    });
  };

  const fitKey = `${layer}|${sport}|${partnersOnly}|${place.lat}|${place.lng}`;
  // room taken by the controls on top and by the rail or the sheet below (on desktop the sheet is a panel on the left)
  const padding = desktop ? { top: 90, bottom: preview ? 0 : 70, left: preview ? 400 : 0 } : { top: 100, bottom: preview ? 150 : 80 };
  const sportName = (slug: string) => {
    const found = sports.find((item) => item.slug === slug);
    return found ? localizedName(found, locale) : slug;
  };
  const demoPartners = shown.places.some((venue) => venue.partner && venue.isDemo);
  const withSports = layer === "all" || layer === "coaches" || layer === "clubs" || layer === "events";

  return (
    <div className="relative h-[calc(100dvh-64px-60px-env(safe-area-inset-bottom))] overflow-hidden bg-sand md:h-[calc(100dvh-72px)]" data-testid="explore" data-sheet={preview ? snap : "closed"}>
      <div className="absolute inset-0">
        <MapView
          center={place}
          zoom={12.6}
          markers={markers}
          activeId={activeId}
          onSelect={select}
          me={place.isMe ? place : null}
          fitKey={fitKey}
          fitRadiusKm={desktop ? 5 : 3.5}
          recenterSignal={recenter}
          focusOnSelect
          focus={focus}
          pitched={pitched}
          controls={false}
          apiRef={apiRef}
          padding={padding}
          clusterLabel={x.cluster}
          fallback={x.unavailable}
          className="h-full w-full"
        />
      </div>

      {/* ------------------------------------------------ top: where, and what to show */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 space-y-2 px-3 pt-3 md:px-5 md:pt-4">
        <div className="pointer-events-auto flex items-center gap-2 md:max-w-[440px]">
          <CityCombobox value={place} onChange={(next) => moveTo({ name: next.name, lat: next.lat, lng: next.lng, isMe: next.isMe })} className="min-w-0 flex-1" />
          <button
            type="button"
            onClick={locate}
            disabled={locating}
            aria-label={locating ? x.controls.locating : x.controls.locate}
            title={x.controls.locate}
            aria-pressed={Boolean(place.isMe)}
            className={clsx("press inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-line2 bg-sand text-ink hover:border-ink", place.isMe && "!border-volt !text-volt")}
            data-testid="map-locate"
          >
            {locating ? <LoaderCircle size={19} className="animate-spin" aria-hidden /> : <LocateFixed size={19} aria-hidden />}
          </button>
        </div>

        <div className="no-scrollbar pointer-events-auto -mx-3 flex items-center gap-2 overflow-x-auto px-3 pb-0.5 md:-mx-5 md:px-5" role="group" aria-label={x.layersLabel}>
          <button
            type="button"
            onClick={togglePartners}
            aria-pressed={partnersOnly}
            title={x.partnersOnlyHint}
            className={clsx(
              "press inline-flex h-10 shrink-0 select-none items-center gap-2 whitespace-nowrap rounded-full border px-4 text-[13.5px] font-semibold",
              partnersOnly ? "border-volt bg-volt text-black" : "border-volt-line bg-paper text-volt hover:border-volt",
            )}
            data-testid="layer-partners"
          >
            <Handshake size={16} aria-hidden />
            {x.partnersOnly}
            <span className="tabular text-[12px] opacity-70">{counts.partners}</span>
          </button>
          <span aria-hidden className="h-5 w-px shrink-0 bg-line2" />
          {EXPLORE_LAYERS.map((key) => (
            <Chip key={key} active={layer === key} onClick={() => pickLayer(key)} data-testid={`layer-${key}`}>
              <LayerIcon layer={key} />
              {x.layers[key]}
              {key !== "all" ? <span className="tabular text-[12px] opacity-60">{counts[key]}</span> : null}
            </Chip>
          ))}
        </div>

        {withSports && sportChips.length ? (
          <div className="no-scrollbar pointer-events-auto -mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 md:-mx-5 md:px-5" role="group" aria-label={x.sportsLabel}>
            {sportChips.map((item) => (
              <Chip key={item.id} size="sm" active={sport === item.slug} onClick={() => pickSport(item.slug)} data-testid={`map-sport-${item.slug}`}>
                <SportIcon icon={item.icon} size={14} className={sport === item.slug ? undefined : "text-muted"} />
                {localizedName(item, locale)}
              </Chip>
            ))}
          </div>
        ) : null}
      </div>

      {/* ------------------------------------------------ right: camera */}
      <div className="absolute right-3 top-[164px] z-20 flex flex-col gap-2 md:right-5 md:top-[172px]">
        <button
          type="button"
          onClick={() => setPitched((value) => !value)}
          aria-pressed={pitched}
          aria-label={pitched ? x.controls.view2d : x.controls.view3d}
          title={pitched ? x.controls.view2d : x.controls.view3d}
          className={clsx(controlClass, pitched && "!border-volt !bg-volt !text-black")}
          data-testid="map-tilt"
        >
          <Box size={18} aria-hidden />
        </button>
        <button type="button" onClick={() => apiRef.current?.fitAll()} aria-label={x.controls.fit} title={x.controls.fit} className={controlClass} data-testid="map-fit">
          <Maximize2 size={17} aria-hidden />
        </button>
        <div className="hidden flex-col overflow-hidden rounded-2xl border border-line2 bg-paper md:flex">
          <button type="button" onClick={() => apiRef.current?.zoomBy(1)} aria-label={x.controls.zoomIn} title={x.controls.zoomIn} className="press inline-flex h-11 w-11 items-center justify-center text-ink hover:bg-sand2">
            <Plus size={18} aria-hidden />
          </button>
          <span aria-hidden className="h-px bg-line2" />
          <button type="button" onClick={() => apiRef.current?.zoomBy(-1)} aria-label={x.controls.zoomOut} title={x.controls.zoomOut} className="press inline-flex h-11 w-11 items-center justify-center text-ink hover:bg-sand2">
            <Minus size={18} aria-hidden />
          </button>
        </div>
      </div>

      {/* ------------------------------------------------ bottom: what is worth discovering (steps aside for the sheet) */}
      <div
        className={clsx("pointer-events-none absolute inset-x-0 bottom-0 z-20 pb-3 transition-[opacity,transform] duration-300 ease-out-soft md:pb-5", preview && "translate-y-3 opacity-0")}
        inert={Boolean(preview)}
      >
        {total === 0 && onlineShops.length === 0 ? (
          <div className="pointer-events-auto mx-3 flex max-w-[420px] items-center gap-3 rounded-[22px] border border-line2 bg-paper p-3.5 md:mx-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink">
              <SearchX size={19} aria-hidden />
            </span>
            <p className="min-w-0 flex-1 text-[14px] text-ink2">{x.empty}</p>
            <button type="button" onClick={reset} className="press shrink-0 rounded-full bg-volt px-3.5 py-2 text-[13px] font-semibold text-black">
              {x.emptyAction}
            </button>
          </div>
        ) : (
          <>
            <div className="mx-3 mb-2 flex items-center gap-2 md:mx-5">
              <p className="pointer-events-auto inline-flex h-8 min-w-0 items-center gap-2 rounded-full border border-line2 bg-paper px-3.5 text-[12.5px] text-muted" aria-live="polite" data-testid="explore-count">
                <span className="shrink-0 font-semibold text-ink">{x.discover.title}</span>
                <span className="truncate">
                  {x.count(total)} · {place.isMe ? x.aroundMe : x.around(place.name)}
                </span>
              </p>
              {demoPartners ? (
                <p className="pointer-events-auto hidden h-8 items-center gap-2 rounded-full border border-line2 bg-paper px-3 text-[12px] text-muted md:inline-flex">
                  <DemoBadge label={t.common.demo} />
                  {x.discover.demoPartners}
                </p>
              ) : null}
            </div>
            <div className="no-scrollbar pointer-events-auto flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 md:px-5" data-testid="explore-rail">
              {rail.map((item) => {
                if (item.type === "coach") {
                  const coach = item.coach;
                  const price = coach.minPriceCents != null && !coach.pricesHidden ? `${x.sheet.priceFrom} ${formatPrice(coach.minPriceCents, locale)}` : x.sheet.priceOnRequest;
                  return (
                    <RailCard
                      key={item.id}
                      onClick={() => choose(item.id)}
                      visual={
                        <span className="m-0.5 h-[52px] w-[52px] shrink-0 rounded-full p-[2.5px] ring-2 ring-volt">
                          <span className="block h-full w-full overflow-hidden rounded-full bg-sand2">
                            <CoachPortrait photoPath={coach.photoPath} name={coach.displayName} className="grayscale" />
                          </span>
                        </span>
                      }
                      eyebrow={coach.sports[0] ? localizedName(coach.sports[0], locale) : x.kind.coach}
                      name={coach.displayName}
                      detail={[price, coach.distanceKm != null ? formatDistance(coach.distanceKm, locale) : null].filter(Boolean).join(" · ")}
                    />
                  );
                }
                if (item.type === "event") {
                  const event = item.event;
                  return (
                    <RailCard
                      key={item.id}
                      onClick={() => choose(item.id)}
                      visual={
                        <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-[16px] bg-white leading-none text-black">
                          <span className="stat text-[21px]">{Number(event.startsOn.slice(8))}</span>
                          <span className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.08em]">{shortDate(event.startsOn, locale).replace(/^\d+\s*/, "").replace(".", "")}</span>
                        </span>
                      }
                      eyebrow={`${countdown(event, today)} · ${t.events.kinds[event.kind]}`}
                      name={event.name}
                      detail={
                        <span className="inline-flex max-w-full items-center gap-1.5">
                          <EventIcon kind={event.kind} size={12} />
                          <span className="truncate">{[event.city, event.distanceKm != null ? formatDistance(event.distanceKm, locale) : null].filter(Boolean).join(" · ")}</span>
                        </span>
                      }
                    />
                  );
                }
                const venue = item.place;
                const letters = monogram(venue.name, venue.brandInitials);
                return (
                  <RailCard
                    key={item.id}
                    onClick={() => choose(item.id)}
                    partner={venue.partner}
                    visual={
                      venue.partner ? (
                        <span className="wordmark flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-volt text-black" style={{ fontSize: letters.length > 2 ? 17 : 21 }}>
                          {letters}
                        </span>
                      ) : (
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-sand2 text-ink3">
                          <PlaceIcon category={venue.category} size={22} />
                        </span>
                      )
                    }
                    eyebrow={venue.partner ? `${x.discover.partner} · ${t.common.venueCategories[venue.category]}` : t.common.venueCategories[venue.category]}
                    voltEyebrow={venue.partner}
                    demo={venue.partner && venue.isDemo ? t.common.demo : null}
                    name={venue.name}
                    detail={
                      venue.partner && venue.partnerOffer ? (
                        <span className="inline-flex max-w-full items-center gap-1.5 text-ink2">
                          <Tag size={12} aria-hidden className="shrink-0 text-volt" />
                          <span className="truncate">{venue.partnerOffer}</span>
                        </span>
                      ) : (
                        [venue.city, venue.distanceKm != null ? formatDistance(venue.distanceKm, locale) : null].filter(Boolean).join(" · ")
                      )
                    }
                  />
                );
              })}
              {onlineShops.map((shop) => (
                <RailCard
                  key={shop.id}
                  onClick={() => chooseOnline(shop.id)}
                  partner
                  visual={
                    <span className="wordmark relative flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-volt text-[21px] text-black">
                      {shop.initials}
                      <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black text-white ring-[1.5px] ring-volt">
                        <Globe size={11} aria-hidden />
                      </span>
                    </span>
                  }
                  eyebrow={x.kind.online}
                  voltEyebrow
                  demo={t.common.demo}
                  name={shop.name}
                  detail={
                    <span className="inline-flex max-w-full items-center gap-1.5 text-ink2">
                      <Tag size={12} aria-hidden className="shrink-0 text-volt" />
                      <span className="truncate">{shop.offer[locale]}</span>
                    </span>
                  }
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* ------------------------------------------------ the sheet of the selected pin */}
      {sheetItem ? (
        <MapSheet
          item={sheetItem}
          open={Boolean(preview)}
          onClose={() => select(null)}
          onExited={() => setClosing(null)}
          onSnap={setSnap}
          today={today}
          sportName={sportName}
          favorite={
            favorites !== null && sheetItem.type === "coach"
              ? { active: favoriteIds.has(previewId(sheetItem)), pending: favoritePending, toggle: () => toggleFavorite(previewId(sheetItem)) }
              : null
          }
        />
      ) : null}
    </div>
  );
}
