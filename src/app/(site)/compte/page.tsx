import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { ProfileMenu, type ProfilePartner } from "@/components/account/profile-menu";
import { LogoMark } from "@/components/brand/logo";
import { DemoBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { CountUp, Meter } from "@/components/ui/motion";
import { requireUser } from "@/lib/auth/session";
import { listBookings } from "@/lib/data/bookings";
import { getFavoriteCoachIds, listSports } from "@/lib/data/coaches";
import { listPublicVenues } from "@/lib/data/venues";
import { TIME_ZONE, formatDate, initials } from "@/lib/format";
import { intlLocale } from "@/lib/i18n/config";
import { getI18n } from "@/lib/i18n/server";
import { LOYALTY_TIERS, loyaltyStatus, tallySessions } from "@/lib/loyalty";
import type { VenueCard } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.account.profile.title, robots: { index: false } };
}

// `partnerOffer` and `brandInitials` reach the card type with the map work; until then they are simply absent.
type VenueExtras = { partnerOffer?: string | null; brandInitials?: string | null };

/**
 * The athlete's profile: who they are, their « Statut BoldUP » (computed from the sessions
 * they really did, see `src/lib/loyalty.ts`), real counters, and a menu in which every row
 * works. Coaches and administrators get the same account menu without the loyalty part.
 */
