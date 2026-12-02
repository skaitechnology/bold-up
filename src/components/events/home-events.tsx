import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { EventIcon } from "@/components/brand/kind-icon";
import { ChipLink } from "@/components/ui/chip";
import { EVENT_KINDS } from "@/lib/domain";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import type { EventCard } from "@/lib/search";
import type { SearchPlace } from "@/lib/search-params";
import { EventTile } from "./event-card";
import { LocateEvents } from "./locate-link";
import { buildEventsUrl } from "./utils";

/** Two columns, two rows. */
const SHOWN = 4;

/** « Évènements autour de moi »: the nearest upcoming events, in two columns. The caller passes them sorted. */
export function HomeEvents({ events, place, t, locale }: { events: EventCard[]; place: SearchPlace; t: Dictionary; locale: Locale }) {
  const e = t.events;
  const kinds = EVENT_KINDS.filter((kind) => events.some((event) => event.kind === kind));
  return (
    <section aria-labelledby="home-events-title" className="mx-auto max-w-[1080px] px-6 py-12 md:px-8 md:py-20" data-testid="home-events">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 id="home-events-title" className="display text-[28px] text-ink md:text-[44px]">
            {t.search.events.title}
          </h2>
          <p className="mt-2 text-[14px] text-muted">{t.search.events.of(place.name)}</p>
        </div>
        <Link href="/evenements" className="press group hidden shrink-0 items-center gap-2 text-[14px] font-semibold text-ink md:inline-flex">
          {e.home.seeAll}
          <ArrowRight size={16} aria-hidden className="transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      </div>
      <LocateEvents />
      {kinds.length ? (
        <ul className="no-scrollbar -mx-6 mt-2 flex gap-2 overflow-x-auto px-6 md:mx-0 md:flex-wrap md:px-0">
          {kinds.map((kind) => (
            <li key={kind} className="shrink-0">
              <ChipLink size="sm" href={buildEventsUrl({ kind, place })}>
                <EventIcon kind={kind} size={14} className="text-muted" />
                {e.kindsPlural[kind]}
              </ChipLink>
            </li>
          ))}
        </ul>
      ) : null}
      {events.length === 0 ? (
        <p className="mt-6 border-y border-line py-10 text-center text-[15px] text-muted">{e.home.empty}</p>
      ) : (
        <ul className="stagger mt-6 grid grid-cols-2 gap-3 md:gap-5">
          {events.slice(0, SHOWN).map((event) => (
            <li key={event.id} className="min-w-0">
              <EventTile event={event} t={t} locale={locale} />
            </li>
          ))}
        </ul>
      )}
      <Link href="/evenements" className="press mt-4 inline-flex h-11 items-center gap-2 text-[14px] font-semibold text-ink md:hidden">
        {e.home.seeAll}
        <ArrowRight size={16} aria-hidden />
      </Link>
    </section>
  );
}
