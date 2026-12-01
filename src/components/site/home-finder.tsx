"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { ArrowRight, Map as MapIcon, Search, ShieldCheck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { EventIcon, PlaceIcon } from "@/components/brand/kind-icon";
import { SportIcon } from "@/components/brand/sport-icon";
import { buildEventsUrl } from "@/components/events/utils";
import { buildClubUrl, buildSpotUrl } from "@/components/places/params";
import { Button, buttonClass } from "@/components/ui/button";
import { Chip, chipClass } from "@/components/ui/chip";
import { Meter } from "@/components/ui/motion";
import { Sheet } from "@/components/ui/sheet";
import { groupSports } from "@/lib/disciplines";
import { EVENT_KINDS, type EventKind } from "@/lib/domain";
import { mapHref, type ExploreLayer } from "@/lib/explore";
import { formatPrice } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import { PRICE_OPTIONS, RADIUS_OPTIONS, searchCoaches, type CoachCard, type CoachSort, type EventPeriod, type SessionPlace, type SportRef } from "@/lib/search";
import { availabilityWeekdays, buildSearchUrl, DEFAULT_SEARCH_PLACE, type Availability, type SearchPlace } from "@/lib/search-params";
import { useMediaQuery } from "@/lib/use-media-query";
import { CityCombobox } from "./city-combobox";

/** A discipline as the finder needs it: the sport and, when it has one, its family. */
export type FinderSport = SportRef & { group_key?: string | null };

type Kind = "coach" | "club" | "spot" | "event";
const KINDS: Kind[] = ["coach", "club", "spot", "event"];
const KIND_LAYER: Record<Kind, ExploreLayer> = { coach: "coaches", club: "clubs", spot: "spots", event: "events" };
const AVAILABILITIES: Availability[] = ["today", "week", "weekend"];
const LOCATIONS: SessionPlace[] = ["home", "gym", "outdoor", "online", "company"];
/** Disciplines offered as one-tap shortcuts under the call to action. */
const QUICK_COUNT = 8;

function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  const className = "eyebrow mb-3 block text-muted";
  return htmlFor ? (
    <label htmlFor={htmlFor} className={className}>
      {children}
    </label>
  ) : (
    <p className={className}>{children}</p>
  );
}

