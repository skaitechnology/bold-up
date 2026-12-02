"use client";

import { clsx } from "clsx";
import { ArrowLeft, Globe, Handshake, LoaderCircle, LocateFixed, MapPinned, Maximize2, Minus, Plus, SearchX, Tag } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PlaceIcon } from "@/components/brand/kind-icon";
import { MapSheet } from "@/components/map/map-sheet";
import { MapView, type MapApi, type MapFrame, type MapMarker } from "@/components/map/map-view";
import { placeMarker, type MapPlace } from "@/components/map/markers";
import type { SheetSnap } from "@/components/map/sheet-snap";
import { useStoredFlag } from "@/components/map/use-stored-flag";
import { useTownWeather, WeatherBadge } from "@/components/map/weather-badge";
import { WeatherEffects } from "@/components/map/weather-effects";
import { CityCombobox } from "@/components/site/city-combobox";
import { DemoBadge } from "@/components/ui/badge";
import { Chip } from "@/components/ui/chip";
import { toast } from "@/components/ui/toast";
import { countByTown, geometryBBox, isInside, placesInTown, pointsBBox, type Commune, type CommuneGeometry, type TownRef } from "@/lib/communes";
import { ONLINE_SHOPS, type OnlineShop } from "@/lib/demo/partners";
import { DEFAULT_MAP_FILTER, FILTER_PARAM, MAP_FILTERS, matchesFilter, monogram, type MapFilter } from "@/lib/explore";
import { formatDistance } from "@/lib/format";
import { distanceKm, type LatLng } from "@/lib/geo";
import { localizedName } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { searchVenues, type SportRef } from "@/lib/search";
import type { SearchPlace } from "@/lib/search-params";
import { useMediaQuery } from "@/lib/use-media-query";

type TownPlace = MapPlace & { townCode: string };
/** The town being looked at. Without an outline (service unreachable) its places still show. */
type OpenTown = TownRef & { geometry: CommuneGeometry | null };
type SheetItem = { type: "place"; place: MapPlace } | { type: "online"; shop: OnlineShop };

type Props = {
  places: TownPlace[];
  towns: TownRef[];
  sports: SportRef[];
  initial: {
    filter: MapFilter;
    /** Where the map opens: the place in the address, or the launch town. */
    place: SearchPlace;
    /** That place was asked for (a search, a shared link): distances are measured from it. */
    searched: boolean;
    town: Commune | null;
    activeId: string | null;
  };
};

const TOWN_PREFIX = "town:";
/** Zooming in by hand past this, over a town that has places, opens it. */
const ENTER_ZOOM = 13.4;
/** Towns farther than this from where the visitor is do not count when framing the overview. */
const OVERVIEW_KM = 12;

const controlClass = "bu-float press inline-flex h-11 w-11 items-center justify-center rounded-2xl text-ink hover:border-ink";

/** Outlines already received: opening the same town again is immediate. */
const outlines = new Map<string, Commune>();

async function fetchCommune(query: string): Promise<Commune | null> {
  const known = outlines.get(query);
  if (known) return known;
  const response = await fetch(`/api/communes?${query}`);
  if (response.status === 404 || response.status === 400) return null;
  if (!response.ok) throw new Error(`communes ${response.status}`);
  const { commune } = (await response.json()) as { commune: Commune };
  outlines.set(query, commune);
  outlines.set(`code=${commune.code}`, commune);
  return commune;
}

const FILTER_ICON = { venues: "gym", clubs: "club", spots: "street_workout", shops: "shop" } as const;
const FilterIcon = ({ filter }: { filter: MapFilter }) => (filter === "partners" ? <Handshake size={16} aria-hidden /> : <PlaceIcon category={FILTER_ICON[filter]} size={15} />);