export default async function AccountPage() {
  const user = await requireUser("/compte");
  const isCustomer = user.role === "customer";
  const [{ t, locale }, sports, supabase, bookings, favoriteIds, venues] = await Promise.all([
    getI18n(),
    listSports(),
    createClient(),
    isCustomer ? listBookings("customer", user.id) : Promise.resolve([]),
    isCustomer ? getFavoriteCoachIds(user.id) : Promise.resolve([]),
    isCustomer ? listPublicVenues() : Promise.resolve([] as VenueCard[]),
  ]);
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, phone, city, postal_code, address, lat, lng, favorite_sports, level, goal, deletion_requested_at, is_demo, created_at")
    .eq("id", user.id)
    .single();
  if (!profile) return null;

  const x = t.athlete.profile;
  const l = x.loyalty;
  // the status is built on sessions that really took place, never on a stored figure
  const tally = tallySessions(bookings);
  const status = loyaltyStatus(tally.done);
  const tierName = (key: (typeof LOYALTY_TIERS)[number]["key"]) => l.tiers[key];
  const memberSince = new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric", timeZone: TIME_ZONE }).format(new Date(profile.created_at));
  const partners: ProfilePartner[] = venues
    .filter((venue) => venue.partner === true)
    .map((venue) => {
      const extras = venue as VenueCard & VenueExtras;
      return { id: venue.id, slug: venue.slug, name: venue.name, category: venue.category, city: venue.city, offer: extras.partnerOffer?.trim() || null, monogram: extras.brandInitials?.trim() || null, isDemo: venue.isDemo };
    });
  const stats = [
    { key: "sessions", value: tally.done, label: x.stats.sessions, href: "/reservations" },
    { key: "favorites", value: favoriteIds.length, label: x.stats.favorites, href: "/favoris" },
    { key: "upcoming", value: tally.confirmedAhead + tally.pending, label: x.stats.upcoming, href: "/reservations" },
  ];

  return (
    <div className="mx-auto max-w-[1320px] px-6 pb-16 pt-8 md:px-8 md:pb-24 md:pt-14">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-20">
        <div className="min-w-0">
          {/* ------------------------------------------------------------ identity */}
          <header className="flex items-center gap-5">
            <span aria-hidden className="display flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full bg-sand2 text-[24px] text-ink md:h-24 md:w-24 md:text-[32px]">
              {initials(profile.full_name || profile.email)}
            </span>
            <div className="min-w-0">
              <p className="eyebrow flex flex-wrap items-center gap-x-3 gap-y-1.5 text-muted">
                {x.eyebrow}
                {profile.is_demo ? <DemoBadge label={t.account.profile.demoAccount} /> : null}
              </p>
              <h1 className="display mt-2 break-words text-[34px] text-ink md:text-[52px]" data-testid="profile-name">
                {profile.full_name || profile.email}
              </h1>
              <p className="mt-2 text-[14px] text-muted">{[x.memberSince(memberSince), profile.city].filter(Boolean).join(" · ")}</p>
            </div>
          </header>

          {isCustomer ? (
            <>
              {/* ------------------------------------------------------------ Statut BoldUP */}
              <section aria-labelledby="loyalty-title" className="bg-night mt-9 rounded-[28px] border border-line p-6 md:mt-12 md:p-9" data-testid="loyalty" data-tier={status.tier.key}>
                <p id="loyalty-title" className="eyebrow text-muted">
                  {l.eyebrow}
                </p>
                <p className="display mt-3 text-[56px] uppercase text-ink md:text-[84px]" data-testid="loyalty-tier">
                  {tierName(status.tier.key)}
                </p>
                <Meter value={status.progress} max={1} label={status.next ? l.progress(tierName(status.next.key)) : l.eyebrow} className="mt-6" />
                <p className="mt-4 text-[15px] font-semibold leading-snug text-ink" data-testid="loyalty-next">
                  {status.next ? l.next(status.remaining, tierName(status.next.key), status.next.discountPct) : l.top(status.tier.discountPct)}
                </p>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted" data-testid="loyalty-basis">
                  {l.basis(tally.done)}
                  {tally.confirmedAhead > 0 ? ` ${l.ahead(tally.confirmedAhead)}` : ""}
                </p>

                {/* the programme's rules: thresholds and discount ceilings, nothing claimed as saved */}
                <h2 className="eyebrow mt-8 text-muted">{l.rules}</h2>
                <ol className="mt-3 divide-y divide-line border-y border-line">
                  {LOYALTY_TIERS.map((tier) => {
                    const current = tier.key === status.tier.key;
                    const reached = status.sessions >= tier.minSessions;
                    return (
                      <li key={tier.key} className="flex items-center gap-4 py-3.5" aria-current={current ? "step" : undefined}>
                        <span aria-hidden className={current ? "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-volt text-black" : reached ? "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-paper" : "h-7 w-7 shrink-0 rounded-full border border-line2"}>
                          {reached ? <Check size={15} strokeWidth={2.6} /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline gap-x-2.5">
                            <span className="display text-[17px] text-ink">{tierName(tier.key)}</span>
                            {current ? <span className="text-[12px] font-semibold text-volt">{l.current}</span> : null}
                          </span>
                          <span className="mt-0.5 block text-[13px] text-muted">{l.from(tier.minSessions)}</span>
                          {/* on a phone the discount sits under the threshold: three columns do not fit */}
                          <span className="mt-0.5 block text-[13px] font-semibold text-ink2 sm:hidden">{l.upTo(tier.discountPct)}</span>
                        </span>
                        <span className="hidden shrink-0 text-right text-[13px] font-semibold text-ink2 sm:block">{l.upTo(tier.discountPct)}</span>
                      </li>
                    );
                  })}
                </ol>
                <p className="mt-4 text-[12.5px] leading-relaxed text-faint">{l.rulesNote}</p>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] leading-relaxed text-faint">
                  <DemoBadge label={t.common.demo} />
                  {l.partnersDemo}
                </p>
              </section>

              {/* ------------------------------------------------------------ real counters */}
              <section aria-label={x.statsHint} className="mt-9 md:mt-12">
                <ul className="grid grid-cols-3 divide-x divide-line border-y border-line">
                  {stats.map((stat) => (
                    <li key={stat.key} className="min-w-0">
                      <Link href={stat.href} className="press block px-3 py-6 first:pl-0 md:px-6" data-testid={`profile-stat-${stat.key}`}>
                        <CountUp value={stat.value} locale={locale} className="stat block text-[44px] text-ink md:text-[60px]" />
                        <span className="mt-2 block text-[12.5px] leading-tight text-muted">{stat.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[12.5px] text-faint">{x.statsHint}</p>
              </section>
            </>
          ) : null}
        </div>

        <div className="min-w-0">
          <ProfileMenu
            profile={{
              fullName: profile.full_name,
              email: profile.email,
              phone: profile.phone,
              city: profile.city,
              postalCode: profile.postal_code, address: profile.address, lat: profile.lat, lng: profile.lng,
              favoriteSports: profile.favorite_sports,
              level: profile.level,
              goal: profile.goal,
            }}
            sports={sports.map(({ id, slug, name_fr, name_en, icon }) => ({ id, slug, name_fr, name_en, icon }))}
            partners={partners}
            isCustomer={isCustomer}
            deletionPending={profile.deletion_requested_at ? t.account.profile.deletePending(formatDate(profile.deletion_requested_at, locale)) : null}
          />

          {/* ------------------------------------------------------------ BoldUP Pro */}
          {user.role !== "admin" ? (
            <section aria-labelledby="profile-coach" className="mt-9 rounded-[28px] bg-ink p-6 text-paper md:p-8" data-testid="profile-coach">
              <p className="eyebrow flex items-center gap-2.5">
                <LogoMark size={26} />
                BoldUP Pro
              </p>
              <h2 id="profile-coach" className="display mt-5 text-[26px] md:text-[30px]">
                {isCustomer ? x.coach.title : x.coach.own}
              </h2>
              <p className="mt-2 max-w-sm text-[14.5px] leading-relaxed text-paper/70">{isCustomer ? x.coach.text : x.coach.ownText}</p>
              <Link href={isCustomer ? "/devenir-coach" : "/pro"} className={buttonClass({ className: "mt-6 !bg-base !text-ink hover:!brightness-125 max-md:w-full" })} data-testid="profile-coach-cta">
                {isCustomer ? x.coach.cta : x.coach.ownCta}
                <ArrowRight size={17} aria-hidden />
              </Link>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