function Group({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className} role="group" aria-label={label}>
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/**
 * The home page's one question — « Trouver mon COACH » — and its one big button, which
 * opens the whole search in place: discipline families and their sub-categories, then
 * where, radius, budget, availability, place of session and sort. The same panel also
 * finds a club, a street workout spot or an event.
 *
 * On a phone the panel is a bottom sheet; from tablet width it unfolds under the headline.
 */
export function HomeFinder({
  sports,
  coaches,
  todayWeekday,
  lead,
  aside,
}: {
  sports: FinderSport[];
  coaches: CoachCard[];
  /** ISO weekday in Paris (1 = Monday), for the « Aujourd'hui » availability. */
  todayWeekday: number;
  /** A line of context above the headline, from tablet width up (plain text: the finder draws it). */
  lead?: string;
  /** Shown beside the headline on wide screens (the day at a glance). */
  aside?: ReactNode;
}) {
  const { t, locale } = useI18n();
  const h = t.explore.home;
  const f = t.explore.search;
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const wide = useMediaQuery("(min-width: 768px)");

  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("coach");
  const [sport, setSport] = useState<string | null>(null);
  const [family, setFamily] = useState<string | null>(null);
  const [place, setPlace] = useState<SearchPlace>(DEFAULT_SEARCH_PLACE);
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [location, setLocation] = useState<SessionPlace | null>(null);
  const [sap, setSap] = useState(false);
  const [sort, setSort] = useState<CoachSort>("distance");
  const [eventKind, setEventKind] = useState<EventKind | null>(null);
  const [period, setPeriod] = useState<EventPeriod | null>(null);

  const groups = useMemo(() => groupSports(sports), [sports]);
  const families = groups.filter((group) => group.family);
  const loose = groups.filter((group) => !group.family).flatMap((group) => group.sports);
  const familyLabel = (key: string) => {
    const found = families.find((group) => group.family?.key === key)?.family;
    return found ? (locale === "fr" ? found.fr : found.en) : "";
  };

  const toggle = () => {
    // keep the question in view above the panel that unfolds under it
    if (!open && wide) requestAnimationFrame(() => rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    setOpen((value) => !value);
  };
  const reset = () => {
    setSport(null);
    setFamily(null);
    setPlace(DEFAULT_SEARCH_PLACE);
    setRadiusKm(null);
    setMaxPrice(null);
    setAvailability(null);
    setLocation(null);
    setSap(false);
    setSort("distance");
    setEventKind(null);
    setPeriod(null);
  };

  const withDiscipline = kind === "coach" || kind === "club";
  const placeChosen = Boolean(place.isMe) || place.name !== DEFAULT_SEARCH_PLACE.name || radiusKm != null;
  // the five things that make a coach search precise (the prototype's « n / 5 »)
  const precision = [Boolean(sport || family), placeChosen, maxPrice != null, availability != null, location != null].filter(Boolean).length;
  const activeCount = precision + (sap ? 1 : 0) + (sort === "price" ? 1 : 0);

  const familySlugs = family ? (families.find((group) => group.family?.key === family)?.sports.map((item) => item.slug) ?? []) : null;
  const matches = useMemo(
    () =>
      searchCoaches(coaches, {
        sport,
        sports: sport ? null : familySlugs,
        center: place,
        radiusKm,
        maxPriceCents: maxPrice != null ? maxPrice * 100 : null,
        weekdays: availabilityWeekdays(availability, todayWeekday),
        location,
        sapOnly: sap,
      }).length,
    // familySlugs is derived from `family` and `sports`
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coaches, sport, family, sports, place, radiusKm, maxPrice, availability, todayWeekday, location, sap],
  );

  const href =
    kind === "coach"
      ? buildSearchUrl({ sport, family: sport ? null : family, place, radiusKm, maxPrice, availability, location, sap, sort })
      : kind === "club"
        ? buildClubUrl({ sport, place, radiusKm })
        : kind === "spot"
          ? buildSpotUrl({ place, radiusKm })
          : buildEventsUrl({ kind: eventKind, period, place, radiusKm });

  const chosenSport = sport ? sports.find((item) => item.slug === sport) : null;
  const summary = [chosenSport ? localizedName(chosenSport, locale) : family ? familyLabel(family) : null, placeChosen ? place.name : null, radiusKm ? t.site.search.within(radiusKm) : null]
    .filter(Boolean)
    .join(" · ");

  const sportChip = (item: FinderSport) => {
    const active = sport === item.slug;
    return (
      <Chip
        key={item.id}
        active={active}
        onClick={() => {
          setSport(active ? null : item.slug);
          setFamily(active ? null : (item.group_key ?? null));
        }}
        data-testid={`home-sport-${item.slug}`}
      >
        <SportIcon icon={item.icon} size={15} className={active ? undefined : "text-muted"} />
        {localizedName(item, locale)}
      </Chip>
    );
  };

  const body = (
    <div id="home-finder" data-testid="home-finder" className="space-y-7">
      {/* what are you looking for */}
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label={f.looking}>
        {KINDS.map((key) => (
          <Chip key={key} active={kind === key} onClick={() => setKind(key)} data-testid={`home-kind-${key}`}>
            {key === "coach" ? <Search size={15} aria-hidden /> : key === "event" ? <EventIcon kind="competition" size={15} /> : <PlaceIcon category={key === "club" ? "club" : "street_workout"} size={15} />}
            {f.kinds[key]}
          </Chip>
        ))}
      </div>

      {/* how precise the coach search is: fills as criteria are chosen */}
      {kind === "coach" ? (
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[13px] font-semibold text-ink">{f.precision}</p>
              <p className="stat text-[15px] text-ink">
                {precision}
                <span className="text-faint"> / 5</span>
              </p>
            </div>
            <Meter value={precision} max={5} label={f.precision} className="mt-2 !h-1.5" tone={precision ? "volt" : "white"} />
            <p className="mt-2 text-[12.5px] leading-snug text-muted">{f.precisionHint}</p>
          </div>
        </div>
      ) : null}

      {/* disciplines: families, each with its sub-categories */}
      {withDiscipline ? (
        <div role="group" aria-label={f.discipline}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="eyebrow text-muted">{f.discipline}</p>
            <Chip
              size="sm"
              active={!sport && !family}
              onClick={() => {
                setSport(null);
                setFamily(null);
              }}
            >
              {f.allDisciplines}
            </Chip>
          </div>
          {families.length ? (
            <ul className="grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
              {families.map((group) => {
                const item = group.family!;
                const whole = kind === "coach" && family === item.key && !sport;
                const name = locale === "fr" ? item.fr : item.en;
                return (
                  <li key={item.key} className="border-t border-line pt-4">
                    <button
                      type="button"
                      disabled={kind !== "coach"}
                      aria-pressed={kind === "coach" ? whole : undefined}
                      title={kind === "coach" ? f.wholeFamily(name) : undefined}
                      onClick={() => {
                        setSport(null);
                        setFamily(whole ? null : item.key);
                      }}
                      className="press group/family flex w-full items-center gap-3 text-left disabled:cursor-default"
                    >
                      <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors", whole ? "bg-volt text-black" : "bg-sand2 text-ink group-hover/family:bg-line2")}>
                        <SportIcon icon={item.icon} size={19} />
                      </span>
                      <span className="min-w-0">
                        <span className={clsx("display block truncate text-[17px]", whole ? "text-volt" : "text-ink")}>{name}</span>
                        <span className="mt-0.5 block text-[12px] text-faint">{f.subCount(group.sports.length)}</span>
                      </span>
                    </button>
                    <div className="mt-3 flex flex-wrap gap-2">{group.sports.map(sportChip)}</div>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {loose.length ? (
            <div className={clsx(families.length && "mt-5 border-t border-line pt-4")}>
              {families.length ? <p className="mb-3 text-[13px] font-semibold text-muted">{f.otherDisciplines}</p> : null}
              <div className="flex flex-wrap gap-2">{loose.map(sportChip)}</div>
            </div>
          ) : null}
        </div>
      ) : null}

      {kind === "event" ? (
        <div className="grid gap-7 md:grid-cols-2">
          <Group label={f.eventType}>
            <Chip active={!eventKind} onClick={() => setEventKind(null)}>
              {f.allTypes}
            </Chip>
            {EVENT_KINDS.map((key) => (
              <Chip key={key} active={eventKind === key} onClick={() => setEventKind(eventKind === key ? null : key)}>
                <EventIcon kind={key} size={15} className={eventKind === key ? undefined : "text-muted"} />
                {t.events.kinds[key]}
              </Chip>
            ))}
          </Group>
          <Group label={f.period}>
            {([null, "month", "quarter"] as const).map((key) => (
              <Chip key={String(key)} active={period === key} onClick={() => setPeriod(key)}>
                {f.periodOptions[key ?? "all"]}
              </Chip>
            ))}
          </Group>
        </div>
      ) : null}

      {/* where */}
      <div className="grid gap-7 md:grid-cols-2">
        <div>
          <Label htmlFor="home-city">{f.where}</Label>
          <CityCombobox value={place} onChange={(next) => setPlace({ name: next.name, lat: next.lat, lng: next.lng, isMe: next.isMe })} inputId="home-city" />
        </div>
        <Group label={f.radius}>
          <Chip active={!radiusKm} onClick={() => setRadiusKm(null)}>
            {f.anyRadius}
          </Chip>
          {RADIUS_OPTIONS.map((km) => (
            <Chip key={km} active={radiusKm === km} onClick={() => setRadiusKm(km)}>
              {t.site.search.within(km)}
            </Chip>
          ))}
        </Group>
      </div>

      {/* coach-only filters */}
      {kind === "coach" ? (
        <div className="grid gap-7 md:grid-cols-2">
          <Group label={f.budget}>
            <Chip active={!maxPrice} onClick={() => setMaxPrice(null)}>
              {f.anyBudget}
            </Chip>
            {PRICE_OPTIONS.map((price) => (
              <Chip key={price} active={maxPrice === price} onClick={() => setMaxPrice(price)}>
                {t.site.search.upTo(formatPrice(price * 100, locale))}
              </Chip>
            ))}
          </Group>
          <Group label={f.availability}>
            <Chip active={!availability} onClick={() => setAvailability(null)}>
              {f.anyAvailability}
            </Chip>
            {AVAILABILITIES.map((key) => (
              <Chip key={key} active={availability === key} onClick={() => setAvailability(key)}>
                {f.availabilityOptions[key]}
              </Chip>
            ))}
          </Group>
          <Group label={f.location}>
            <Chip active={!location} onClick={() => setLocation(null)}>
              {f.anyLocation}
            </Chip>
            {LOCATIONS.map((key) => (
              <Chip key={key} active={location === key} onClick={() => setLocation(key)}>
                {f.locationOptions[key]}
              </Chip>
            ))}
          </Group>
          <Group label={f.sort}>
            {(["distance", "price"] as const).map((key) => (
              <Chip key={key} active={sort === key} onClick={() => setSort(key)}>
                {f.sortOptions[key]}
              </Chip>
            ))}
          </Group>
          <div className="md:col-span-2">
            <Group label={f.taxCredit}>
              <Chip active={sap} onClick={() => setSap((value) => !value)}>
                {f.taxCreditOption}
              </Chip>
            </Group>
            <p className="mt-2 text-[12.5px] leading-snug text-muted">{f.taxCreditHint}</p>
          </div>
        </div>
      ) : null}

      <Link href={mapHref({ layer: KIND_LAYER[kind], sport: withDiscipline ? sport : null })} className={clsx(buttonClass({ variant: "ghost", size: "md" }), "-ml-3 md:hidden")}>
        <MapIcon size={17} aria-hidden />
        {f.onMap}
      </Link>
    </div>
  );

  const noMatch = kind === "coach" && matches === 0;
  const submit = (
    <Button size="lg" variant="accent" iconRight={noMatch ? undefined : ArrowRight} disabled={noMatch} onClick={() => router.push(href)} data-testid="home-search" className="max-md:flex-1">
      {kind === "coach" ? (noMatch ? f.noMatch : f.submitCount(matches)) : f.submit[kind]}
    </Button>
  );
  const clear = (
    <Button variant="ghost" onClick={reset} className="max-md:!px-4">
      {f.reset}
    </Button>
  );

  return (
    <div ref={rootRef} className="scroll-mt-[84px] md:scroll-mt-[96px]">
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:items-end lg:gap-14">
        <div className="min-w-0">
          {lead ? (
            <p className="eyebrow mb-5 hidden items-center gap-2 text-muted md:flex">
              <ShieldCheck size={14} aria-hidden className="text-volt" />
              {lead}
            </p>
          ) : null}
          <h1 className="display text-ink">
            <span className="block text-[clamp(34px,10.5vw,44px)] md:text-[64px] lg:text-[clamp(44px,5.2vw,72px)]">{h.findMy}</span>{" "}
            <span className="-ml-[0.04em] block text-[clamp(60px,21.5vw,100px)] leading-[0.86] text-volt md:text-[168px] lg:text-[clamp(96px,calc((100vw-580px)/4),188px)]">{h.coach}</span>
          </h1>

          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-controls="home-finder"
            aria-label={open ? h.closeSearch : h.openSearch}
            title={open ? h.closeSearch : h.openSearch}
            data-testid="home-search-open"
            className="press group mt-7 flex h-16 w-full items-center gap-3 rounded-full bg-volt pl-6 pr-2 text-left text-black shadow-glow hover:brightness-105 md:mt-9 md:h-[72px] md:max-w-[600px] md:pl-7"
          >
            <Search size={22} strokeWidth={2.4} aria-hidden className="shrink-0" />
            <span className="min-w-0 flex-1 truncate text-[16px] font-semibold md:text-[17px]">{summary || h.searchPrompt}</span>
            {activeCount && !open ? (
              <span className="tabular flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-black/85 px-2 text-[12px] font-bold text-volt" title={h.activeFilters(activeCount)}>
                {activeCount}
              </span>
            ) : null}
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-black text-volt transition-transform duration-300 ease-spring group-hover:scale-105 md:h-14 md:w-14">
              {open ? <X size={22} aria-hidden /> : <ArrowRight size={22} aria-hidden />}
            </span>
          </button>

          {/* one tap to a discipline, for those who already know */}
          {!open || !wide ? (
            <ul className="no-scrollbar -mx-6 mt-5 flex gap-2 overflow-x-auto px-6 md:mx-0 md:max-w-[640px] md:flex-wrap md:px-0" aria-label={h.quick}>
              {sports.slice(0, QUICK_COUNT).map((item) => (
                <li key={item.id} className="shrink-0">
                  <Link href={buildSearchUrl({ sport: item.slug })} className={chipClass({ size: "sm", className: "!border-line !bg-transparent !text-ink2 hover:!border-ink" })}>
                    <SportIcon icon={item.icon} size={14} className="text-muted" />
                    {localizedName(item, locale)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {aside ? <div className="hidden lg:block">{aside}</div> : null}
      </div>

      {wide ? (
        open ? (
          <div className="animate-fade-up mt-6 rounded-[28px] border border-line bg-paper p-7 lg:p-9">
            <div className="mb-7 flex items-start justify-between gap-6">
              <div>
                <h2 className="display text-[26px] text-ink">{f.title}</h2>
                <p className="mt-2 text-[14.5px] text-muted">{f.text}</p>
              </div>
              {clear}
            </div>
            {body}
            <div className="mt-8 flex items-center justify-between gap-4 border-t border-line pt-6">
              <p className="min-w-0 text-[13.5px] text-muted">{noMatch ? f.noMatchHint : null}</p>
              <div className="flex shrink-0 items-center gap-2">
                <Link href={mapHref({ layer: KIND_LAYER[kind], sport: withDiscipline ? sport : null })} className={buttonClass({ variant: "secondary", size: "lg" })}>
                  <MapIcon size={17} aria-hidden />
                  {f.onMap}
                </Link>
                {submit}
              </div>
            </div>
          </div>
        ) : null
      ) : (
        <Sheet
          open={open}
          onClose={() => setOpen(false)}
          title={f.title}
          description={f.text}
          closeLabel={t.common.actions.close}
          size="lg"
          footer={
            <div>
              {noMatch ? <p className="mb-3 text-[13px] text-muted">{f.noMatchHint}</p> : null}
              <div className="flex items-center gap-2">
                {clear}
                {submit}
              </div>
            </div>
          }
        >
          {body}
        </Sheet>
      )}
    </div>
  );
}
