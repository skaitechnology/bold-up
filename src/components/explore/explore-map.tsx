"use client";

import { clsx } from "clsx";
import { ArrowLeft, ChevronRight, LoaderCircle, LocateFixed, Maximize2, Minus, Plus, RotateCw, Search, SearchX } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PlaceIcon } from "@/components/brand/kind-icon";
import { MapSheet } from "@/components/map/map-sheet";
import { MapView, type MapApi, type MapArea, type MapAreas, type MapFrame, type MapMarker } from "@/components/map/map-view";
import { placeMarker, type MapPlace } from "@/components/map/markers";
import type { SheetSnap } from "@/components/map/sheet-snap";
import { useStoredFlag } from "@/components/map/use-stored-flag";
import { useTownWeather, WeatherBadge } from "@/components/map/weather-badge";
import { WeatherEffects } from "@/components/map/weather-effects";
import { CityCombobox } from "@/components/site/city-combobox";
import { DemoBadge } from "@/components/ui/badge";
import { Chip } from "@/components/ui/chip";
import { toast } from "@/components/ui/toast";
import { geometryBBox, placesOfCommune, pointsBBox, type BBox, type Commune, type CommuneGeometry, type Department, type DepartmentTown, type TownRef } from "@/lib/communes";
import { departmentOf, FILTER_PARAM, MAP_FILTERS, monogram, placeLayer, type MapFilter } from "@/lib/explore";
import { formatDistance } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { searchVenues, type SportRef } from "@/lib/search";
import type { SearchPlace } from "@/lib/search-params";
import { useMediaQuery } from "@/lib/use-media-query";

type TownPlace = MapPlace & { townCode: string };
/** The town being looked at. Without an outline (service unreachable) its places still show. */
type OpenTown = TownRef & { geometry: CommuneGeometry | null };
type Level = "region" | "department" | "town" | "category";

type Props = {
  places: TownPlace[];
  departments: Department[];
  sports: SportRef[];
  initial: {
    /** The département in the address (`?dep=94`), or the one of the town. */
    department: string | null;
    town: Commune | null;
    filter: MapFilter | null;
    /** A town that was searched (distances are measured from it). */
    origin: SearchPlace | null;
    activeId: string | null;
    /** Back from signing in to review that place: its review form opens. */
    review: boolean;
  };
};

const DEPARTMENT_PREFIX = "dep:";
const controlClass = "bu-float press inline-flex h-11 w-11 items-center justify-center rounded-2xl text-ink hover:border-ink";
/** Towns offered at once in the département's list (the field narrows the rest). */
const TOWN_LIST = 40;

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