/** One card of the town's list. It keeps the look of its pin, so the list reads like the map. */
function RailCard({ onClick, visual, eyebrow, name, detail, demo, partner }: { onClick: () => void; visual: ReactNode; eyebrow: string; name: string; detail: ReactNode; demo?: string | null; partner?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-partner={partner ? "true" : undefined}
      className={clsx("bu-float press hover-lift flex h-[78px] w-[244px] shrink-0 snap-start items-center gap-3 !rounded-[22px] p-2.5 pr-4 text-left", partner && "!border-volt-line")}
    >
      {visual}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className={clsx("truncate text-[10.5px] font-bold uppercase tracking-[0.1em]", partner ? "text-volt" : "text-muted")}>{eyebrow}</span>
          {demo ? <DemoBadge label={demo} className="!h-4 shrink-0 !px-1 !text-[9px]" /> : null}
        </span>
        <span className="mt-0.5 block truncate text-[14.5px] font-semibold text-ink">{name}</span>
        <span className="mt-0.5 block truncate text-[12.5px] text-muted">{detail}</span>
      </span>
    </button>
  );
}

const Tile = ({ letters }: { letters: string }) => (
  <span className="wordmark flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-volt text-black" style={{ fontSize: letters.length > 2 ? 17 : 21 }}>
    {letters}
  </span>
);

const OfferLine = ({ offer }: { offer: string }) => (
  <span className="inline-flex max-w-full items-center gap-1.5 text-ink2">
    <Tag size={12} aria-hidden className="shrink-0 text-volt" />
    <span className="truncate">{offer}</span>
  </span>
);

/**
 * The map of places, in three levels. From afar: towns, each with how many places match the
 * filter. A town is chosen: the camera goes in, its real border lights up and only its places
 * show. A place is chosen: the camera tilts and flies to it, and its sheet opens. Zooming out
 * goes back to the towns.
 */
