import type { Metadata } from "next";
import Link from "next/link";
import { CalendarX2 } from "lucide-react";
import type { ReactNode } from "react";
import { EventIcon } from "@/components/brand/kind-icon";
import { EventRow } from "@/components/events/event-card";
import { EventsPlacePicker } from "@/components/events/events-place-picker";
import { listEventWebsites } from "@/components/events/links";
import { buildEventsUrl, hasEventFilters, parseEventParams, type EventsState } from "@/components/events/utils";
import { HomeMap } from "@/components/site/home-map";
import { SiteFooter } from "@/components/site/site-footer";
import { ButtonLink } from "@/components/ui/button";
import { ChipLink } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/misc";
import { listPublicEvents } from "@/lib/data/events";
import { getOwnPlace } from "@/lib/data/place";
import { EVENT_KINDS } from "@/lib/domain";
import { parisDateKey } from "@/lib/format";
import { intlLocale } from "@/lib/i18n/config";
import { getI18n } from "@/lib/i18n/server";
import { RADIUS_OPTIONS, searchEvents } from "@/lib/search";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
  const [{ t }, params] = await Promise.all([getI18n(), searchParams]);
  const state = parseEventParams(params);
  const title = state.kind ? `${t.events.kindsPlural[state.kind]} · ${state.place.name}` : `${t.events.metaTitle} · ${state.place.name}`;
  return { title, description: t.events.metaDescription, alternates: { canonical: "/evenements" } };
}

/** One labelled group of filter chips, kept on one line. */
function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-2" role="group" aria-label={label}>
      <p className="eyebrow mr-1 shrink-0 text-faint">{label}</p>
      {children}
    </div>
  );
}

