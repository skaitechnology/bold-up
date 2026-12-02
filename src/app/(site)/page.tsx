import Link from "next/link";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { CoachCard } from "@/components/coach/coach-card";
import { HomeEvents } from "@/components/events/home-events";
import { HomeDay } from "@/components/site/home-day";
import { HomeSearchBar } from "@/components/site/home-search-bar";
import { SiteFooter } from "@/components/site/site-footer";
import { buttonClass } from "@/components/ui/button";
import { Carousel } from "@/components/ui/carousel";
import { getSessionUser } from "@/lib/auth/session";
import { getFavoriteCoachIds, listPublicCoaches } from "@/lib/data/coaches";
import { listPublicEvents } from "@/lib/data/events";
import { getOwnPlace } from "@/lib/data/place";
import { demoToday } from "@/lib/demo/activity";
import { formatDateKey, parisDateKey } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { searchCoaches, searchEvents } from "@/lib/search";
import { buildSearchUrl, DEFAULT_SEARCH_PLACE } from "@/lib/search-params";

/** Cards in the carousel: enough to swipe, the rest is one tap away. */
const COACHES = 10;

export default async function HomePage() {
  const [{ t, locale }, user, own, allCoaches, allEvents] = await Promise.all([getI18n(), getSessionUser(), getOwnPlace(), listPublicCoaches(), listPublicEvents()]);
  const a = t.athlete.home;
  const h = t.search.home;
  const place = own ?? DEFAULT_SEARCH_PLACE;
  const today = parisDateKey(new Date());
  const coaches = searchCoaches(allCoaches, { center: place });
  const events = searchEvents(allEvents, { center: place, today, sort: "distance" });
  const favorites = user ? await getFavoriteCoachIds(user.id) : [];
  const coachHref = user?.role === "coach" ? "/pro" : user ? "/devenir-coach" : "/inscription?role=coach";
  const day = { day: demoToday(today), dateLabel: formatDateKey(today, locale, "short") };

  return (
    <>
      {/* ------------------------------------------------------------ the one question */}
      <section className="bg-night">
        <div className="mx-auto grid max-w-[1080px] gap-12 px-6 pb-12 pt-12 md:px-8 md:pb-20 md:pt-20 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center">
          <div className="stagger min-w-0">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-ink2">
              <ShieldCheck size={16} aria-hidden className="text-volt" />
              {h.verified}
            </p>
            <h1 className="mt-5">
              <span className="block text-[clamp(19px,5.3vw,34px)] font-medium tracking-tight text-ink2">{h.title}</span>{" "}
              <span className="display mt-2 block text-[clamp(52px,15vw,96px)] leading-[0.95] text-ink">{h.where}</span>
            </h1>
            <div className="mt-8">
              <HomeSearchBar />
            </div>
          </div>
          <HomeDay compact className="lg:hidden" {...day} />
          <HomeDay className="hidden lg:block" {...day} />
        </div>
      </section>

      {/* ------------------------------------------------------------ coaches nearby */}
      <section aria-labelledby="home-coaches-title" className="overflow-hidden border-y border-line" data-testid="home-coaches">
        <div className="mx-auto max-w-[1080px] px-6 py-10 md:px-8 md:py-14">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 id="home-coaches-title" className="display text-[28px] text-ink md:text-[44px]">
                {h.nearby}
              </h2>
              <p className="mt-2 text-[14px] text-muted">{h.nearbyOf(place.name)}</p>
            </div>
            <Link href={buildSearchUrl({ kind: "coaches", place })} className="press group inline-flex h-11 shrink-0 items-center gap-2 text-[14px] font-semibold text-ink">
              {h.seeAll}
              <ArrowRight size={16} aria-hidden className="transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </div>
          {coaches.length === 0 ? (
            <p className="border-y border-line py-10 text-[15px] text-muted">{a.coaches.empty}</p>
          ) : (
            <Carousel previous={h.previous} next={h.next}>
              {coaches.slice(0, COACHES).map((coach, index) => (
                <li key={coach.id} className="w-[58vw] max-w-[224px] shrink-0 snap-start">
                  <CoachCard coach={coach} t={t} locale={locale} favorite={favorites.includes(coach.id)} signedIn={Boolean(user)} eager={index < 2} />
                </li>
              ))}
            </Carousel>
          )}
        </div>
      </section>

      <HomeEvents events={events} place={place} t={t} locale={locale} />

      {/* ------------------------------------------------------------ how it works */}
      <section aria-labelledby="home-how-title" className="mx-auto max-w-[1080px] px-6 py-14 md:px-8 md:py-20">
        <h2 id="home-how-title" className="display text-[34px] text-ink md:text-[48px]">
          {a.how.title}
        </h2>
        <ol className="mt-8 divide-y divide-line border-y border-line md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
          {[a.how.one, a.how.two, a.how.three].map((step, index) => (
            <li key={step.title} className="flex gap-5 py-6 md:flex-col md:gap-8 md:px-8 md:py-9 md:first:pl-0 md:last:pr-0">
              <span aria-hidden className="stat w-14 shrink-0 text-[40px] text-faint md:w-auto md:text-[64px]">
                0{index + 1}
              </span>
              <div>
                <h3 className="text-[18px] font-semibold tracking-tight text-ink">{step.title}</h3>
                <p className="mt-1.5 max-w-sm text-[14.5px] leading-relaxed text-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ------------------------------------------------------------ BoldUP Pro: the invitation to coaches */}
      <section aria-labelledby="home-pro-title" className="mx-auto max-w-[1080px] px-6 pb-16 md:px-8 md:pb-24" data-testid="home-pro">
        <div className="grid gap-10 rounded-[28px] bg-ink px-6 py-10 text-paper md:px-14 md:py-16 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
          <div>
            <p className="eyebrow flex items-center gap-2.5">
              <LogoMark size={28} />
              BoldUP Pro
            </p>
            <h2 id="home-pro-title" className="display mt-6 max-w-[13ch] text-[38px] md:text-[60px]">
              {a.pro.title}
            </h2>
            <p className="mt-4 max-w-md text-[15.5px] leading-relaxed text-paper/70">{a.pro.text}</p>
            <Link href={coachHref} className={buttonClass({ size: "lg", className: "mt-8 !bg-base !text-ink hover:!brightness-125 max-md:w-full" })} data-testid="home-pro-cta">
              {user?.role === "coach" ? a.pro.ctaCoach : a.pro.cta}
              <ArrowRight size={17} aria-hidden />
            </Link>
          </div>
          <ul className="divide-y divide-paper/10 border-y border-paper/10 text-[15px] font-medium">
            {[a.pro.points.profile, a.pro.points.requests, a.pro.points.agenda].map((text) => (
              <li key={text} className="flex items-center gap-3 py-4">
                <Check size={17} aria-hidden className="shrink-0" />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
