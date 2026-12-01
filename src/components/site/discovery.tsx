"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { ArrowUpRight, BadgePercent, ChevronDown, ChevronRight, GraduationCap, LayoutGrid, List, LocateFixed, Map as MapIcon, SearchX, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { PlaceIcon } from "@/components/brand/kind-icon";
import { SportIcon } from "@/components/brand/sport-icon";
import { CoachRow } from "@/components/coach/coach-card";
import { MapPreview, findPreview } from "@/components/map/map-preview";
import { MapView } from "@/components/map/map-view";
import { buildMarkers } from "@/components/map/markers";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Sheet } from "@/components/ui/sheet";
import { familyName, familyOfSport, findFamily, groupSports } from "@/lib/disciplines";
import { coachLanguageLabel, placeHref } from "@/lib/domain";
import { mapHref } from "@/lib/explore";
import { formatDistance, formatPrice } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { PRICE_OPTIONS, RADIUS_OPTIONS, type CoachCard, type SessionPlace, type VenueCard } from "@/lib/search";
import { buildSearchUrl, countActiveFilters, DEFAULT_SEARCH_PLACE, type Availability, type SearchState } from "@/lib/search-params";
import { useMediaQuery } from "@/lib/use-media-query";
import { CityCombobox } from "./city-combobox";

type Sport = { id: string; slug: string; name_fr: string; name_en: string; icon: string; group_key: string | null };

type Props = {
  state: SearchState;
  sports: Sport[];
  coaches: CoachCard[];
  venues: VenueCard[];
  favoriteIds: string[];
  signedIn: boolean;
  /** How many coaches each discipline would give, the other filters staying as they are. */
  sportCounts: Record<string, number>;
  /** How many coaches teach each discipline on the whole marketplace: zero means « Bientôt ». */
  sportTotals: Record<string, number>;
  /** Languages spoken by the coaches around, most common first. */
  languages: { key: string; label: string; count: number }[];
};

const AVAILABILITIES: Availability[] = ["today", "week", "weekend"];
const PLACES: SessionPlace[] = ["home", "gym", "outdoor", "online", "company"];
const RESET: Partial<SearchState> = {
  sport: null,
  family: null,
  radiusKm: null,
  maxPrice: null,
  availability: null,
  location: null,
  language: null,
  sap: false,
  diploma: false,
  monthly: false,
  sort: "distance",
  showVenues: true,
  place: DEFAULT_SEARCH_PLACE,
};

/** Height of the results sheet that stays visible over the map on phones. */
const PEEK = 222;

const selectClass =
  "h-12 cursor-pointer appearance-none rounded-2xl border border-line2 bg-sand pl-4 pr-9 text-[14px] font-medium text-ink outline-none transition hover:border-ink focus:border-volt";

/** A native select (quick to use, and what assistive tech expects) with the kit's look. */
function QuickSelect({ label, value, onChange, testId, children }: { label: string; value: string; onChange: (value: string) => void; testId: string; children: ReactNode }) {
  return (
    <span className="relative inline-flex">
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className={clsx(selectClass, value && "border-volt text-volt")} data-testid={testId}>
        {children}
      </select>
      <ChevronDown size={15} aria-hidden className={clsx("pointer-events-none absolute right-3 top-1/2 -translate-y-1/2", value ? "text-volt" : "text-muted")} />
    </span>
  );
}

/** A default choice (« peu importe ») reads as selected without being volt: volt is kept for filters that are really set. */
const DEFAULT_CHOICE = "!border-ink !bg-transparent !text-ink";