export function ExploreMap({ places, towns, sports, initial }: Props) {
  const { t, locale } = useI18n();
  const x = t.map;
  const desktop = useMediaQuery("(min-width: 768px)");
  const calm = useMediaQuery("(prefers-reduced-motion: reduce)");

  const [filter, setFilter] = useState<MapFilter>(initial.filter);
  const [town, setTown] = useState<OpenTown | null>(initial.town);
  /** What distances are measured from: the visitor's position or the town they searched. */
  const [origin, setOrigin] = useState<SearchPlace | null>(initial.searched ? initial.place : null);
  const [activeId, setActiveId] = useState<string | null>(initial.activeId);
  /** An online partner shop (demonstration data): it has a sheet but no pin. */
  const [onlineId, setOnlineId] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ id: string; nonce: number } | null>(initial.activeId ? { id: initial.activeId, nonce: 0 } : null);
  const [pitched, setPitched] = useState(Boolean(initial.activeId));
  /** The item whose sheet is playing its exit. */
  const [closing, setClosing] = useState<SheetItem | null>(null);
  const [snap, setSnap] = useState<SheetSnap>("closed");
  const [locating, setLocating] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  /** The town under the middle of the overview: whose weather is shown until one is chosen. */
  const [centre, setCentre] = useState<LatLng & { name: string }>(initial.place);
  const [hintSeen, setHintSeen] = useStoredFlag("bu.map.hint", false);
  const [effectsOn, setEffectsOn] = useStoredFlag("bu.map.effects", true);
  const apiRef = useRef<MapApi | null>(null);
  const filtersRef = useRef<HTMLDivElement>(null);
  const request = useRef(0);
  const nonce = useRef(0);

  // ---- what the filter leaves, and where
  const matching = useMemo(() => searchVenues(places, { center: origin }).filter((place) => matchesFilter(place, filter)) as TownPlace[], [places, origin, filter]);
  const townCounts = useMemo(() => countByTown(matching, towns), [matching, towns]);
  const inTown = useMemo(() => (town ? placesInTown(matching, town) : []), [matching, town]);

  const markers = useMemo<MapMarker[]>(
    () =>
      town
        ? inTown.map(placeMarker)
        : townCounts.map((item) => ({
            id: TOWN_PREFIX + item.code,
            kind: "town",
            lat: item.lat,
            lng: item.lng,
            label: "",
            title: item.name,
            count: item.count,
            description: x.town.open(item.name, x.places[filter](item.count)),
          })),
    [town, inTown, townCounts, filter, x],
  );

  const overviewFrame = useCallback(
    (list: readonly LatLng[], around: LatLng): MapFrame | null => {
      const near = list.filter((item) => distanceKm(item, around) <= OVERVIEW_KM);
      const box = pointsBBox(near.length ? near : list, 6);
      nonce.current += 1;
      return box ? { key: `all:${nonce.current}`, box, maxZoom: 12.2 } : null;
    },
    [],
  );
  const townFrame = (target: OpenTown, hold = false): MapFrame | null => {
    const box = target.geometry ? geometryBBox(target.geometry) : pointsBBox(places.filter((place) => place.townCode === target.code));
    nonce.current += 1;
    return box ? { key: `${target.code}:${nonce.current}`, box, maxZoom: 15, hold } : null;
  };
  const [frame, setFrame] = useState<MapFrame | null>(() => {
    if (initial.town) return { key: `${initial.town.code}:0`, box: geometryBBox(initial.town.geometry), maxZoom: 15 };
    const list = countByTown(
      places.filter((place) => matchesFilter(place, initial.filter)),
      towns,
    );
    const near = list.filter((item) => distanceKm(item, initial.place) <= OVERVIEW_KM);
    const box = pointsBBox(near.length ? near : list, 6);
    return box ? { key: "all:0", box, maxZoom: 12.2 } : null;
  });

  // partner shops that only sell online are listed with the shops and the partners (never as pins)
  const onlineShops = filter === "shops" || filter === "partners" ? ONLINE_SHOPS : [];
  const onlineShop = onlineShops.find((shop) => shop.id === onlineId);
  const activePlace = town ? inTown.find((place) => place.id === activeId) : undefined;
  const sheet: SheetItem | null = activePlace ? { type: "place", place: activePlace } : onlineShop ? { type: "online", shop: onlineShop } : null;
  const sheetItem = sheet ?? closing;

  // ---- keep the address bar in step, so the view can be shared (no navigation involved).
  // A town is written by its centre: the visitor's own position never goes in the address.
  useEffect(() => {
    const params = new URLSearchParams();
    if (filter !== DEFAULT_MAP_FILTER) params.set("couche", FILTER_PARAM[filter]);
    if (town) {
      params.set("ville", town.name);
      params.set("lat", town.lat.toFixed(5));
      params.set("lng", town.lng.toFixed(5));
    }
    if (activeId) params.set("id", activeId);
    const query = params.toString();
    window.history.replaceState(null, "", query ? `/carte?${query}` : "/carte");
  }, [filter, town, activeId]);

  // ---- on a phone the filters scroll sideways: the one in use stays in sight
  useEffect(() => {
    const row = filtersRef.current;
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && chip) row.scrollTo({ left: chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2, behavior: calm ? "auto" : "smooth" });
  }, [filter, calm]);

  // ---- level 3: a place
  const choosePlace = (id: string) => {
    setClosing(null);
    setOnlineId(null);
    setActiveId(id);
    setPitched(true);
    setFocus((current) => ({ id, nonce: (current?.nonce ?? 0) + 1 }));
  };
  const chooseOnline = (id: string) => {
    setClosing(null);
    setActiveId(null);
    setOnlineId(id);
  };
  /** The sheet slides away, and the camera goes back, flat, to the whole town. */
  const closeSheet = () => {
    setClosing(sheet);
    setOnlineId(null);
    setFocus(null);
    if (activeId && town) setFrame(townFrame(town));
    setActiveId(null);
    setPitched(false);
  };

  // ---- level 2: a town
  const enter = (next: OpenTown, hold = false) => {
    request.current += 1;
    setOpening(null);
    setHintSeen(true);
    setActiveId(null);
    setOnlineId(null);
    setFocus(null);
    setPitched(false);
    setTown(next);
    setFrame(townFrame(next, hold));
  };
  const openTown = async (ref: TownRef) => {
    const mine = ++request.current;
    setOpening(ref.name);
    try {
      const commune = await fetchCommune(ref.code.startsWith("nom:") ? `lat=${ref.lat.toFixed(3)}&lng=${ref.lng.toFixed(3)}` : `code=${ref.code}`);
      if (mine !== request.current) return;
      // a town known only by the address of its places keeps its own code when no outline is found
      enter(commune ?? { ...ref, geometry: null });
    } catch {
      if (mine !== request.current) return;
      toast.error(x.town.outlineMissing);
      enter({ ...ref, geometry: null });
    }
  };
  /** A town searched by name, or the one the visitor is in. */
  const goTo = async (next: SearchPlace) => {
    const mine = ++request.current;
    setOrigin(next);
    setOpening(next.name);
    try {
      const commune = await fetchCommune(`lat=${next.lat.toFixed(3)}&lng=${next.lng.toFixed(3)}`);
      if (mine !== request.current) return;
      if (commune) {
        enter(commune);
        return;
      }
      toast.error(x.town.notFound);
    } catch {
      if (mine !== request.current) return;
      toast.error(x.town.outlineMissing);
      const known = towns.find((item) => item.name.toLowerCase() === next.name.toLowerCase());
      if (known) enter({ ...known, geometry: null });
    }
    if (mine === request.current) setOpening(null);
  };
  const locate = () => {
    if (!("geolocation" in navigator)) {
      toast.error(x.locationDenied);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        goTo({ name: x.myPosition, lat: position.coords.latitude, lng: position.coords.longitude, isMe: true });
      },
      () => {
        setLocating(false);
        toast.error(x.locationDenied);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  };

  // ---- level 1: the towns
  const clearTown = () => {
    request.current += 1;
    setOpening(null);
    if (sheet) setClosing(sheet);
    setActiveId(null);
    setOnlineId(null);
    setFocus(null);
    setPitched(false);
    setTown(null);
  };
  /** The visitor zoomed out: the camera stays where they put it. */
  const leaveTown = () => {
    clearTown();
    setFrame(null);
  };
  const seeTowns = () => {
    const around = town ?? origin ?? centre;
    clearTown();
    setFrame(overviewFrame(townCounts, around));
  };

  const pickFilter = (next: MapFilter) => {
    if (next === filter) return;
    if (sheet) setClosing(sheet);
    setActiveId(null);
    setOnlineId(null);
    setFocus(null);
    setPitched(false);
    setFilter(next);
    if (town) {
      if (activeId) setFrame(townFrame(town));
      return;
    }
    const list = countByTown(
      places.filter((place) => matchesFilter(place, next)),
      towns,
    );
    setFrame(overviewFrame(list, origin ?? centre));
  };

  const onSelect = (id: string | null) => {
    if (id === null) {
      if (sheet) closeSheet();
      return;
    }
    if (id.startsWith(TOWN_PREFIX)) {
      const ref = towns.find((item) => TOWN_PREFIX + item.code === id);
      if (ref) openTown(ref);
      return;
    }
    choosePlace(id);
  };

  /** The overview came to rest: name the town in the middle (for the weather), and open a town one has zoomed into. */
  const onRest = async (view: LatLng & { zoom: number; user: boolean }) => {
    if (town) return;
    if (view.user && view.zoom >= ENTER_ZOOM) {
      const near = townCounts.filter((item) => distanceKm(item, view) < 5).sort((a, b) => distanceKm(a, view) - distanceKm(b, view));
      const mine = request.current;
      for (const item of near.slice(0, 3)) {
        if (item.code.startsWith("nom:")) continue;
        const commune = await fetchCommune(`code=${item.code}`).catch(() => null);
        if (mine !== request.current) return;
        if (commune && isInside(commune.geometry, view)) {
          enter(commune, true);
          return;
        }
      }
    }
    if (distanceKm(view, centre) < 2.5) return;
    const commune = await fetchCommune(`lat=${view.lat.toFixed(2)}&lng=${view.lng.toFixed(2)}`).catch(() => null);
    if (commune) setCentre({ name: commune.name, lat: commune.lat, lng: commune.lng });
  };

  const weather = useTownWeather(town ?? centre);
  const me = useMemo(() => (origin?.isMe ? { lat: origin.lat, lng: origin.lng } : null), [origin]);
  const boundary = useMemo(() => (town?.geometry ? { code: town.code, geometry: town.geometry, credit: x.outlineCredit } : null), [town, x]);

  // room taken by the controls on top and by the list or the sheet below (on desktop the sheet is a panel on the left)
  const padding = desktop ? { top: 90, bottom: sheet ? 0 : town ? 80 : hintSeen ? 20 : 60, left: sheet ? 400 : 0, right: town ? 0 : 40 } : { top: 104, bottom: sheet ? 210 : town ? (inTown.length === 0 && onlineShops.length ? 150 : 108) : hintSeen ? 30 : 76, left: town ? -20 : 12, right: town ? -20 : 12 };
  const sportName = (slug: string) => {
    const found = sports.find((item) => item.slug === slug);
    return found ? localizedName(found, locale) : slug;
  };
  const shown = town ? inTown : matching;
  const demoPartners = shown.some((place) => place.partner && place.isDemo);

  return (
    <div
      className="relative h-[calc(100dvh-64px-60px-env(safe-area-inset-bottom))] overflow-hidden bg-sand md:h-[calc(100dvh-72px)]"
      data-testid="explore"
      data-level={activePlace ? "place" : town ? "town" : "towns"}
      data-sheet={sheet ? snap : "closed"}
    >
      <div className="absolute inset-0">
        <MapView
          center={initial.town ?? initial.place}
          zoom={11.2}
          minZoom={5}
          markers={markers}
          activeId={activeId}
          onSelect={onSelect}
          me={me}
          focus={focus}
          pitched={pitched}
          frame={frame}
          onLeaveFrame={town ? leaveTown : undefined}
          boundary={boundary}
          hideTownLabels={!town}
          onRest={onRest}
          controls={false}
          apiRef={apiRef}
          padding={padding}
          clusterLabel={x.cluster}
          townGroupLabel={x.town.group}
          fallback={x.unavailable}
          className="h-full w-full"
        />
      </div>
      {weather && effectsOn && !calm ? <WeatherEffects weather={weather.weather} /> : null}

      {/* ------------------------------------------------ top: where, and what to show */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[24] space-y-2 px-3 pt-3 md:px-5 md:pt-4">
        <div className="pointer-events-auto flex items-center gap-2 md:max-w-[400px]">
          <CityCombobox value={town} onChange={(next) => goTo({ name: next.name, lat: next.lat, lng: next.lng, isMe: next.isMe })} className="min-w-0 flex-1" />
          <button
            type="button"
            onClick={locate}
            disabled={locating}
            aria-label={locating ? x.controls.locating : x.controls.locate}
            title={x.controls.locate}
            className={clsx("bu-float press inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-ink hover:border-ink", me && "!border-volt !text-volt")}
            data-testid="map-locate"
          >
            {locating ? <LoaderCircle size={19} className="animate-spin" aria-hidden /> : <LocateFixed size={19} aria-hidden />}
          </button>
        </div>

        <div ref={filtersRef} className="no-scrollbar pointer-events-auto relative -mx-3 flex items-center gap-2 overflow-x-auto px-3 pb-0.5 md:-mx-5 md:w-fit md:max-w-[100vw] md:px-5" role="group" aria-label={x.filtersLabel}>
          {MAP_FILTERS.map((key) => (
            <Chip key={key} active={filter === key} onClick={() => pickFilter(key)} data-testid={`map-filter-${key}`}>
              <FilterIcon filter={key} />
              {x.filters[key]}
            </Chip>
          ))}
        </div>

        {town || opening ? (
          <button
            type="button"
            key={opening ?? town?.code}
            onClick={seeTowns}
            aria-label={opening ? x.town.loading : x.town.back}
            title={opening ? x.town.loading : x.town.back}
            className="bu-float press animate-fade-up pointer-events-auto inline-flex h-11 max-w-[calc(100%-216px)] items-center gap-2 rounded-full pl-2.5 pr-3.5 text-left text-ink hover:border-ink md:max-w-[400px]"
            data-testid="town-chip"
          >
            {opening ? <LoaderCircle size={17} className="shrink-0 animate-spin text-muted" aria-hidden /> : <ArrowLeft size={17} aria-hidden className="shrink-0 text-muted" />}
            <span className="line-clamp-2 text-[12px] font-semibold leading-[1.15] md:text-[14px]">{opening ?? town?.name}</span>
            {town && !opening ? <span className="stat shrink-0 text-[15px] text-volt">{inTown.length}</span> : null}
          </button>
        ) : null}
      </div>

      {/* ------------------------------------------------ right: the weather, then the camera */}
      <div className="pointer-events-none absolute right-3 top-[118px] z-20 flex flex-col items-end gap-2 md:right-5 md:top-3">
        {weather ? <WeatherBadge current={weather} effects={calm ? null : { on: effectsOn, toggle: () => setEffectsOn(!effectsOn) }} className="pointer-events-auto" /> : null}
        {pitched ? (
          <button type="button" onClick={() => setPitched(false)} aria-label={x.controls.view2d} title={x.controls.view2d} className="press animate-pop pointer-events-auto inline-flex h-11 min-w-11 items-center justify-center rounded-2xl bg-volt px-3 text-[14px] font-extrabold text-black" data-testid="map-2d">
            {x.controls.short2d}
          </button>
        ) : town ? (
          <button type="button" onClick={() => setPitched(true)} aria-label={x.controls.view3d} title={x.controls.view3d} className={clsx(controlClass, "pointer-events-auto text-[14px] font-extrabold")} data-testid="map-tilt">
            {x.controls.short3d}
          </button>
        ) : null}
        <button type="button" onClick={seeTowns} aria-label={x.controls.fit} title={x.controls.fit} className={clsx(controlClass, "pointer-events-auto")} data-testid="map-fit">
          <Maximize2 size={17} aria-hidden />
        </button>
        <div className="bu-float pointer-events-auto hidden flex-col overflow-hidden rounded-2xl md:flex">
          <button type="button" onClick={() => apiRef.current?.zoomBy(1)} aria-label={x.controls.zoomIn} title={x.controls.zoomIn} className="press inline-flex h-11 w-11 items-center justify-center text-ink hover:bg-sand2">
            <Plus size={18} aria-hidden />
          </button>
          <span aria-hidden className="h-px bg-line2" />
          <button type="button" onClick={() => apiRef.current?.zoomBy(-1)} aria-label={x.controls.zoomOut} title={x.controls.zoomOut} className="press inline-flex h-11 w-11 items-center justify-center text-ink hover:bg-sand2">
            <Minus size={18} aria-hidden />
          </button>
        </div>
      </div>

      {/* ------------------------------------------------ bottom: what is here (steps aside for the sheet) */}
      <div
        className={clsx("pointer-events-none absolute inset-x-0 bottom-0 z-20 pb-9 transition-[opacity,transform] duration-300 ease-out-soft", sheet && "translate-y-3 opacity-0")}
        inert={Boolean(sheet)}
      >
        {!town && !hintSeen && townCounts.length ? (
          <div className="bu-float animate-fade-up pointer-events-auto mx-3 mb-2 inline-flex items-center gap-3 rounded-full py-1 pl-4 pr-1 text-[13.5px] text-ink2 md:mx-5" data-testid="map-hint">
            {x.hint.text}
            <button type="button" onClick={() => setHintSeen(true)} className="press inline-flex h-9 items-center rounded-full bg-sand2 px-3.5 text-[13px] font-semibold text-ink">
              {x.hint.ok}
            </button>
          </div>
        ) : null}

        {shown.length === 0 ? (
          <div className="bu-float animate-fade-up pointer-events-auto mx-3 flex max-w-[460px] items-center gap-3 rounded-[22px] p-3.5 md:mx-5" data-testid="map-empty">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink">
              <SearchX size={19} aria-hidden />
            </span>
            <p className="min-w-0 flex-1 text-[14px] leading-snug text-ink2" aria-live="polite">
              {town ? x.town.empty[filter](town.name) : x.empty}
            </p>
            {town ? (
              <button type="button" onClick={seeTowns} className="press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line2 px-3.5 text-[13px] font-semibold text-ink hover:border-ink">
                <MapPinned size={15} aria-hidden />
                {x.town.see}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="mx-3 flex items-center md:mx-5">
            <p className="bu-float pointer-events-auto inline-flex h-9 min-w-0 items-center gap-2 rounded-full px-3.5 text-[12.5px] text-muted" aria-live="polite" data-testid="explore-count">
              <span className="truncate">
                <span className="font-semibold text-ink">{x.places[filter](shown.length)}</span>
                {town ? null : ` · ${x.towns(townCounts.length)}`}
              </span>
              {demoPartners ? (
                <span className="inline-flex shrink-0" title={x.discover.demoPartners}>
                  <DemoBadge label={t.common.demo} />
                </span>
              ) : null}
            </p>
          </div>
        )}

        {town && (inTown.length || onlineShops.length) ? (
          <div className="no-scrollbar pointer-events-auto mt-2 flex w-full max-w-fit snap-x scroll-px-3 gap-2.5 overflow-x-auto px-3 pb-1 md:scroll-px-5 md:px-5" role="group" aria-label={x.town.list(town.name)} data-testid="explore-rail">
            {inTown.map((place) => (
              <RailCard
                key={place.id}
                onClick={() => choosePlace(place.id)}
                partner={place.partner}
                visual={
                  place.partner ? (
                    <Tile letters={monogram(place.name, place.brandInitials)} />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-sand2 text-ink3">
                      <PlaceIcon category={place.category} size={22} />
                    </span>
                  )
                }
                eyebrow={t.common.venueCategories[place.category]}
                demo={place.partner && place.isDemo ? t.common.demo : null}
                name={place.name}
                detail={
                  place.partner && place.partnerOffer ? (
                    <OfferLine offer={place.partnerOffer} />
                  ) : (
                    [place.address ?? place.city, place.distanceKm != null ? formatDistance(place.distanceKm, locale) : null].filter(Boolean).join(" · ")
                  )
                }
              />
            ))}
            {onlineShops.map((shop) => (
              <RailCard
                key={shop.id}
                onClick={() => chooseOnline(shop.id)}
                partner
                visual={
                  <span className="relative">
                    <Tile letters={shop.initials} />
                    <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-base text-ink ring-[1.5px] ring-volt">
                      <Globe size={11} aria-hidden />
                    </span>
                  </span>
                }
                eyebrow={x.kind.online}
                demo={t.common.demo}
                name={shop.name}
                detail={<OfferLine offer={shop.offer[locale]} />}
              />
            ))}
          </div>
        ) : null}
      </div>

      {/* ------------------------------------------------ the sheet of the selected place */}
      {sheetItem ? (
        <MapSheet
          item={sheetItem}
          open={Boolean(sheet)}
          onClose={closeSheet}
          onExited={() => setClosing(null)}
          onSnap={setSnap}
          from={origin ? { me: Boolean(origin.isMe), name: origin.name } : null}
          sportName={sportName}
        />
      ) : null}
    </div>
  );
}
