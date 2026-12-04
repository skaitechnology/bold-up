"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { ChevronRight, LayoutGrid, Rows3, Search, SearchX, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PlaceIcon } from "@/components/brand/kind-icon";
import { CoachCard as CoachCardView, CoachRow } from "@/components/coach/coach-card";
import { EventRow, EventTile } from "@/components/events/event-card";
import { CityCombobox } from "@/components/site/city-combobox";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/misc";
import { RangeSlider } from "@/components/ui/range-slider";
import { Sheet } from "@/components/ui/sheet";
import { familyName, familySports, findFamily } from "@/lib/disciplines";
import { coachLanguageLabel, LEVELS, placeHref } from "@/lib/domain";
import { formatDistance, formatPrice } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { languageKey, MONTHLY_BUDGET_MAX, RADIUS_OPTIONS, searchCoaches, searchEvents, searchVenues, SESSION_BUDGET_MAX, type CoachCard, type EventCard, type SessionPlace, type VenueCard } from "@/lib/search";
import { availabilityWeekdays, buildSearchUrl, countActiveFilters, SEARCH_KINDS, type Availability, type SearchPlace, type SearchState } from "@/lib/search-params";
import { coachScore, eventScore, rank, searchKey, venueScore } from "@/lib/text-search";
import { VIEW_COOKIE, type ResultView } from "@/lib/result-view";
import { Categories, type CategorySport } from "./categories";

type Props = {
  initial: SearchState;
  /** Where « clear all » goes back to: the profile's town, else the launch area. */
  home: SearchPlace;
  initialView: ResultView;
  sports: CategorySport[];
  coaches: CoachCard[];
  venues: VenueCard[];
  events: EventCard[];
  favoriteIds: string[];
  signedIn: boolean;
  today: string;
  todayWeekday: number;
  languages: { key: string; label: string }[];
};

const AVAILABILITIES: Availability[] = ["today", "week", "weekend"];
const PLACES: SessionPlace[] = ["home", "gym", "outdoor", "online", "company"];
/** Results shown per kind before « show all ». */
const PREVIEW = 6;

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-3 text-[14px] font-semibold text-ink">{title}</h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, label, hint, disabled, testId }: { checked: boolean; onChange?: (next: boolean) => void; label: string; hint?: string; disabled?: boolean; testId?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange?.(!checked)} data-testid={testId} className="press flex w-full items-center gap-4 py-3 text-left disabled:cursor-default">
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-semibold text-ink">{label}</span>
        {hint ? <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{hint}</span> : null}
      </span>
      <span aria-hidden className={clsx("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200", checked ? "bg-volt" : "bg-line2", disabled && "opacity-60")}>
        <span className={clsx("absolute left-0.5 top-0.5 h-6 w-6 rounded-full transition-transform duration-200 ease-spring", checked ? "translate-x-5 bg-black" : "bg-white shadow")} />
      </span>
    </button>
  );
}