export default async function EventsPage({ searchParams }: PageProps) {
  const [params, { t, locale }, all, websites] = await Promise.all([searchParams, getI18n(), listPublicEvents(), listEventWebsites()]);
  const e = t.events;
  const f = e.filters;
  const parsed = parseEventParams(params);
  // the address of the profile decides what is near, unless another place was asked for
  const own = params.ville || params.lat ? null : await getOwnPlace();
  const state = own ? { ...parsed, place: own } : parsed;
  const today = parisDateKey(new Date());

  const filters = { center: state.place, radiusKm: state.radiusKm, sport: state.sport, today, period: state.period, freeOnly: state.freeOnly, sort: state.sort };
  const events = searchEvents(all, { ...filters, kind: state.kind });
  // how many events each type would show with the other filters kept as they are
  const withoutKind = searchEvents(all, filters);
  const countOf = (kind: string) => withoutKind.filter((event) => event.kind === kind).length;
  // the very next date around here, whatever the filters: it gives the page its opening

  const url = (patch: Partial<EventsState>) => buildEventsUrl({ ...state, ...patch });

  // By date, the agenda is read month by month. By distance, it is one list, nearest first.
  type Group = { key: string; label: string | null; events: typeof events };
  const groups: Group[] = [];
  if (state.sort === "date") {
    const monthName = new Intl.DateTimeFormat(intlLocale(locale), { timeZone: "UTC", month: "long", year: "numeric" });
    for (const event of events) {
      const key = event.startsOn.slice(0, 7);
      const last = groups[groups.length - 1];
      if (last && last.key === key) last.events.push(event);
      else groups.push({ key, label: monthName.format(new Date(`${key}-15T12:00:00Z`)), events: [event] });
    }
  } else if (events.length) {
    groups.push({ key: "all", label: null, events });
  }

  return (
    <>
      {/* ------------------------------------------------------------ header */}
      <section className="bg-night relative isolate overflow-hidden border-b border-line">
        <div className="mx-auto grid max-w-[1320px] gap-10 px-6 pb-8 pt-8 md:px-8 md:pb-12 md:pt-12 ">
          <div className="min-w-0">
            <p className="eyebrow animate-fade-up text-volt">{e.eyebrow}</p>
            <h1 className="display animate-fade-up mt-4 text-[40px] text-ink sm:text-[48px] md:text-[60px]" style={{ animationDelay: "60ms" }}>
              {e.heading}
            </h1>
            <p className="animate-fade-up mt-5 max-w-xl text-[16px] leading-relaxed text-ink2 md:text-[17.5px]" style={{ animationDelay: "120ms" }}>
              {e.intro}
            </p>
            <div className="animate-fade-up mt-8 max-w-md" style={{ animationDelay: "180ms" }}>
              <p className="eyebrow mb-2.5 text-faint">{f.city}</p>
              <EventsPlacePicker state={state} label={f.city} />
            </div>
          </div>

        </div>
      </section>

      <div className="mx-auto max-w-[1320px] px-6 py-8 md:px-8 md:py-10">
        {/* ------------------------------------------------------------ filters */}
        <nav aria-label={f.label} className="space-y-4">
          <div className="no-scrollbar -mx-6 flex gap-2 overflow-x-auto px-6 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label={f.type}>
            {EVENT_KINDS.map((kind) => {
              const active = state.kind === kind;
              return (
                <ChipLink key={kind} href={url({ kind: active ? null : kind })} active={active} data-testid={`event-type-${kind}`}>
                  <EventIcon kind={kind} size={15} className={active ? undefined : "text-muted"} />
                  {e.kindsPlural[kind]}
                  <span className="tabular opacity-60">{countOf(kind)}</span>
                </ChipLink>
              );
            })}
          </div>

          {/* one line that scrolls sideways on phones, groups that wrap on desktop */}
          <div className="no-scrollbar -mx-6 flex items-center gap-x-7 overflow-x-auto border-t border-line px-6 pt-4 md:mx-0 md:flex-wrap md:gap-y-3 md:overflow-visible md:px-0">
            <FilterGroup label={f.period}>
              <ChipLink size="sm" href={url({ period: state.period === "month" ? null : "month" })} active={state.period === "month"} data-testid="event-period-month">
                {f.month}
              </ChipLink>
              <ChipLink size="sm" href={url({ period: state.period === "quarter" ? null : "quarter" })} active={state.period === "quarter"} data-testid="event-period-quarter">
                {f.quarter}
              </ChipLink>
            </FilterGroup>
            <FilterGroup label={f.radius}>
              {RADIUS_OPTIONS.map((km) => (
                <ChipLink key={km} size="sm" href={url({ radiusKm: state.radiusKm === km ? null : km })} active={state.radiusKm === km} data-testid={`event-radius-${km}`}>
                  {f.within(km)}
                </ChipLink>
              ))}
            </FilterGroup>
            <ChipLink size="sm" href={url({ freeOnly: !state.freeOnly })} active={state.freeOnly} data-testid="event-free">
              {f.free}
            </ChipLink>
            <FilterGroup label={f.sort}>
              <ChipLink size="sm" href={url({ sort: "date" })} active={state.sort === "date"} quiet>
                {f.sortDate}
              </ChipLink>
              <ChipLink size="sm" href={url({ sort: "distance" })} active={state.sort === "distance"} data-testid="event-sort-distance">
                {f.sortDistance}
              </ChipLink>
            </FilterGroup>
          </div>
        </nav>

        <div className="mt-9 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          <p className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-ink md:text-[26px]" data-testid="event-count" aria-live="polite">
            {e.results(events.length)} <span className="mt-1 block font-sans text-[15px] font-normal tracking-normal text-muted md:mt-0 md:inline">{e.near(state.place.name)}</span>
          </p>
          {hasEventFilters(state) ? (
            <Link href={buildEventsUrl({ place: state.place })} scroll={false} className="text-[13.5px] font-semibold text-ink underline decoration-line2 underline-offset-[5px] transition-colors hover:decoration-volt">
              {f.reset}
            </Link>
          ) : null}
        </div>

        {/* ------------------------------------------------------------ map + cards */}
        <div className={events.length ? "mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,40%)] lg:items-start lg:gap-8" : "mt-6"}>
          {/* no result, no map: an empty map would only push the explanation down */}
          {events.length ? (
            <section aria-label={e.mapTitle} className="h-[280px] overflow-hidden rounded-[28px] border border-line bg-sand md:h-[380px] lg:sticky lg:top-[96px] lg:order-2 lg:h-[calc(100dvh-128px)]">
              <HomeMap center={state.place} coaches={[]} venues={[]} events={events} />
            </section>
          ) : null}

          <div className="min-w-0 lg:order-1">
            {events.length === 0 ? (
              <EmptyState
                icon={CalendarX2}
                title={e.emptyTitle}
                text={e.emptyText}
                action={
                  <ButtonLink href={buildEventsUrl({ place: state.place })} variant="secondary">
                    {f.reset}
                  </ButtonLink>
                }
              />
            ) : (
              <div className="space-y-10">
                {groups.map((group) => (
                  <section key={group.key} aria-label={group.label ?? e.listTitle}>
                    {group.label ? (
                      <h2 className="eyebrow sticky top-[64px] z-10 -mx-6 border-b border-line bg-base/90 px-6 py-3 text-ink2 backdrop-blur md:top-[72px] md:mx-0 md:px-0">
                        <span className="capitalize-first inline-block">{group.label}</span> <span className="tabular ml-1.5 text-faint">{group.events.length}</span>
                      </h2>
                    ) : null}
                    <ul className={group.label ? "stagger divide-y divide-line" : "stagger divide-y divide-line border-t border-line"}>
                      {group.events.map((event) => (
                        <li key={event.id}>
                          <EventRow event={event} t={t} locale={locale} today={today} website={websites[event.id]} />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