/** The communes of a département (static open data, shipped with the app, fetched once). */
const departmentFiles = new Map<string, Promise<DepartmentTown[]>>();
function loadDepartment(code: string): Promise<DepartmentTown[]> {
  let pending = departmentFiles.get(code);
  if (!pending) {
    pending = fetch(`/geo/idf/${code}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`department ${response.status}`);
        return response.json() as Promise<{ towns: DepartmentTown[] }>;
      })
      .then((body) => body.towns);
    pending.catch(() => departmentFiles.delete(code));
    departmentFiles.set(code, pending);
  }
  return pending;
}

const FILTER_ICON = { venues: "gym", clubs: "club", spots: "street_workout", shops: "shop", others: "other" } as const;
const FilterIcon = ({ filter }: { filter: MapFilter }) => <PlaceIcon category={FILTER_ICON[filter]} size={15} />;

/** Searches without accents or case: « creteil » finds Créteil. */
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[-'’]/g, " ")
    .toLowerCase();

function unionBox(boxes: BBox[]): BBox {
  return boxes.reduce<BBox>((all, box) => [Math.min(all[0], box[0]), Math.min(all[1], box[1]), Math.max(all[2], box[2]), Math.max(all[3], box[3])], [180, 90, -180, -90]);
}

/**
 * What the first level frames: the eight numbers with a margin, rather than the whole outline of
 * Île-de-France (the far east of Seine-et-Marne would shrink everything, and on a phone the numbers
 * around Paris would then cover each other).
 */
function numbersBox(departments: readonly { lat: number; lng: number }[]): BBox {
  const box = unionBox(departments.map(({ lat, lng }): BBox => [lng, lat, lng, lat]));
  return [box[0] - 0.12, box[1] - 0.07, box[2] + 0.12, box[3] + 0.07];
}

/** One card of the list of places. It keeps the look of its pin, so the list reads like the map. */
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

/**
 * Explorer, in four levels. Île-de-France: the eight départements, their numbers written where
 * they are, nothing else. A département: the camera goes in, its towns can be chosen (on the
 * map or in the list). A town: its real border lights up and the kinds of places are offered,
 * none shown yet. A kind: only those places of that town, each opening its sheet. A trail at
 * the top goes back to any level without reloading the page.
 */
export function ExploreMap({ places, departments, sports, initial }: Props) {
  const { t, locale } = useI18n();
  const x = t.map;
  const v = x.levels;
  const desktop = useMediaQuery("(min-width: 768px)");
  const calm = useMediaQuery("(prefers-reduced-motion: reduce)");

  const departmentByCode = useMemo(() => new Map(departments.map((item) => [item.code, item])), [departments]);
  const regionBox = useMemo(() => numbersBox(departments), [departments]);

  const [departmentCode, setDepartmentCode] = useState<string | null>(initial.department);
  const [town, setTown] = useState<OpenTown | null>(initial.town);
  const [filter, setFilter] = useState<MapFilter | null>(initial.filter);
  /** What distances are measured from: the visitor's position or the town they searched. */
  const [origin, setOrigin] = useState<SearchPlace | null>(initial.origin);
  const [activeId, setActiveId] = useState<string | null>(initial.activeId);
  const [focus, setFocus] = useState<{ id: string; nonce: number } | null>(initial.activeId ? { id: initial.activeId, nonce: 0 } : null);
  const [pitched, setPitched] = useState(Boolean(initial.activeId));
  /** The place whose sheet is playing its exit. */
  const [closing, setClosing] = useState<MapPlace | null>(null);
  const [snap, setSnap] = useState<SheetSnap>("closed");
  const [locating, setLocating] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [effectsOn, setEffectsOn] = useStoredFlag("bu.map.effects", true);
  /** The communes of the open département, once loaded. */
  const [deptTowns, setDeptTowns] = useState<{ code: string; towns: DepartmentTown[] } | { code: string; failed: true } | null>(null);
  const [townQuery, setTownQuery] = useState("");
  const apiRef = useRef<MapApi | null>(null);
  const request = useRef(0);
  const nonce = useRef(0);

  const department = departmentCode ? (departmentByCode.get(departmentCode) ?? null) : null;
  const level: Level = town ? (filter ? "category" : "town") : department ? "department" : "region";

  // ---- what each level shows
  const sorted = useMemo(() => searchVenues(places, { center: origin }) as TownPlace[], [places, origin]);
  const inTown = useMemo(() => (town ? placesOfCommune(sorted, town) : []), [sorted, town]);
  const byCategory = useMemo(() => {
    const counts = Object.fromEntries(MAP_FILTERS.map((key) => [key, 0])) as Record<MapFilter, number>;
    for (const place of inTown) counts[placeLayer(place.category)] += 1;
    return counts;
  }, [inTown]);
  /** « Autres lieux » is offered only when such places exist at all. */
  const filters = useMemo(() => MAP_FILTERS.filter((key) => key !== "others" || places.some((place) => placeLayer(place.category) === "others")), [places]);
  const shown = useMemo(() => (filter ? inTown.filter((place) => placeLayer(place.category) === filter) : []), [inTown, filter]);
  const placesByTown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const place of places) counts.set(place.townCode, (counts.get(place.townCode) ?? 0) + 1);
    return counts;
  }, [places]);

  const loadedTowns = deptTowns && "towns" in deptTowns && deptTowns.code === departmentCode ? deptTowns.towns : null;
  const townsFailed = Boolean(deptTowns && "failed" in deptTowns && deptTowns.code === departmentCode);

  const markers = useMemo<MapMarker[]>(() => {
    if (level === "region")
      return departments.map((item) => ({ id: DEPARTMENT_PREFIX + item.code, kind: "area", lat: item.lat, lng: item.lng, label: item.code, title: item.name, description: v.department(item.code, item.name) }));
    if (level === "category") return shown.map(placeMarker);
    return [];
  }, [level, departments, shown, v]);

  const areas = useMemo<MapAreas | null>(() => {
    if (level === "region") return { key: "region", items: departments.map((item): MapArea => ({ ...item, rank: 0 })), labels: false, credit: x.outlineCredit };
    if (level === "department" && loadedTowns && departmentCode)
      return { key: `dep:${departmentCode}`, items: loadedTowns.map((item): MapArea => ({ ...item, rank: item.population + (placesByTown.get(item.code) ?? 0) * 1e7 })), labels: true, credit: x.outlineCredit };
    return null;
  }, [level, departments, loadedTowns, departmentCode, placesByTown, x]);

  const boundary = useMemo(() => {
    if (town?.geometry) return { code: town.code, geometry: town.geometry, credit: x.outlineCredit };
    if (!town && department) return { code: DEPARTMENT_PREFIX + department.code, geometry: department.geometry, credit: x.outlineCredit };
    return null;
  }, [town, department, x]);

  // ---- camera
  const nextKey = (name: string) => {
    nonce.current += 1;
    return `${name}:${nonce.current}`;
  };
  const regionFrame = (): MapFrame => ({ key: nextKey("idf"), box: regionBox, maxZoom: 10 });
  const departmentFrame = (item: Department, hold = false): MapFrame => ({ key: nextKey(item.code), box: geometryBBox(item.geometry), maxZoom: 12.4, hold });
  const townFrame = (target: OpenTown, hold = false): MapFrame | null => {
    const box = target.geometry ? geometryBBox(target.geometry) : pointsBBox(places.filter((place) => place.townCode === target.code));
    return box ? { key: nextKey(target.code), box, maxZoom: 15, hold } : null;
  };
  const [frame, setFrame] = useState<MapFrame | null>(() => {
    if (initial.town) return { key: `${initial.town.code}:0`, box: geometryBBox(initial.town.geometry), maxZoom: 15 };
    const first = initial.department ? departments.find((item) => item.code === initial.department) : null;
    if (first) return { key: `${first.code}:0`, box: geometryBBox(first.geometry), maxZoom: 12.4 };
    return { key: "idf:0", box: numbersBox(departments), maxZoom: 10 };
  });

  // ---- the towns of the open département
  useEffect(() => {
    if (!departmentCode) return;
    let live = true;
    loadDepartment(departmentCode).then(
      (towns) => live && setDeptTowns({ code: departmentCode, towns }),
      () => live && setDeptTowns({ code: departmentCode, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [departmentCode]);
  const retryTowns = () => {
    if (!departmentCode) return;
    setDeptTowns(null);
    loadDepartment(departmentCode).then(
      (towns) => setDeptTowns({ code: departmentCode, towns }),
      () => setDeptTowns({ code: departmentCode, failed: true }),
    );
  };

  // ---- keep the address bar in step, so the view can be shared (no navigation involved).
  // A town is written by its centre: the visitor's own position never goes in the address.
  useEffect(() => {
    const params = new URLSearchParams();
    if (departmentCode && !town) params.set("dep", departmentCode);
    if (town) {
      params.set("ville", town.name);
      params.set("lat", town.lat.toFixed(5));
      params.set("lng", town.lng.toFixed(5));
    }
    if (town && filter) params.set("couche", FILTER_PARAM[filter]);
    if (activeId) params.set("id", activeId);
    const query = params.toString();
    window.history.replaceState(null, "", query ? `/carte?${query}` : "/carte");
  }, [departmentCode, town, filter, activeId]);

  // ---- the sheet of a place
  const activePlace = level === "category" ? shown.find((place) => place.id === activeId) : undefined;
  const sheetItem = activePlace ?? closing;
  const dropSheet = () => {
    if (activePlace) setClosing(activePlace);
    setActiveId(null);
    setFocus(null);
    setPitched(false);
  };
  const choosePlace = (id: string) => {
    setClosing(null);
    setActiveId(id);
    setPitched(true);
    setFocus((current) => ({ id, nonce: (current?.nonce ?? 0) + 1 }));
  };
  /** The sheet slides away, and the camera goes back, flat, to the whole town. */
  const closeSheet = () => {
    const wasOpen = Boolean(activeId);
    dropSheet();
    if (wasOpen && town) setFrame(townFrame(town));
  };

  // ---- level 1: Île-de-France
  const toRegion = () => {
    request.current += 1;
    setOpening(null);
    dropSheet();
    setTown(null);
    setFilter(null);
    setDepartmentCode(null);
    setTownQuery("");
    setFrame(regionFrame());
  };

  // ---- level 2: a département
  const enterTown = (next: OpenTown, nextFilter: MapFilter | null = null, hold = false) => {
    request.current += 1;
    setOpening(null);
    dropSheet();
    setTown(next);
    setFilter(nextFilter);
    const code = departmentOf(next.code);
    if (code) setDepartmentCode(code);
    setFrame(townFrame(next, hold));
  };
  const chooseDepartment = (code: string, hold = false) => {
    const item = departmentByCode.get(code);
    if (!item) return;
    request.current += 1;
    setOpening(null);
    dropSheet();
    setTown(null);
    setFilter(null);
    setTownQuery("");
    setDepartmentCode(code);
    // Paris is a single commune: the département opens the town itself
    if (item.towns === 1) {
      const mine = request.current;
      loadDepartment(code)
        .then((towns) => {
          if (mine === request.current && towns[0]) enterTown(towns[0]);
        })
        .catch(() => mine === request.current && setFrame(departmentFrame(item)));
      return;
    }
    setFrame(departmentFrame(item, hold));
  };
  const toDepartment = (hold = false) => {
    const code = departmentCode ?? (town ? departmentOf(town.code) : null);
    const item = code ? departmentByCode.get(code) : null;
    // Paris has no level between Île-de-France and the town; a town elsewhere in France neither
    if (!item || item.towns === 1) return toRegion();
    request.current += 1;
    setOpening(null);
    dropSheet();
    setTown(null);
    setFilter(null);
    setDepartmentCode(item.code);
    setFrame(departmentFrame(item, hold));
  };

  // ---- level 3: a town
  /**
   * A town of the département's list. It opens at once with the outline that came with the list
   * (simplified for the scale of a département), then takes its precise outline when it arrives.
   */
  const chooseTown = (item: DepartmentTown) => {
    enterTown(item);
    const mine = request.current;
    fetchCommune(`code=${item.code}`)
      .then((precise) => {
        if (precise && mine === request.current) setTown((current) => (current?.code === precise.code ? precise : current));
      })
      .catch(() => undefined);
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
        enterTown(commune, filter);
        return;
      }
      toast.error(x.town.notFound);
    } catch {
      if (mine !== request.current) return;
      toast.error(x.town.outlineMissing);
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
  const toTown = () => {
    if (!town) return;
    dropSheet();
    setFilter(null);
    setFrame(townFrame(town));
  };

  // ---- level 4: a kind of place
  const pickFilter = (next: MapFilter) => {
    if (!town) return;
    const wasOpen = Boolean(activeId);
    dropSheet();
    setFilter(next === filter ? null : next);
    if (wasOpen) setFrame(townFrame(town));
  };

  const onSelect = (id: string | null) => {
    if (id === null) {
      if (activePlace) closeSheet();
      return;
    }
    if (id.startsWith(DEPARTMENT_PREFIX)) return chooseDepartment(id.slice(DEPARTMENT_PREFIX.length));
    choosePlace(id);
  };
  const onAreaSelect = (code: string) => {
    if (level === "region") return chooseDepartment(code);
    const item = loadedTowns?.find((entry) => entry.code === code);
    if (level === "department" && item) chooseTown(item);
  };
  /** The visitor zoomed out of the level: one level up, the camera staying where they put it. */
  const leaveLevel = () => {
    if (level === "department") toRegion();
    else if (level !== "region") toDepartment(true);
  };
  /** A step of the trail was chosen. */
  const goLevel = (target: Level) => {
    if (target === "region") toRegion();
    else if (target === "department") toDepartment();
    else if (target === "town") toTown();
  };
  const recentre = () => {
    if (level === "region") setFrame(regionFrame());
    else if (level === "department" && department) setFrame(departmentFrame(department));
    else if (town) {
      dropSheet();
      setFrame(townFrame(town));
    }
  };

  // ---- the trail: Île-de-France › 94 › Créteil › Salles de sport
  const crumbs: { key: Level; label: string; title: string }[] = [{ key: "region", label: v.region, title: v.region }];
  const townDepartment = department ?? (town ? (departmentByCode.get(departmentOf(town.code) ?? "") ?? null) : null);
  if (townDepartment && townDepartment.towns > 1)
    crumbs.push({ key: "department", label: desktop ? `${townDepartment.code} · ${townDepartment.name}` : townDepartment.code, title: townDepartment.name });
  if (town) crumbs.push({ key: "town", label: town.name, title: town.name });
  if (town && filter) crumbs.push({ key: "category", label: x.filters[filter], title: x.filters[filter] });
  const back = crumbs.length > 1 ? crumbs[crumbs.length - 2]! : null;

  // ---- the list of towns of the département
  const townList = useMemo(() => {
    if (!loadedTowns) return [];
    const query = fold(townQuery.trim());
    const withCount = loadedTowns.map((item) => ({ item, count: placesByTown.get(item.code) ?? 0 }));
    if (query) {
      const starts = withCount.filter(({ item }) => fold(item.name).startsWith(query));
      const contains = withCount.filter(({ item }) => !fold(item.name).startsWith(query) && fold(item.name).includes(query));
      return [...starts, ...contains].slice(0, TOWN_LIST);
    }
    // towns with listed places first, then the largest
    return withCount.sort((a, b) => b.count - a.count || b.item.population - a.item.population).slice(0, TOWN_LIST);
  }, [loadedTowns, townQuery, placesByTown]);

  const weatherTarget = useMemo(() => {
    if (town) return town;
    if (department) return { name: department.name, lat: department.lat, lng: department.lng };
    return { name: "Paris", lat: 48.8566, lng: 2.3522 };
  }, [town, department]);
  const weather = useTownWeather(weatherTarget);
  const me = useMemo(() => (origin?.isMe ? { lat: origin.lat, lng: origin.lng } : null), [origin]);
  const sportName = (slug: string) => {
    const found = sports.find((item) => item.slug === slug);
    return found ? localizedName(found, locale) : slug;
  };
  const demoPartners = shown.some((place) => place.partner && place.isDemo);

  // room taken by the controls on top and by the list or the sheet below (on desktop the sheet is a panel on the left)
  const topRoom = town ? 150 : 100;
  const bottomRoom = activePlace ? 0 : level === "category" ? (shown.length ? 120 : 90) : level === "department" ? 150 : level === "region" ? 40 : 70;
  const padding = desktop
    ? { top: topRoom - 60, bottom: bottomRoom, left: activePlace ? 400 : 0, right: 40 }
    : { top: topRoom + 10, bottom: activePlace ? 210 : bottomRoom + 30, left: town ? -20 : -45, right: town ? -20 : -45 };

  return (
    <div
      className="relative h-[calc(100dvh-64px-60px-env(safe-area-inset-bottom))] overflow-hidden bg-sand md:h-[calc(100dvh-72px)]"
      data-testid="explore"
      data-level={activePlace ? "place" : level}
      data-sheet={activePlace ? snap : "closed"}
    >
      <div className="absolute inset-0">
        <MapView
          center={initial.town ?? department ?? { lat: 48.709, lng: 2.504 }}
          zoom={8.6}
          minZoom={5}
          markers={markers}
          cluster={false}
          activeId={activeId}
          onSelect={onSelect}
          me={me}
          focus={focus}
          pitched={pitched}
          frame={frame}
          onLeaveFrame={level === "region" ? undefined : leaveLevel}
          boundary={boundary}
          areas={areas}
          onAreaSelect={onAreaSelect}
          hideTownLabels={level === "region" || level === "department"}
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

      {/* ------------------------------------------------ top: search a town, where we are, what to show */}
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

        <nav aria-label={v.trail} className="pointer-events-auto flex max-w-[calc(100%-64px)] items-center gap-1.5 md:max-w-[640px]" data-testid="explore-trail">
          {back ? (
            <button type="button" onClick={() => goLevel(back.key)} aria-label={v.backTo(back.title)} title={v.back} className="bu-float press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink hover:border-ink" data-testid="explore-back">
              <ArrowLeft size={17} aria-hidden />
            </button>
          ) : null}
          <ol className="bu-float no-scrollbar flex h-10 min-w-0 items-center overflow-x-auto rounded-full px-1.5">
            {crumbs.map((crumb, index) => {
              const current = index === crumbs.length - 1;
              const canGo = !current;
              return (
                <li key={crumb.key} className="flex shrink-0 items-center">
                  {index > 0 ? <ChevronRight size={14} aria-hidden className="mx-0.5 shrink-0 text-faint" /> : null}
                  {canGo ? (
                    <button type="button" onClick={() => goLevel(crumb.key)} title={crumb.title} className="press inline-flex h-8 items-center rounded-full px-2.5 text-[13px] font-medium text-muted transition-colors hover:bg-sand2 hover:text-ink" data-testid={`crumb-${crumb.key}`}>
                      {crumb.label}
                    </button>
                  ) : (
                    <span aria-current="location" title={crumb.title} className="inline-flex h-8 items-center px-2.5 text-[13px] font-semibold text-ink" data-testid={`crumb-${crumb.key}`}>
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
            {opening ? (
              <li className="flex shrink-0 items-center px-2">
                <LoaderCircle size={15} className="animate-spin text-muted" aria-label={x.town.loading} />
              </li>
            ) : null}
          </ol>
        </nav>

        {town ? (
          <div className="no-scrollbar animate-fade-up pointer-events-auto relative -mx-3 flex items-center gap-2 overflow-x-auto px-3 pb-0.5 md:-mx-5 md:w-fit md:max-w-[100vw] md:px-5" role="group" aria-label={x.filtersLabel}>
            {filters.map((key) => (
              <Chip key={key} active={filter === key} onClick={() => pickFilter(key)} data-testid={`map-filter-${key}`}>
                <FilterIcon filter={key} />
                {x.filters[key]}
                <span className="tabular text-[12px] opacity-60">{byCategory[key]}</span>
              </Chip>
            ))}
          </div>
        ) : null}
      </div>

      {/* ------------------------------------------------ right: the weather, then the camera */}
      <div className={clsx("pointer-events-none absolute right-3 z-20 flex flex-col items-end gap-2 md:right-5 md:top-3", town ? "top-[168px]" : "top-[116px]")}>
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
        <button type="button" onClick={recentre} aria-label={x.controls.fit} title={x.controls.fit} className={clsx(controlClass, "pointer-events-auto")} data-testid="map-fit">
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

      {/* ------------------------------------------------ bottom: what to choose at this level (steps aside for the sheet) */}
      <div
        className={clsx("pointer-events-none absolute inset-x-0 bottom-0 z-20 pb-9 transition-[opacity,transform] duration-300 ease-out-soft", activePlace && "translate-y-3 opacity-0")}
        inert={Boolean(activePlace)}
      >
        {level === "region" ? (
          <div key="region" className="animate-fade-up">
            <p className="bu-float pointer-events-auto mx-3 mb-2 inline-flex h-9 items-center rounded-full px-3.5 text-[13px] font-medium text-ink2 md:mx-5" aria-live="polite" data-testid="explore-prompt">
              {v.chooseDepartment}
            </p>
            <div className="no-scrollbar pointer-events-auto flex w-full max-w-fit gap-2 overflow-x-auto px-3 pb-1 md:px-5" role="group" aria-label={v.departmentsLabel} data-testid="department-list">
              {departments.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => chooseDepartment(item.code)}
                  className="bu-float press inline-flex h-11 shrink-0 items-center gap-2 rounded-full pl-1.5 pr-4 text-[13.5px] font-medium text-ink2 hover:border-ink hover:text-ink"
                  data-testid={`department-${item.code}`}
                >
                  <span className="stat flex h-8 min-w-8 items-center justify-center rounded-full bg-sand2 px-1.5 text-[13px] text-ink">{item.code}</span>
                  {item.name}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {level === "department" && department ? (
          <div key={`dep-${department.code}`} className="animate-fade-up pointer-events-auto mx-3 max-w-[560px] md:mx-5">
            <div className="bu-float rounded-[24px] p-3">
              <p className="px-1 text-[13px] font-medium text-ink2" aria-live="polite" data-testid="explore-prompt">
                {v.chooseTown(department.name)}
              </p>
              {townsFailed ? (
                <div className="mt-2 flex items-center gap-3 px-1">
                  <p className="min-w-0 flex-1 text-[13px] text-muted">{v.townsMissing}</p>
                  <button type="button" onClick={retryTowns} className="press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line2 px-3 text-[13px] font-semibold text-ink hover:border-ink">
                    <RotateCw size={14} aria-hidden />
                    {v.retry}
                  </button>
                </div>
              ) : !loadedTowns ? (
                <p className="mt-2 flex items-center gap-2 px-1 text-[13px] text-muted">
                  <LoaderCircle size={15} className="animate-spin" aria-hidden />
                  {v.townsLoading}
                </p>
              ) : (
                <>
                  <label className="mt-2.5 flex h-11 items-center gap-2 rounded-full bg-sand2 px-3.5">
                    <Search size={16} aria-hidden className="shrink-0 text-muted" />
                    <span className="sr-only">{v.townFilter}</span>
                    <input
                      type="search"
                      value={townQuery}
                      onChange={(event) => setTownQuery(event.target.value)}
                      placeholder={v.townFilterPlaceholder}
                      autoComplete="off"
                      enterKeyHint="search"
                      className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
                      data-testid="town-filter"
                    />
                  </label>
                  {townList.length === 0 ? (
                    <p className="mt-2.5 px-1 text-[13px] text-muted">{v.noTown}</p>
                  ) : (
                    <ul className="no-scrollbar -mx-3 mt-2.5 flex gap-2 overflow-x-auto px-3 pb-0.5" aria-label={townQuery ? v.allTowns : v.townsWithPlaces} data-testid="town-list">
                      {townList.map(({ item, count }) => (
                        <li key={item.code} className="shrink-0">
                          <button
                            type="button"
                            onClick={() => chooseTown(item)}
                            className="press inline-flex h-10 items-center gap-2 rounded-full border border-line2 px-3.5 text-[13.5px] font-medium text-ink hover:border-ink"
                            data-testid="town-option"
                            data-town={item.name}
                          >
                            {item.name}
                            {count ? <span className="text-[12px] text-volt">{v.placesIn(count)}</span> : null}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          </div>
        ) : null}

        {level === "town" && town ? (
          <p key={`town-${town.code}`} className="bu-float animate-fade-up pointer-events-auto mx-3 inline-flex min-h-10 items-center rounded-full px-4 py-2 text-[13.5px] font-medium text-ink2 md:mx-5" aria-live="polite" data-testid="explore-prompt">
            {v.chooseCategory(town.name)}
          </p>
        ) : null}

        {level === "category" && town && filter ? (
          shown.length === 0 ? (
            <div key={`empty-${filter}`} className="bu-float animate-fade-up pointer-events-auto mx-3 flex max-w-[460px] items-center gap-3 rounded-[22px] p-3.5 md:mx-5" data-testid="map-empty">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink">
                <SearchX size={19} aria-hidden />
              </span>
              <p className="min-w-0 flex-1 text-[14px] leading-snug text-ink2" aria-live="polite">
                {x.town.empty[filter](town.name)} <span className="text-muted">{v.categoryEmptyHint}</span>
              </p>
            </div>
          ) : (
            <>
              <div className="mx-3 flex items-center md:mx-5">
                <p className="bu-float pointer-events-auto inline-flex h-9 min-w-0 items-center gap-2 rounded-full px-3.5 text-[12.5px] text-muted" aria-live="polite" data-testid="explore-count">
                  <span className="truncate font-semibold text-ink">{x.places[filter](shown.length)}</span>
                  {demoPartners ? (
                    <span className="inline-flex shrink-0" title={x.discover.demoPartners}>
                      <DemoBadge label={t.common.demo} />
                    </span>
                  ) : null}
                </p>
              </div>
              <div className="no-scrollbar pointer-events-auto mt-2 flex w-full max-w-fit snap-x scroll-px-3 gap-2.5 overflow-x-auto px-3 pb-1 md:scroll-px-5 md:px-5" role="group" aria-label={x.town.list(town.name)} data-testid="explore-rail">
                {shown.map((place) => (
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
                    detail={[place.address ?? place.city, place.distanceKm != null ? formatDistance(place.distanceKm, locale) : null].filter(Boolean).join(" · ")}
                  />
                ))}
              </div>
            </>
          )
        ) : null}
      </div>

      {/* ------------------------------------------------ the sheet of the selected place */}
      {sheetItem ? (
        <MapSheet
          item={{ type: "place", place: sheetItem }}
          open={Boolean(activePlace)}
          onClose={closeSheet}
          onExited={() => setClosing(null)}
          onSnap={setSnap}
          from={origin ? { me: Boolean(origin.isMe), name: origin.name } : null}
          sportName={sportName}
          resumeReview={initial.review && sheetItem.id === initial.activeId}
        />
      ) : null}
    </div>
  );
}