/** One block of the filter sheet. */
function FilterGroup({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="eyebrow text-muted">{title}</h3>
      {hint ? <p className="mt-1.5 text-[13px] leading-snug text-faint">{hint}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

/** A switch row: what it filters on, said in full, and a thumb that slides. */
function Toggle({ checked, onChange, label, hint, icon, testId }: { checked: boolean; onChange: (next: boolean) => void; label: string; hint?: string; icon?: ReactNode; testId?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      data-testid={testId}
      className="press flex w-full items-start gap-3.5 rounded-[20px] bg-sand px-4 py-3.5 text-left hover:bg-sand2"
    >
      {icon ? <span className={clsx("mt-0.5 shrink-0 transition-colors", checked ? "text-volt" : "text-muted")}>{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-semibold text-ink">{label}</span>
        {hint ? <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{hint}</span> : null}
      </span>
      <span aria-hidden className={clsx("relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors duration-200", checked ? "bg-volt" : "bg-line2")}>
        <span className={clsx("absolute left-0.5 top-0.5 h-6 w-6 rounded-full transition-transform duration-200 ease-spring", checked ? "translate-x-5 bg-black" : "bg-ink3")} />
      </span>
    </button>
  );
}

/** Rows shaped like results, shown while a new search is on its way. */
function ResultSkeleton({ rows = 4, compact }: { rows?: number; compact?: boolean }) {
  return (
    <>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} aria-hidden className={clsx("flex gap-3.5 rounded-[22px] p-2.5", compact && "w-[300px] shrink-0 bg-sand")}>
          <div className={clsx("skeleton shrink-0 !rounded-[16px]", compact ? "h-[92px] w-[76px]" : "h-[116px] w-[94px]")} />
          <div className="flex min-w-0 flex-1 flex-col gap-2.5 py-1.5">
            <div className="skeleton h-5 w-3/5" />
            <div className="skeleton h-3.5 w-4/5" />
            <div className="skeleton h-3.5 w-2/5" />
            <div className="skeleton mt-auto h-5 w-1/4 self-end" />
          </div>
        </div>
      ))}
    </>
  );
}

export function Discovery({ state, sports, coaches, venues, favoriteIds, signedIn, sportCounts, sportTotals, languages }: Props) {
  const { t, locale } = useI18n();
  const s = t.site.search;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // The controls answer at once; the results follow when the server has them.
  const [view, setView] = useOptimistic(state);
  const [tab, setTab] = useState<"coaches" | "venues">("coaches");
  const [mobileView, setMobileView] = useState<"map" | "list">("map");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [recenter, setRecenter] = useState(0);
  const [dragY, setDragY] = useState<number | null>(null);
  const [headHeight, setHeadHeight] = useState(168);
  const phone = useMediaQuery("(max-width: 1023px)");
  const listRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const tilesRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number } | null>(null);
  /** A drag just ended: the click that follows it must not toggle the sheet a second time. */
  const dragged = useRef(false);

  const update = (patch: Partial<SearchState>) => {
    const next = { ...view, ...patch };
    setActiveId(null);
    startTransition(() => {
      setView(next);
      router.replace(buildSearchUrl(next), { scroll: false });
    });
  };

  // On phones the search header sits over the map: its height tells the sheet and the map where they start.
  useEffect(() => {
    const node = headRef.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setHeadHeight(node.offsetHeight));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // The chosen family and discipline are brought into view in their rows (they may sit far to the right).
  useEffect(() => {
    for (const row of [tilesRef.current, chipsRef.current]) {
      const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (!row || !chosen || row.scrollWidth <= row.clientWidth) continue;
      row.scrollTo({ left: Math.max(0, chosen.offsetLeft - row.clientWidth / 2 + chosen.offsetWidth / 2), behavior: "smooth" });
    }
  }, [view.sport, view.family]);

  const markers = useMemo(() => buildMarkers({ coaches, venues }, locale), [coaches, venues, locale]);
  const preview = findPreview(activeId, { coaches, venues });

  // A pin was chosen on the map: bring the matching card into view.
  const select = (id: string | null) => {
    setActiveId(id);
    if (!id) return;
    const isVenue = venues.some((venue) => venue.id === id);
    setTab(isVenue ? "venues" : "coaches");
    requestAnimationFrame(() => {
      for (const container of [listRef.current, railRef.current]) {
        container?.querySelector<HTMLElement>(`[data-item-id="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
    });
  };

  const fitKey = [
    state.sport,
    state.family,
    state.place.lat,
    state.place.lng,
    state.radiusKm,
    state.maxPrice,
    state.showVenues,
    state.availability,
    state.location,
    state.language,
    state.sap,
    state.diploma,
    state.monthly,
    coaches.length,
  ].join("|");
  // A new search clears the selected pin (derived during render, no effect needed).
  const [searchKey, setSearchKey] = useState(fitKey);
  if (searchKey !== fitKey) {
    setSearchKey(fitKey);
    setActiveId(null);
  }

  const activeFilters = countActiveFilters(view);
  const hasFilters = Boolean(view.sport || view.family || activeFilters || view.place.name !== DEFAULT_SEARCH_PLACE.name || view.place.isMe);

  // ---------------------------------------------------------------- disciplines: families, then their sub-categories

  const groups = useMemo(() => groupSports(sports), [sports]);
  const activeFamily = view.sport ? familyOfSport(sports, view.sport) : findFamily(view.family);
  const sportLabel = (slug: string | null) => {
    const sport = sports.find((item) => item.slug === slug);
    return sport ? localizedName(sport, locale) : null;
  };
  const familyCount = (key: string) => sports.filter((sport) => sport.group_key === key).reduce((sum, sport) => sum + (sportCounts[sport.slug] ?? 0), 0);

  // With a family open: its sub-categories. Otherwise the disciplines that have coaches around, busiest first.
  const subSports = activeFamily
    ? sports.filter((sport) => sport.group_key === activeFamily.key)
    : [...sports].filter((sport) => (sportCounts[sport.slug] ?? 0) > 0 || sport.slug === view.sport).sort((a, b) => (sportCounts[b.slug] ?? 0) - (sportCounts[a.slug] ?? 0));

  const tileClass = (active: boolean) =>
    clsx(
      "press flex h-[70px] w-[78px] shrink-0 snap-start flex-col items-center justify-center gap-1.5 rounded-[20px] px-1.5 text-center lg:h-[64px] lg:w-auto lg:[@media(max-height:800px)]:w-[78px]",
      active ? "bg-volt text-black" : "bg-sand text-ink2 hover:bg-sand2 hover:text-ink",
    );

  const familyTiles = (
    <div
      ref={tilesRef}
      className="no-scrollbar relative -mx-4 flex snap-x gap-2 overflow-x-auto px-4 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0 lg:[@media(max-height:800px)]:-mx-6 lg:[@media(max-height:800px)]:flex lg:[@media(max-height:800px)]:overflow-x-auto lg:[@media(max-height:800px)]:px-6"
      role="group"
      aria-label={s.families}
    >
      <button type="button" aria-pressed={!activeFamily && !view.sport} onClick={() => update({ sport: null, family: null })} className={tileClass(!activeFamily && !view.sport)} data-testid="family-all">
        <LayoutGrid size={20} aria-hidden />
        <span className="text-[11px] font-semibold leading-[1.15]">{s.allFamilies}</span>
      </button>
      {groups.map((group) => {
        // a sport that belongs to no family is its own tile
        const family = group.family;
        const lone = group.sports[0]!;
        const key = family ? family.key : lone.slug;
        const active = family ? activeFamily?.key === family.key : view.sport === lone.slug;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            onClick={() => update(family ? { family: active && !view.sport ? null : family.key, sport: null } : { sport: active ? null : lone.slug, family: null })}
            className={tileClass(active)}
            data-testid={`family-${key}`}
          >
            <SportIcon icon={family ? family.icon : lone.icon} size={20} />
            <span className="line-clamp-2 text-[11px] font-semibold leading-[1.15]">{family ? familyName(family, locale) : localizedName(lone, locale)}</span>
          </button>
        );
      })}
    </div>
  );

  const sportChips =
    subSports.length > 0 ? (
      <div ref={chipsRef} className="no-scrollbar relative -mx-4 flex gap-2 overflow-x-auto px-4 lg:-mx-6 lg:px-6" role="group" aria-label={activeFamily ? familyName(activeFamily, locale) : s.nearYou}>
        {activeFamily ? (
          <Chip size="sm" active={!view.sport} onClick={() => update({ sport: null, family: activeFamily.key })} data-testid="sport-all">
            {s.allOfFamily}
            <span className="tabular text-[11.5px] opacity-60">{familyCount(activeFamily.key)}</span>
          </Chip>
        ) : null}
        {subSports.map((sport) => {
          const active = view.sport === sport.slug;
          const count = sportCounts[sport.slug] ?? 0;
          // « Bientôt » is for a discipline nobody teaches yet, not for one the current filters empty
          const soon = (sportTotals[sport.slug] ?? 0) === 0;
          return (
            <Chip
              key={sport.id}
              size="sm"
              active={active}
              onClick={() => update(active ? { sport: null, family: sport.group_key } : { sport: sport.slug, family: null })}
              data-testid={`sport-${sport.slug}`}
              className={clsx(soon && !active && "opacity-55")}
            >
              <SportIcon icon={sport.icon} size={14} />
              {localizedName(sport, locale)}
              <span className={clsx("tabular text-[11.5px]", soon ? "font-semibold uppercase tracking-[0.06em] opacity-80" : "opacity-60")}>{soon ? s.soon : count}</span>
            </Chip>
          );
        })}
      </div>
    ) : null;

  // ---------------------------------------------------------------- the search row

  const filtersButton = (
    <button
      type="button"
      onClick={() => setFiltersOpen(true)}
      aria-label={activeFilters ? `${s.filters} · ${s.activeFilters(activeFilters)}` : s.filters}
      data-testid="filters-open"
      className={clsx(
        "press relative inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl border px-3.5 text-[14px] font-semibold",
        activeFilters > 0 ? "border-volt text-volt" : "border-line2 bg-sand text-ink hover:border-ink",
      )}
    >
      <SlidersHorizontal size={18} aria-hidden />
      <span className="max-sm:sr-only xl:sr-only">{s.filters}</span>
      {activeFilters > 0 ? <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-volt px-1 text-[11px] font-bold tabular text-black">{activeFilters}</span> : null}
    </button>
  );

  const searchRow = (
    <div className="flex items-center gap-2">
      <CityCombobox
        value={view.place}
        onChange={(place) => update({ place: { name: place.name, lat: place.lat, lng: place.lng, isMe: place.isMe } })}
        className="min-w-[132px] flex-1"
      />
      <div className="hidden items-center gap-2 xl:flex">
        <QuickSelect label={s.distance} value={view.radiusKm ? String(view.radiusKm) : ""} onChange={(value) => update({ radiusKm: value ? Number(value) : null })} testId="filter-radius">
          <option value="">{s.distance}</option>
          {RADIUS_OPTIONS.map((km) => (
            <option key={km} value={km}>
              {s.within(km)}
            </option>
          ))}
        </QuickSelect>
        <QuickSelect label={s.price} value={view.maxPrice ? String(view.maxPrice) : ""} onChange={(value) => update({ maxPrice: value ? Number(value) : null })} testId="filter-price">
          <option value="">{s.budgetShort}</option>
          {PRICE_OPTIONS.map((price) => (
            <option key={price} value={price}>
              {s.upTo(formatPrice(price * 100, locale))}
            </option>
          ))}
        </QuickSelect>
      </div>
      {filtersButton}
    </div>
  );

  // ---------------------------------------------------------------- what is switched on, one tap to switch it off

  const languageName = (key: string) => {
    const known = languages.find((language) => language.key === key);
    return coachLanguageLabel(known?.label ?? key, locale);
  };
  const activeChips: { key: string; label: string; clear: Partial<SearchState> }[] = [
    ...(view.radiusKm ? [{ key: "radius", label: s.within(view.radiusKm), clear: { radiusKm: null } }] : []),
    ...(view.maxPrice ? [{ key: "price", label: s.upTo(formatPrice(view.maxPrice * 100, locale)), clear: { maxPrice: null } }] : []),
    ...(view.availability ? [{ key: "availability", label: s.availabilityOptions[view.availability], clear: { availability: null } }] : []),
    ...(view.location ? [{ key: "location", label: s.locationOptions[view.location], clear: { location: null } }] : []),
    ...(view.language ? [{ key: "language", label: languageName(view.language), clear: { language: null } }] : []),
    ...(view.sap ? [{ key: "sap", label: s.taxCredit, clear: { sap: false } }] : []),
    ...(view.diploma ? [{ key: "diploma", label: s.diploma, clear: { diploma: false } }] : []),
    ...(view.monthly ? [{ key: "monthly", label: s.monthly, clear: { monthly: false } }] : []),
  ];
  const activeChipRow = (className?: string) =>
    activeChips.length > 0 ? (
      <ul className={clsx("flex flex-wrap gap-1.5", className)} data-testid="active-filters">
        {activeChips.map((chip) => (
          <li key={chip.key}>
            <button
              type="button"
              onClick={() => update(chip.clear)}
              aria-label={s.removeFilter(chip.label)}
              className="press inline-flex h-8 items-center gap-1.5 rounded-full bg-volt-soft pl-3 pr-2 text-[12.5px] font-semibold text-volt hover:bg-volt hover:text-black"
            >
              {chip.label}
              <X size={13} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    ) : null;

  // ---------------------------------------------------------------- results

  const venueRow = (venue: VenueCard, compact?: boolean) => (
    <Link
      key={venue.id}
      href={placeHref(venue)}
      data-item-id={venue.id}
      data-tone={venue.partner ? "partner" : "listed"}
      onMouseEnter={() => setActiveId(venue.id)}
      onMouseLeave={() => setActiveId(null)}
      className={clsx(
        "flex items-center gap-3.5 rounded-[22px] p-2.5 transition-colors duration-200",
        compact ? "w-[300px] shrink-0 snap-center bg-sand" : "hover:bg-sand/70",
        activeId === venue.id && "bg-sand ring-1 ring-inset ring-volt-line",
      )}
    >
      <span className="tone-soft flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px]">
        <PlaceIcon category={venue.category} size={22} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15.5px] font-semibold text-ink">{venue.name}</span>
        <span className="mt-0.5 block truncate text-[13px] text-muted">
          {[t.common.venueCategories[venue.category], venue.city, venue.distanceKm != null ? formatDistance(venue.distanceKm, locale) : null].filter(Boolean).join(" · ")}
        </span>
        <span className="mt-1.5 flex items-center gap-2 text-[12px] font-semibold">
          <span className={venue.partner ? "text-volt" : "text-faint"}>{venue.partner ? t.site.venues.partner : venue.claimed ? t.site.venues.claimed : t.site.venues.unclaimed}</span>
          {venue.isDemo ? <DemoBadge label={t.common.demo} /> : null}
        </span>
      </span>
      <ChevronRight size={18} aria-hidden className="shrink-0 text-faint" />
    </Link>
  );

  const items = tab === "coaches" ? coaches.length : venues.length;
  const chosenSport = sportLabel(view.sport) ?? (activeFamily ? familyName(activeFamily, locale) : null);
  const emptyTitle = tab === "venues" ? t.site.venues.empty : chosenSport && activeChips.length === 0 ? s.emptySport(chosenSport, view.place.name) : s.emptyTitle;
  const emptyText = tab === "venues" ? null : chosenSport && activeChips.length === 0 ? s.emptySportText : activeChips.length > 0 ? s.emptyHint : s.emptyText;

  const empty = (
    <div className="animate-fade-up flex flex-col items-center px-4 pb-6 pt-10 text-center" data-testid="results-empty">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sand text-ink2">
        <SearchX size={26} aria-hidden />
      </span>
      <h2 className="display mt-5 max-w-[18ch] text-[24px] leading-[1.05] text-ink">{emptyTitle}</h2>
      {emptyText ? <p className="mt-2.5 max-w-sm text-[14.5px] leading-relaxed text-muted">{emptyText}</p> : null}
      {tab === "coaches" ? activeChipRow("mt-5 justify-center") : null}
      {tab === "coaches" && hasFilters ? (
        <Button variant="secondary" className="mt-6" onClick={() => update(RESET)}>
          {s.seeAll}
        </Button>
      ) : null}
    </div>
  );

  const count = tab === "coaches" ? s.results(coaches.length) : s.venueResults(venues.length);

  // ---------------------------------------------------------------- the sheet of results, dragged between map and list (phones)

  const onGrabDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!phone) return;
    drag.current = { startY: event.clientY };
    dragged.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onGrabMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const delta = event.clientY - drag.current.startY;
    if (Math.abs(delta) > 6) dragged.current = true;
    // the sheet follows the finger, in the one direction that leads somewhere
    setDragY(mobileView === "map" ? Math.min(0, delta) : Math.max(0, delta));
  };
  const onGrabUp = () => {
    if (!drag.current) return;
    const moved = dragY ?? 0;
    if (mobileView === "map" && moved < -56) setMobileView("list");
    if (mobileView === "list" && moved > 56) setMobileView("map");
    drag.current = null;
    setDragY(null);
  };

  const sheetStyle = {
    "--head": `${headHeight}px`,
    "--results-y": mobileView === "map" ? `calc(100% - ${PEEK}px + ${dragY ?? 0}px)` : `${dragY ?? 0}px`,
  } as CSSProperties;

  return (
    <div className="relative h-[calc(100dvh-64px-60px-env(safe-area-inset-bottom))] overflow-hidden md:h-[calc(100dvh-72px)] lg:grid lg:grid-cols-[minmax(440px,560px)_1fr]" style={sheetStyle}>
      {/* ------------------------------------------------ map (behind everything on phones, right column on desktop) */}
      <div className="absolute inset-0 z-0 max-lg:[&_.maplibregl-ctrl-top-right]:hidden lg:relative lg:inset-auto lg:order-2 lg:h-full">
        <MapView
          center={state.place}
          zoom={12.5}
          markers={markers}
          activeId={activeId}
          onSelect={select}
          me={state.place.isMe ? state.place : null}
          fitKey={fitKey}
          recenterSignal={recenter}
          cluster="places"
          focusOnSelect
          padding={phone ? { top: headHeight + 12, bottom: PEEK + 8 } : undefined}
          clusterLabel={s.cluster}
          fallback={s.mapUnavailable}
          className="h-full w-full"
        />
        <button
          type="button"
          onClick={() => setRecenter((value) => value + 1)}
          aria-label={s.recenter}
          title={s.recenter}
          className="press absolute right-3 top-[calc(var(--head)+12px)] z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-line2 bg-paper text-ink hover:border-ink lg:top-[108px]"
        >
          <LocateFixed size={18} aria-hidden />
        </button>

        {/* desktop preview of the selected pin */}
        {preview ? (
          <div className="absolute bottom-6 left-6 z-10 hidden w-[380px] lg:block">
            <MapPreview item={preview} onClose={() => setActiveId(null)} />
          </div>
        ) : null}
      </div>

      {/* ------------------------------------------------ search and results: left column on desktop; a header and a sheet over the map on phones */}
      <div className="lg:order-1 lg:h-full lg:overflow-y-auto lg:border-r lg:border-line lg:bg-base">
        {/* on desktop this wrapper dissolves, so that the search row can stick to the top of the scrolling column */}
        <div ref={headRef} className="absolute inset-x-0 top-0 z-20 bg-base pb-3 lg:contents">
          <div className="hidden px-6 pt-7 lg:block">
            <div className="flex items-center justify-between gap-4">
              <p className="eyebrow text-volt">{s.eyebrow}</p>
              <Link href={mapHref({ layer: "coaches", sport: view.sport })} className="press inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink">
                <MapIcon size={14} aria-hidden />
                {s.fullMap}
                <ArrowUpRight size={14} aria-hidden />
              </Link>
            </div>
            <h1 className="display mt-3 text-[38px] uppercase leading-[0.92] text-ink">{s.title}</h1>
          </div>

          <div className="px-4 pt-3 lg:sticky lg:top-0 lg:z-20 lg:bg-base lg:px-6 lg:pb-3 lg:pt-5">{searchRow}</div>

          <div className="mt-3 space-y-2.5 px-4 lg:mt-1 lg:space-y-3 lg:px-6">
            {familyTiles}
            {sportChips}
          </div>
        </div>

        <section
          aria-label={s.title}
          className={clsx(
            "absolute inset-x-0 bottom-0 z-10 flex h-[calc(100%-var(--head))] translate-y-[var(--results-y)] flex-col rounded-t-[28px] border-t border-line2 bg-paper",
            dragY === null && "transition-transform duration-[420ms] ease-out-soft",
            mobileView === "list" && "max-lg:rounded-none max-lg:border-transparent",
            "lg:static lg:mt-5 lg:h-auto lg:translate-y-0 lg:rounded-none lg:border-line lg:bg-transparent",
          )}
          data-view={mobileView}
        >
          {/* phones: the handle the sheet is pulled by */}
          <div
            role="button"
            tabIndex={-1}
            aria-label={mobileView === "map" ? s.showList : s.showMap}
            onPointerDown={onGrabDown}
            onPointerMove={onGrabMove}
            onPointerUp={onGrabUp}
            onPointerCancel={onGrabUp}
            onClick={() => {
              if (!dragged.current) setMobileView((current) => (current === "map" ? "list" : "map"));
            }}
            className="flex h-6 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing lg:hidden"
          >
            <span aria-hidden className="h-1 w-10 rounded-full bg-line2" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 pb-2.5 lg:px-6 lg:pt-5">
            <div className={clsx("order-last w-full min-w-0 lg:order-none lg:w-auto", mobileView === "map" && "sr-only lg:not-sr-only")}>
              <p className="truncate text-[15px] font-semibold text-ink" data-testid="result-count" aria-live="polite">
                {count} <span className="font-normal text-muted">{s.near(state.place.name)}</span>
              </p>
              <p className="text-[12.5px] text-faint">{state.sort === "price" ? s.sortedByPrice : s.sortedByDistance}</p>
            </div>
            <div className="flex w-full shrink-0 items-center justify-between gap-2 lg:w-auto">
              <div className="inline-flex rounded-full bg-sand p-1 text-[13.5px] font-semibold" role="tablist">
                {(["coaches", "venues"] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    onClick={() => setTab(key)}
                    className={clsx("press h-9 rounded-full px-4", tab === key ? "bg-ink text-black" : "text-muted hover:text-ink")}
                  >
                    {key === "coaches" ? s.coaches : s.venues}
                    <span className="ml-1.5 tabular opacity-60">{key === "coaches" ? coaches.length : venues.length}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setMobileView((current) => (current === "map" ? "list" : "map"))}
                className="press inline-flex h-11 items-center gap-2 rounded-full bg-volt px-4 text-[13.5px] font-semibold text-black lg:hidden"
                data-testid="view-toggle"
              >
                {mobileView === "map" ? <List size={16} aria-hidden /> : <MapIcon size={16} aria-hidden />}
                {mobileView === "map" ? s.list : s.map}
              </button>
            </div>
            {tab === "coaches" ? activeChipRow(clsx("order-last w-full", mobileView === "map" && "max-lg:hidden")) : null}
          </div>

          {/* phone, map mode: results as a swipeable rail */}
          {mobileView === "map" ? (
            <div ref={railRef} className="no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-9 lg:hidden" aria-busy={pending}>
              {pending ? <ResultSkeleton rows={2} compact /> : null}
              {!pending && items === 0 ? (
                <p className="py-5 text-[14px] leading-relaxed text-muted">
                  {emptyTitle}{" "}
                  {hasFilters && tab === "coaches" ? (
                    <button type="button" onClick={() => update(RESET)} className="font-semibold text-ink underline underline-offset-4">
                      {s.seeAll}
                    </button>
                  ) : null}
                </p>
              ) : null}
              {!pending && tab === "coaches"
                ? coaches.map((coach) => (
                    <div key={coach.id} data-item-id={coach.id} className="w-[300px] shrink-0 snap-center">
                      <CoachRow coach={coach} t={t} locale={locale} favorite={favoriteIds.includes(coach.id)} signedIn={signedIn} active={activeId === coach.id} compact />
                    </div>
                  ))
                : null}
              {!pending && tab === "venues" ? venues.map((venue) => venueRow(venue, true)) : null}
            </div>
          ) : null}

          {/* desktop always, phone in list mode: the full list */}
          <div ref={listRef} className={clsx("min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-6 lg:block lg:overflow-visible lg:px-3.5", mobileView === "map" && "hidden")} aria-busy={pending}>
            {pending ? (
              <>
                <p className="sr-only" role="status">
                  {s.updating}
                </p>
                <ResultSkeleton />
              </>
            ) : (
              <>
                {items === 0 ? empty : null}
                {tab === "coaches" ? (
                  <div className="stagger space-y-1">
                    {coaches.map((coach) => (
                      <div key={coach.id} data-item-id={coach.id}>
                        <CoachRow coach={coach} t={t} locale={locale} favorite={favoriteIds.includes(coach.id)} signedIn={signedIn} active={activeId === coach.id} onHover={setActiveId} />
                      </div>
                    ))}
                  </div>
                ) : (
                  venues.map((venue) => venueRow(venue))
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {/* ------------------------------------------------ advanced filters */}
      <Sheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title={s.filters}
        closeLabel={t.common.actions.close}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => update(RESET)} data-testid="filters-reset">
              {s.reset}
            </Button>
            <Button block variant="accent" loading={pending} onClick={() => setFiltersOpen(false)} data-testid="filters-apply">
              {s.apply(coaches.length)}
            </Button>
          </div>
        }
      >
        <div className="stagger space-y-7 pb-2 pt-2">
          <FilterGroup title={s.sort}>
            {(["distance", "price"] as const).map((key) => (
              <Chip key={key} active={view.sort === key} className={key === "distance" && view.sort === key ? DEFAULT_CHOICE : undefined} onClick={() => update({ sort: key })} data-testid={`filter-sort-${key}`}>
                {s.sortOptions[key]}
              </Chip>
            ))}
          </FilterGroup>

          <FilterGroup title={s.distance}>
            {[null, ...RADIUS_OPTIONS].map((km) => (
              <Chip key={String(km)} active={view.radiusKm === km} className={km === null && view.radiusKm === null ? DEFAULT_CHOICE : undefined} onClick={() => update({ radiusKm: km })} data-testid={`filter-radius-${km ?? "any"}`}>
                {km ? s.within(km) : s.anyDistance}
              </Chip>
            ))}
          </FilterGroup>

          <FilterGroup title={s.budget}>
            {[null, ...PRICE_OPTIONS].map((price) => (
              <Chip key={String(price)} active={view.maxPrice === price} className={price === null && view.maxPrice === null ? DEFAULT_CHOICE : undefined} onClick={() => update({ maxPrice: price })} data-testid={`filter-price-${price ?? "any"}`}>
                {price ? s.upTo(formatPrice(price * 100, locale)) : s.anyPrice}
              </Chip>
            ))}
          </FilterGroup>

          <FilterGroup title={s.availability}>
            <Chip active={!view.availability} className={!view.availability ? DEFAULT_CHOICE : undefined} onClick={() => update({ availability: null })}>
              {s.anyAvailability}
            </Chip>
            {AVAILABILITIES.map((key) => (
              <Chip key={key} active={view.availability === key} onClick={() => update({ availability: key })} data-testid={`filter-availability-${key}`}>
                {s.availabilityOptions[key]}
              </Chip>
            ))}
          </FilterGroup>

          <FilterGroup title={s.location}>
            <Chip active={!view.location} className={!view.location ? DEFAULT_CHOICE : undefined} onClick={() => update({ location: null })}>
              {s.anyLocation}
            </Chip>
            {PLACES.map((key) => (
              <Chip key={key} active={view.location === key} onClick={() => update({ location: key })} data-testid={`filter-location-${key}`}>
                {s.locationOptions[key]}
              </Chip>
            ))}
          </FilterGroup>

          <FilterGroup title={s.language} hint={languages.length === 0 ? s.noLanguages : undefined}>
            {languages.length > 0 ? (
              <Chip active={!view.language} className={!view.language ? DEFAULT_CHOICE : undefined} onClick={() => update({ language: null })}>
                {s.anyLanguage}
              </Chip>
            ) : null}
            {languages.map((language) => (
              <Chip key={language.key} active={view.language === language.key} onClick={() => update({ language: language.key })} data-testid={`filter-language-${language.key}`}>
                {coachLanguageLabel(language.label, locale)}
                <span className="tabular text-[11.5px] opacity-60">{language.count}</span>
              </Chip>
            ))}
          </FilterGroup>

          <section>
            <h3 className="eyebrow text-muted">{s.guarantees}</h3>
            <div className="mt-3 space-y-2">
              <Toggle checked={view.sap} onChange={(next) => update({ sap: next })} label={s.sap} hint={s.sapHint} icon={<BadgePercent size={20} aria-hidden />} testId="filter-sap" />
              <Toggle checked={view.diploma} onChange={(next) => update({ diploma: next })} label={s.diploma} hint={s.diplomaHint} icon={<GraduationCap size={20} aria-hidden />} testId="filter-diploma" />
              <Toggle checked={view.monthly} onChange={(next) => update({ monthly: next })} label={s.monthly} hint={s.monthlyHint} testId="filter-monthly" />
            </div>
            <p className="mt-3 flex items-start gap-2 text-[12.5px] leading-snug text-faint">
              <ShieldCheck size={14} aria-hidden className="mt-px shrink-0 text-volt" />
              {s.allVerified}
            </p>
          </section>

          <Toggle checked={view.showVenues} onChange={(next) => update({ showVenues: next })} label={s.showVenues} testId="filter-venues" />
        </div>
      </Sheet>
    </div>
  );
}