/** A place as a tile (grid) or a line (list). */
function PlaceResult({ venue, view }: { venue: VenueCard; view: ResultView }) {
  const { t, locale } = useI18n();
  const where = [venue.city, venue.distanceKm != null ? formatDistance(venue.distanceKm, locale) : null].filter(Boolean).join(" · ");
  return (
    <Link
      href={placeHref(venue)}
      data-testid="place-result"
      data-tone={venue.partner ? "partner" : "listed"}
      className={clsx("press group flex min-w-0 rounded-[22px] border border-line bg-paper transition-colors hover:border-line2", view === "grid" ? "h-full flex-col gap-4 p-4" : "items-center gap-4 p-3")}
    >
      <span className="tone-soft flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px]">
        <PlaceIcon category={venue.category} size={21} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={clsx("block text-[15px] font-semibold leading-tight text-ink", view === "grid" ? "line-clamp-2" : "truncate")}>{venue.name}</span>
        <span className="mt-1 block truncate text-[13px] text-muted">{t.common.venueCategories[venue.category]}</span>
        <span className="block truncate text-[13px] text-muted">{where}</span>
        {venue.partner || venue.isDemo ? (
          <span className="mt-2 flex flex-wrap items-center gap-2">
            {venue.partner ? <span className="text-[12px] font-semibold text-volt">{t.site.venues.partner}</span> : null}
            {venue.isDemo ? <DemoBadge label={t.common.demo} /> : null}
          </span>
        ) : null}
      </span>
      {view === "list" ? <ChevronRight size={18} aria-hidden className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5" /> : null}
    </Link>
  );
}

/**
 * The global search: one field over coaches, places and events, results grouped by kind, two
 * ways to lay them out, and every filter in one sheet. Filtering happens here, at once; the
 * address follows, so a search can be shared or reopened.
 */
export function SearchScreen({ initial, home, initialView, sports, coaches, venues, events, favoriteIds, signedIn, today, todayWeekday, languages }: Props) {
  const { t, locale } = useI18n();
  const s = t.search;
  const f = s.filters;
  const o = t.site.search;
  const [state, setState] = useState(initial);
  const [view, setView] = useState<ResultView>(initialView);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const query = useDeferredValue(state.q);
  const update = (patch: Partial<SearchState>) => setState((current) => ({ ...current, ...patch }));

  // the address bar follows, without a round trip to the server
  useEffect(() => {
    const timer = setTimeout(() => window.history.replaceState(window.history.state, "", buildSearchUrl(state)), 250);
    return () => clearTimeout(timer);
  }, [state]);

  const chooseView = (next: ResultView) => {
    setView(next);
    document.cookie = `${VIEW_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  };
  const reset = () => setState({ ...initial, q: "", kind: "all", sport: null, family: null, place: home, radiusKm: null, minPrice: null, maxPrice: null, minMonthly: null, maxMonthly: null, specialty: null, level: null, availability: null, location: null, language: null, sap: false, diploma: false, monthly: false, sort: "distance" });

  const specialties = useMemo(() => {
    const found = new Map<string, string>();
    for (const coach of coaches) for (const value of coach.specialties) if (!found.has(languageKey(value))) found.set(languageKey(value), value);
    return [...found.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [coaches]);

  const { place, radiusKm } = state;
  const found = useMemo(() => {
    const cents = (euros: number | null) => (euros == null ? null : euros * 100);
    const family = state.family ? familySports(sports, state.family) : null;
    const nameOf = (slug: string) => {
      const sport = sports.find((item) => item.slug === slug);
      return sport ? [sport.name_fr, sport.name_en] : [];
    };
    const slugs = state.sport ? [state.sport] : family;
    const coachList = rank(
      searchCoaches(coaches, {
        sport: state.sport,
        sports: family,
        center: place,
        radiusKm,
        minPriceCents: cents(state.minPrice),
        maxPriceCents: cents(state.maxPrice),
        minMonthlyCents: cents(state.minMonthly),
        maxMonthlyCents: cents(state.maxMonthly),
        specialty: state.specialty,
        level: state.level,
        weekdays: availabilityWeekdays(state.availability, todayWeekday),
        location: state.location,
        language: state.language,
        sapOnly: state.sap,
        diplomaOnly: state.diploma,
        monthlyOnly: state.monthly,
        sort: state.sort,
      }),
      (coach) => coachScore(coach, query),
    );
    const venueList = rank(
      searchVenues(venues, { center: place, radiusKm }).filter((venue) => !slugs || venue.sports.some((slug) => slugs.includes(slug))),
      (venue) => venueScore(venue, query, [t.common.venueCategories[venue.category], venue.partner ? t.site.venues.partner : "", ...venue.sports.flatMap(nameOf)]),
    );
    const eventList = rank(
      searchEvents(events, { center: place, radiusKm, today }).filter((event) => !slugs || (event.sportSlug != null && slugs.includes(event.sportSlug))),
      (event) => eventScore(event, query, [t.events.kinds[event.kind], ...(event.sportSlug ? nameOf(event.sportSlug) : [])]),
    );
    return { coaches: coachList, places: venueList, events: eventList };
  }, [coaches, venues, events, sports, state, place, radiusKm, query, today, todayWeekday, t]);

  const counts = { all: found.coaches.length + found.places.length + found.events.length, coaches: found.coaches.length, places: found.places.length, events: found.events.length };
  const activeFilters = countActiveFilters(state) + (state.sport || state.family ? 1 : 0);
  const shown = state.kind;
  const discipline = state.sport ? sports.find((item) => item.slug === state.sport) : null;
  const disciplineLabel = discipline ? localizedName(discipline, locale) : state.family ? familyName(findFamily(state.family)!, locale) : null;
  const idle = !searchKey(query) && activeFilters === 0 && shown === "all";
  const gridClass = view === "grid" ? "grid grid-cols-2 gap-x-3 gap-y-6 md:gap-x-5 md:gap-y-9" : "grid gap-2";
  const limit = (list: unknown[]) => (shown === "all" ? PREVIEW : list.length);
  const euros = (amount: number) => formatPrice(amount * 100, locale);
  const rangeLabel = (low: number, high: number, max: number) => (high >= max ? (low > 0 ? f.atLeast(euros(low)) : f.range(euros(0), f.noLimit(euros(max)))) : f.range(euros(low), euros(high)));

  const section = (kind: "coaches" | "places" | "events", list: { length: number }, body: ReactNode) =>
    list.length > 0 && (shown === "all" || shown === kind) ? (
      <section key={kind} aria-labelledby={`results-${kind}`} className="animate-fade-up" data-testid={`results-${kind}`}>
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id={`results-${kind}`} className="display text-[24px] text-ink md:text-[30px]">
            {s.kinds[kind]} <span className="tabular ml-1 text-[15px] font-semibold text-faint">{list.length}</span>
          </h2>
          {shown === "all" && list.length > PREVIEW ? (
            <button type="button" onClick={() => { update({ kind }); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="press shrink-0 text-[13.5px] font-semibold text-ink underline decoration-line2 underline-offset-[5px] hover:decoration-volt">
              {s.showAll(list.length)}
            </button>
          ) : null}
        </div>
        {body}
      </section>
    ) : null;

  return (
    <div className="mx-auto max-w-[760px] px-5 pb-20 pt-5 md:px-8 md:pt-10">
      <h1 className="sr-only">{s.title}</h1>
      <div className="sticky top-16 z-30 -mx-5 bg-base/90 px-5 pb-3 pt-2 backdrop-blur-xl md:top-[72px] md:-mx-8 md:px-8">
        <form role="search" onSubmit={(event) => { event.preventDefault(); inputRef.current?.blur(); }} className="flex items-center gap-2">
          <label className="flex h-14 min-w-0 flex-1 items-center gap-3 rounded-full border border-line2 bg-sand pl-5 pr-2 transition-colors focus-within:border-volt">
            <Search size={20} aria-hidden className="shrink-0 text-ink" />
            <span className="sr-only">{s.placeholder}</span>
            <input ref={inputRef} type="search" enterKeyHint="search" autoComplete="off" value={state.q} maxLength={80} onChange={(event) => update({ q: event.target.value })} placeholder={s.placeholder} data-testid="search-input" className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none [&::-webkit-search-cancel-button]:hidden" />
            {state.q ? (
              <button type="button" aria-label={s.clear} onClick={() => { update({ q: "" }); inputRef.current?.focus(); }} className="press flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted hover:text-ink">
                <X size={18} aria-hidden />
              </button>
            ) : null}
          </label>
          <button type="button" onClick={() => setFiltersOpen(true)} aria-label={activeFilters ? `${f.title} · ${o.activeFilters(activeFilters)}` : f.title} data-testid="filters-open" className={clsx("press relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border", activeFilters ? "border-volt text-volt" : "border-line2 bg-sand text-ink hover:border-ink")}>
            <SlidersHorizontal size={20} aria-hidden />
            {activeFilters ? <span className="animate-scale-in absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-volt px-1 text-[11px] font-bold text-black ring-2 ring-base">{activeFilters}</span> : null}
          </button>
        </form>
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="no-scrollbar -ml-5 flex gap-2 overflow-x-auto pl-5" role="group" aria-label={s.kindsLabel}>
            {/* no « Tout » chip: with none lit everything is shown, and tapping the lit one shows everything again */}
            {SEARCH_KINDS.filter((kind) => kind !== "all").map((kind) => (
              <Chip key={kind} size="sm" active={shown === kind} onClick={() => update({ kind: shown === kind ? "all" : kind })} data-testid={`search-kind-${kind}`}>
                {s.kinds[kind]}
                <span className="tabular text-[11.5px] opacity-60">{counts[kind]}</span>
              </Chip>
            ))}
          </div>
          <div role="group" aria-label={s.view.label} className="flex shrink-0 rounded-full border border-line2 p-0.5">
            {(["grid", "list"] as const).map((key) => {
              const Icon = key === "grid" ? LayoutGrid : Rows3;
              return (
                <button key={key} type="button" aria-label={s.view[key]} title={s.view[key]} aria-pressed={view === key} onClick={() => chooseView(key)} data-testid={`view-${key}`} className={clsx("press flex h-9 w-9 items-center justify-center rounded-full", view === key ? "bg-ink text-paper" : "text-muted hover:text-ink")}>
                  <Icon size={16} aria-hidden />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <p className="mt-3 text-[13.5px] text-muted" aria-live="polite" data-testid="result-count">
        {shown === "coaches" ? o.results(counts.coaches) : s.results(counts[shown])} {o.near(place.isMe ? o.aroundMe : place.name)}
        {disciplineLabel ? (
          <button type="button" onClick={() => update({ sport: null, family: null })} aria-label={o.removeFilter(disciplineLabel)} className="press ml-2 inline-flex h-7 items-center gap-1 rounded-full bg-volt-soft px-2.5 align-middle text-[12.5px] font-semibold text-volt">
            {disciplineLabel}
            <X size={12} aria-hidden />
          </button>
        ) : null}
      </p>

      {idle ? (
        <section className="mt-6" aria-labelledby="search-categories">
          <h2 id="search-categories" className="mb-3 text-[14px] font-semibold text-ink">
            {s.categories}
          </h2>
          <Categories sports={sports} sport={state.sport} family={state.family} onChange={(next) => update({ ...next, kind: "coaches" })} />
        </section>
      ) : null}

      <div className="mt-8 space-y-12">
        {counts[shown] === 0 ? (
          <EmptyState icon={SearchX} title={s.emptyTitle} text={s.emptyText} action={<Button variant="secondary" onClick={reset}>{s.resetAll}</Button>} />
        ) : null}
        {section(
          "coaches",
          found.coaches,
          <ul className={gridClass}>
            {found.coaches.slice(0, limit(found.coaches)).map((coach, index) => (
              <li key={coach.id} className="min-w-0">
                {view === "grid" ? (
                  <CoachCardView coach={coach} t={t} locale={locale} favorite={favoriteIds.includes(coach.id)} signedIn={signedIn} eager={index < 2} />
                ) : (
                  <CoachRow coach={coach} t={t} locale={locale} favorite={favoriteIds.includes(coach.id)} signedIn={signedIn} />
                )}
              </li>
            ))}
          </ul>,
        )}
        {section(
          "places",
          found.places,
          <ul className={view === "grid" ? "grid grid-cols-2 gap-3 md:gap-5" : "grid gap-2"}>
            {found.places.slice(0, limit(found.places)).map((venue) => (
              <li key={venue.id} className="min-w-0">
                <PlaceResult venue={venue} view={view} />
              </li>
            ))}
          </ul>,
        )}
        {section(
          "events",
          found.events,
          <ul className={view === "grid" ? "grid grid-cols-2 gap-3 md:gap-5" : "divide-y divide-line border-y border-line"}>
            {found.events.slice(0, limit(found.events)).map((event) => (
              <li key={event.id} className="min-w-0">
                {view === "grid" ? <EventTile event={event} t={t} locale={locale} /> : <EventRow event={event} t={t} locale={locale} today={today} />}
              </li>
            ))}
          </ul>,
        )}
      </div>

      <Sheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title={f.title}
        closeLabel={t.common.actions.close}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={reset} data-testid="filters-reset">
              {s.resetAll}
            </Button>
            <Button block onClick={() => setFiltersOpen(false)} data-testid="filters-apply">
              {f.apply(counts[shown])}
            </Button>
          </div>
        }
      >
        <div className="space-y-8 pb-3 pt-2">
          <section>
            <h3 className="mb-3 text-[14px] font-semibold text-ink">{f.place}</h3>
            <CityCombobox value={place} onChange={(next) => update({ place: { name: next.name, lat: next.lat, lng: next.lng, isMe: next.isMe } })} />
          </section>
          <Group title={f.distance}>
            {[null, ...RADIUS_OPTIONS].map((km) => (
              <Chip key={String(km)} size="sm" active={radiusKm === km} quiet={km === null} onClick={() => update({ radiusKm: km })} data-testid={`filter-radius-${km ?? "any"}`}>
                {km ? o.within(km) : f.anywhere}
              </Chip>
            ))}
          </Group>
          <section>
            <h3 className="mb-3 text-[14px] font-semibold text-ink">{f.discipline}</h3>
            <Categories sports={sports} sport={state.sport} family={state.family} onChange={update} columns={false} />
          </section>
          <section className="space-y-6">
            <RangeSlider label={f.session} max={SESSION_BUDGET_MAX} step={5} value={[state.minPrice ?? 0, state.maxPrice ?? SESSION_BUDGET_MAX]} onChange={([low, high]) => update({ minPrice: low || null, maxPrice: high >= SESSION_BUDGET_MAX ? null : high })} valueLabel={rangeLabel(state.minPrice ?? 0, state.maxPrice ?? SESSION_BUDGET_MAX, SESSION_BUDGET_MAX)} minLabel={f.minimum} maxLabel={f.maximum} testId="filter-session-price" />
            <RangeSlider label={f.monthly} max={MONTHLY_BUDGET_MAX} step={10} value={[state.minMonthly ?? 0, state.maxMonthly ?? MONTHLY_BUDGET_MAX]} onChange={([low, high]) => update({ minMonthly: low || null, maxMonthly: high >= MONTHLY_BUDGET_MAX ? null : high })} valueLabel={rangeLabel(state.minMonthly ?? 0, state.maxMonthly ?? MONTHLY_BUDGET_MAX, MONTHLY_BUDGET_MAX)} minLabel={f.minimum} maxLabel={f.maximum} testId="filter-monthly-price" />
          </section>
          <section className="divide-y divide-line border-y border-line">
            <Toggle checked disabled label={f.verified} hint={f.verifiedHint} testId="filter-verified" />
            <Toggle checked={state.sap} onChange={(next) => update({ sap: next })} label={f.sap} hint={f.sapHint} testId="filter-sap" />
            <Toggle checked={state.diploma} onChange={(next) => update({ diploma: next })} label={o.diploma} hint={o.diplomaHint} testId="filter-diploma" />
          </section>
          <Group title={f.level}>
            {[null, ...LEVELS].map((key) => (
              <Chip key={String(key)} size="sm" active={state.level === key} quiet={key === null} onClick={() => update({ level: key })} data-testid={`filter-level-${key ?? "any"}`}>
                {key ? t.common.levels[key] : f.any}
              </Chip>
            ))}
          </Group>
          {specialties.length ? (
            <Group title={f.specialty}>
              {specialties.map(([key, label]) => (
                <Chip key={key} size="sm" active={state.specialty === key} onClick={() => update({ specialty: state.specialty === key ? null : key })} data-testid="filter-specialty">
                  {label}
                </Chip>
              ))}
            </Group>
          ) : null}
          <Group title={o.availability}>
            {[null, ...AVAILABILITIES].map((key) => (
              <Chip key={String(key)} size="sm" active={state.availability === key} quiet={key === null} onClick={() => update({ availability: key })} data-testid={`filter-availability-${key ?? "any"}`}>
                {key ? o.availabilityOptions[key] : f.any}
              </Chip>
            ))}
          </Group>
          <Group title={o.location}>
            {[null, ...PLACES].map((key) => (
              <Chip key={String(key)} size="sm" active={state.location === key} quiet={key === null} onClick={() => update({ location: key })} data-testid={`filter-location-${key ?? "any"}`}>
                {key ? o.locationOptions[key] : f.any}
              </Chip>
            ))}
          </Group>
          {languages.length ? (
            <Group title={o.language}>
              {languages.map((language) => (
                <Chip key={language.key} size="sm" active={state.language === language.key} onClick={() => update({ language: state.language === language.key ? null : language.key })}>
                  {coachLanguageLabel(language.label, locale)}
                </Chip>
              ))}
            </Group>
          ) : null}
          <Group title={o.sort}>
            {(["distance", "price"] as const).map((key) => (
              <Chip key={key} size="sm" active={state.sort === key} quiet={key === "distance"} onClick={() => update({ sort: key })} data-testid={`filter-sort-${key}`}>
                {o.sortOptions[key]}
              </Chip>
            ))}
          </Group>
          <p className="flex items-start gap-2 text-[12.5px] leading-snug text-muted">
            <ShieldCheck size={14} aria-hidden className="mt-px shrink-0 text-volt" />
            {f.coachOnly}
          </p>
        </div>
      </Sheet>
    </div>
  );
}
