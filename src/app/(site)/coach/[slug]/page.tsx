import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  AtSign,
  BadgePercent,
  BriefcaseBusiness,
  Car,
  Clock,
  Dumbbell,
  Eye,
  Globe,
  GraduationCap,
  House,
  MapPin,
  Medal,
  MessageCircle,
  Mic,
  Play,
  School,
  ShieldCheck,
  TrainFront,
  Trees,
  Video,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { BookingLauncher } from "@/components/booking/booking-launcher";
import { BookingPanel } from "@/components/booking/booking-panel";
import { SportIcon } from "@/components/brand/sport-icon";
import { CoachPortrait } from "@/components/coach/coach-portrait";
import { FavoriteButton } from "@/components/coach/favorite-button";
import { ShareButton } from "@/components/coach/share-button";
import { AreaMap } from "@/components/map/area-map";
import { SiteFooter } from "@/components/site/site-footer";
import { Badge, DemoBadge, VerifiedBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/misc";
import { CountUp, Reveal } from "@/components/ui/motion";
import { contactCoachAction } from "@/lib/actions/messages";
import { getSessionUser } from "@/lib/auth/session";
import { getCoachBySlug, getFavoriteCoachIds, type SocialLink } from "@/lib/data/coaches";
import { coachLanguageLabel, coachSpecialtyLabel, departmentName, isPubliclyVerified, type Level, type LocationKind } from "@/lib/domain";
import { formatDuration, formatPrice } from "@/lib/format";
import { localizedName } from "@/lib/i18n";
import { intlLocale } from "@/lib/i18n/config";
import { getI18n } from "@/lib/i18n/server";
import { mediaUrl } from "@/lib/media";

type PageProps = { params: Promise<{ slug: string }>; searchParams: Promise<{ reserver?: string; prestation?: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const [coach, { t }] = await Promise.all([getCoachBySlug(slug), getI18n()]);
  if (!coach) return { title: t.site.coach.notFound, robots: { index: false } };
  const title = `${coach.display_name} — ${coach.headline || t.common.tagline}`;
  const description = (coach.bio || coach.headline).slice(0, 180);
  // `photo_path` is already null when the coach hides their photo
  const photo = mediaUrl(coach.photo_path);
  const isPublic = isPubliclyVerified(coach);
  return {
    title,
    description,
    alternates: { canonical: `/coach/${coach.slug}` },
    robots: isPublic ? undefined : { index: false, follow: false },
    openGraph: {
      type: "profile",
      title,
      description,
      url: `/coach/${coach.slug}`,
      images: photo ? [{ url: photo, alt: coach.display_name }] : undefined,
    },
    twitter: { card: "summary_large_image", title, description, images: photo ? [photo] : undefined },
  };
}

/** A part of the profile: a strong title on a hairline, then its content, rising into place when reached. */
function Section({ id, title, aside, children }: { id?: string; title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line py-10 first:border-t-0 first:pt-0 md:py-12">
      <Reveal>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <h2 className="display text-[26px] text-ink md:text-[32px]">{title}</h2>
          {aside}
        </div>
        <div className="mt-6">{children}</div>
      </Reveal>
    </section>
  );
}

/** Lines typed by the coach (one achievement per line) as a list. */
function Lines({ text, icon: Icon }: { text: string; icon: LucideIcon }) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return (
    <ul className="divide-y divide-line border-y border-line">
      {lines.map((line, index) => (
        <li key={index} className="flex items-start gap-3.5 py-3.5 text-[15px] leading-snug text-ink2">
          <Icon size={17} aria-hidden className="mt-0.5 shrink-0 text-volt" />
          {line}
        </li>
      ))}
    </ul>
  );
}

const pill = "inline-flex h-10 items-center gap-2 rounded-full bg-sand px-4 text-[14px] font-medium text-ink2";

const SOCIAL_ICONS: Record<SocialLink["network"], LucideIcon> = { instagram: AtSign, tiktok: AtSign, youtube: Play, facebook: AtSign, linkedin: AtSign };
const SOCIAL_NAMES: Record<SocialLink["network"], string> = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", facebook: "Facebook", linkedin: "LinkedIn" };

export default async function CoachProfilePage({ params, searchParams }: PageProps) {
  const [{ slug }, query, { t, locale }, user] = await Promise.all([params, searchParams, getI18n(), getSessionUser()]);
  // What comes back is the visitor's view: every field the coach hides is already empty.
  const coach = await getCoachBySlug(slug);
  if (!coach) notFound();

  const c = t.site.coach;
  const isPublic = isPubliclyVerified(coach);
  const isOwn = user?.id === coach.id;
  const favoriteIds = user && !isOwn ? await getFavoriteCoachIds(user.id) : [];

  const services = coach.services.filter((service) => service.is_active);
  const pricesHidden = coach.prices_hidden;
  const prices = services.map((service) => service.price_cents).filter((price): price is number => price != null);
  const minPrice = prices.length ? Math.min(...prices) : null;

  const places: { kind: "gym" | "home" | "online" | "company" | "outdoor"; icon: LucideIcon; on: boolean }[] = [
    { kind: "gym", icon: Dumbbell, on: coach.at_gym },
    { kind: "home", icon: House, on: coach.at_home },
    { kind: "online", icon: Video, on: coach.online },
    { kind: "company", icon: BriefcaseBusiness, on: coach.at_company },
    { kind: "outdoor", icon: Trees, on: coach.outdoor },
  ];
  const offered = places.filter((place) => place.on);
  // Where a session can be asked for (the booking stores one of these; a company session is agreed with the coach).
  const locations: LocationKind[] = [
    ...(coach.at_gym ? (["gym"] as const) : []),
    ...(coach.at_home ? (["home"] as const) : []),
    ...(coach.outdoor ? (["outdoor"] as const) : []),
    ...(coach.online ? (["online"] as const) : []),
    "to_agree",
  ];
  const workingDays = [...new Set(coach.availability_rules.map((rule) => rule.weekday))].sort();
  const weekdayName = (isoDay: number) =>
    new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", timeZone: "UTC" })
      .format(new Date(Date.UTC(2024, 0, isoDay)))
      .replace(".", "")
      .replace(/^./, (letter) => letter.toUpperCase());

  const policy = { freeHours: coach.cancel_free_hours, feePct: coach.cancel_fee_pct };
  const panel = {
    coach: { id: coach.id, slug: coach.slug, displayName: coach.display_name, acceptingBookings: coach.accepting_bookings },
    services: services.map(({ id, name, description, duration_min, price_cents }) => ({ id, name, description, duration_min, price_cents })),
    locations,
    signedIn: Boolean(user),
    isOwn,
    bookable: isPublic,
    initialServiceId: services.find((service) => service.id === query.prestation)?.id,
    policy,
  };

  // The name is the headline: one word per line when it is short enough, sized on its longest word.
  const words = coach.display_name.trim().split(/\s+/);
  const longest = Math.max(...words.map((word) => word.length));
  const nameSize =
    longest <= 8
      ? "text-[length:min(54px,13.6vw)] md:text-[length:min(92px,6.6vw)]"
      : longest <= 10
        ? "text-[length:min(45px,11.4vw)] md:text-[length:min(76px,5.4vw)]"
        : "text-[length:min(36px,9.2vw)] md:text-[length:min(58px,4.2vw)]";

  // the euro sign sits where the reader's language puts it: "25 €" in French, "€25" in English
  const euro = formatPrice(100, locale).startsWith("€") ? { prefix: "€" } : { suffix: " €" };
  const stats: { figure: ReactNode; label: string }[] = [
    ...(coach.years_experience ? [{ figure: <CountUp value={coach.years_experience} locale={locale} />, label: c.statExperience(coach.years_experience) }] : []),
    ...(pricesHidden
      ? [{ figure: <span className="text-[0.62em] uppercase">{c.statOnRequest}</span>, label: c.statPrice }]
      : minPrice != null
        ? [{ figure: Number.isInteger(minPrice / 100) ? <CountUp value={minPrice / 100} locale={locale} {...euro} /> : formatPrice(minPrice, locale), label: c.statFrom }]
        : []),
    ...(coach.radius_km != null ? [{ figure: <CountUp value={coach.radius_km} locale={locale} />, label: c.statRadius }] : []),
  ];

  const where = [coach.city, coach.age != null ? c.age(coach.age) : null].filter(Boolean).join(" · ");
  const hasParcours = Boolean(coach.palmares || coach.interventions);
  const hasHow = offered.length > 0 || coach.travel_modes.length > 0 || coach.departments.length > 0 || coach.radius_km != null || (coach.lat != null && coach.lng != null);

  return (
    <>
      {!isPublic ? (
        <div className="border-b border-volt-line bg-volt-soft">
          <p className="mx-auto flex max-w-[1320px] items-center gap-2.5 px-6 py-3 text-[13.5px] font-medium text-volt md:px-8">
            <Eye size={16} aria-hidden className="shrink-0" />
            {isOwn ? c.previewBanner : c.adminPreviewBanner}
          </p>
        </div>
      ) : null}

      {/* ------------------------------------------------------------ the header: the photo, then the name as a headline */}
      <section className="relative md:mx-auto md:grid md:max-w-[1320px] md:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] md:items-center md:gap-10 md:px-8 md:pb-4 md:pt-10 lg:gap-16">
        <div className="relative h-[64dvh] max-h-[620px] min-h-[420px] w-full overflow-hidden md:order-2 md:h-[min(76dvh,700px)] md:max-h-none md:rounded-[32px]">
          <div className="animate-fade h-full w-full">
            <CoachPortrait photoPath={coach.photo_path} name={coach.display_name} eager className="brightness-[0.86]" />
          </div>
          {/* phones: the name is set over the foot of the photo */}
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-black/25 md:hidden" />
          <div className="absolute right-4 top-4 flex items-center gap-2 md:right-5 md:top-5">
            {!isOwn ? <FavoriteButton coachId={coach.id} initial={favoriteIds.includes(coach.id)} signedIn={Boolean(user)} /> : null}
            <ShareButton url={`/coach/${coach.slug}`} title={c.shareTitle(coach.display_name)} variant="overlay" />
          </div>
        </div>

        <div className="stagger relative z-10 -mt-[150px] px-6 md:order-1 md:mt-0 md:px-0 md:pb-6">
          <div className="flex flex-wrap items-center gap-2">
            {isPublic ? <VerifiedBadge label={t.common.verifiedLong} /> : <Badge tone="warn">{t.common.verificationStatus[coach.verification_status]}</Badge>}
            {coach.sap_approved ? (
              <Badge tone="neutral" icon={BadgePercent} className="!bg-white !text-black" data-testid="sap-badge" title={c.sapHint}>
                {c.sapBadge}
              </Badge>
            ) : null}
            {coach.is_demo ? <DemoBadge label={t.common.demoProfile} className="!h-7 !px-2.5" /> : null}
          </div>

          <h1 className={`display mt-5 uppercase leading-[0.9] text-ink [overflow-wrap:anywhere] ${nameSize}`} data-testid="coach-name">
            {words.map((word, index) => (
              <span key={index} className={words.length <= 3 ? "block" : undefined}>
                {index > 0 ? " " : null}
                {word}
              </span>
            ))}
          </h1>

          {coach.headline ? <p className="mt-5 max-w-xl text-[17px] leading-snug text-ink2 md:text-[20px]">{coach.headline}</p> : null}
          {where ? (
            <p className="mt-3 flex items-center gap-1.5 text-[14.5px] text-muted">
              <MapPin size={15} aria-hidden className="shrink-0" />
              {where}
            </p>
          ) : null}

          {stats.length > 0 ? (
            <dl className="mt-7 flex gap-7 md:gap-10" data-testid="coach-stats">
              {stats.map((stat, index) => (
                <div key={index} className="min-w-0">
                  <dd className="stat text-[36px] text-ink md:text-[46px]">{stat.figure}</dd>
                  <dt className="mt-2 max-w-[13ch] text-[10.5px] font-semibold uppercase leading-[1.3] tracking-[0.12em] text-muted">{stat.label}</dt>
                </div>
              ))}
            </dl>
          ) : null}

          {coach.sports.length > 0 ? (
            <ul className="mt-7 flex flex-wrap gap-2">
              {coach.sports.map((sport) => (
                <li key={sport.id}>
                  <Link href={`/coachs?sport=${sport.slug}`} className="press inline-flex h-10 items-center gap-2 rounded-full border border-line2 px-4 text-[13.5px] font-semibold text-ink hover:border-ink">
                    <SportIcon icon={sport.icon} size={15} />
                    {localizedName(sport, locale)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-8 flex flex-wrap items-center gap-2.5">
            {isOwn ? (
              <ButtonLink href="/pro/profil" size="lg">
                {c.editProfile}
              </ButtonLink>
            ) : (
              <>
                <span className="hidden lg:block">
                  <ButtonLink href="#reserver" size="lg" variant="accent">
                    {c.book}
                    {minPrice != null ? <span className="font-normal opacity-70">· {c.bookFrom(formatPrice(minPrice, locale))}</span> : null}
                  </ButtonLink>
                </span>
                {isPublic ? (
                  <form action={contactCoachAction} className="max-lg:flex-1">
                    <input type="hidden" name="coachId" value={coach.id} />
                    <input type="hidden" name="back" value={`/coach/${coach.slug}`} />
                    <button
                      type="submit"
                      className="press inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full border border-line2 px-6 text-[15px] font-semibold text-ink hover:border-ink hover:bg-sand"
                      data-testid="contact-coach"
                    >
                      <MessageCircle size={17} aria-hidden />
                      {c.contact}
                    </button>
                  </form>
                ) : null}
              </>
            )}
          </div>
          {coach.is_demo ? (
            <p className="mt-4 text-[12.5px] text-faint">{c.demoHint}</p>
          ) : isPublic ? (
            <p className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] text-faint">
              <ShieldCheck size={13} aria-hidden />
              {c.verifiedHint}
            </p>
          ) : null}
        </div>
      </section>

      {/* ------------------------------------------------------------ content + booking */}
      <div className="mx-auto grid max-w-[1320px] gap-12 px-6 pb-44 pt-12 md:px-8 md:pt-16 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-16 lg:pb-24">
        <div className="min-w-0">
          {coach.bio || coach.experience ? (
            <Section title={c.about}>
              {coach.bio ? <p className="max-w-2xl whitespace-pre-line text-[16.5px] leading-[1.7] text-ink2">{coach.bio}</p> : null}
              {coach.experience ? (
                <>
                  <h3 className="eyebrow mt-8 text-muted">{c.experience}</h3>
                  <p className="mt-3 max-w-2xl whitespace-pre-line text-[15.5px] leading-[1.7] text-muted">{coach.experience}</p>
                </>
              ) : null}
            </Section>
          ) : null}

          {coach.specialties.length > 0 || coach.languages.length > 0 ? (
            <Section title={c.specialties}>
              {coach.specialties.length > 0 ? (
                <ul className="flex flex-wrap gap-2" data-testid="coach-specialties">
                  {coach.specialties.map((value) => (
                    <li key={value} className={pill}>
                      {coachSpecialtyLabel(value, locale)}
                    </li>
                  ))}
                </ul>
              ) : null}
              {coach.languages.length > 0 ? (
                <div className={coach.specialties.length > 0 ? "mt-8" : undefined} data-testid="coach-languages">
                  <h3 className="eyebrow text-muted">{c.languages}</h3>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {coach.languages.map((value) => (
                      <li key={value} className={pill}>
                        {coachLanguageLabel(value, locale)}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Section>
          ) : null}

          {hasParcours ? (
            <Section title={c.trackRecord}>
              <div className="grid gap-10 md:grid-cols-2 md:gap-8">
                {coach.palmares ? (
                  <div data-testid="coach-palmares">
                    <h3 className="eyebrow mb-3 text-muted">{c.palmares}</h3>
                    <Lines text={coach.palmares} icon={Medal} />
                  </div>
                ) : null}
                {coach.interventions ? (
                  <div data-testid="coach-interventions">
                    <h3 className="eyebrow mb-3 text-muted">{c.interventions}</h3>
                    <Lines text={coach.interventions} icon={Mic} />
                  </div>
                ) : null}
              </div>
            </Section>
          ) : null}

          {services.length > 0 || coach.monthly_price_cents != null ? (
            <Section id="prestations" title={c.pricesTitle} aside={pricesHidden ? <Badge tone="outline">{c.priceOnRequest}</Badge> : null}>
              {pricesHidden ? <p className="mb-5 max-w-xl text-[14.5px] leading-relaxed text-muted" data-testid="prices-on-request">{c.priceOnRequestText}</p> : null}
              <ul className="divide-y divide-line border-y border-line">
                {services.map((service) => (
                  <li key={service.id} className="flex items-start justify-between gap-5 py-5">
                    <div className="min-w-0">
                      <h3 className="text-[17px] font-semibold tracking-tight text-ink">{service.name}</h3>
                      {service.description ? <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-muted">{service.description}</p> : null}
                      <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink3">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={13} aria-hidden />
                          {formatDuration(service.duration_min)}
                        </span>
                        <span aria-hidden className="text-faint">
                          ·
                        </span>
                        {t.common.formats[service.format as "private" | "group"]}
                      </p>
                    </div>
                    {service.price_cents != null ? (
                      <p className="stat shrink-0 text-[26px] text-ink">{formatPrice(service.price_cents, locale)}</p>
                    ) : (
                      <p className="shrink-0 pt-1 text-[13px] font-semibold text-ink2">{t.site.booking.onRequest}</p>
                    )}
                  </li>
                ))}
              </ul>
              {coach.monthly_price_cents != null ? (
                <div className="mt-5 flex items-center justify-between gap-5 rounded-[24px] bg-sand px-5 py-5" data-testid="coach-monthly">
                  <div className="min-w-0">
                    <p className="eyebrow text-volt">{c.monthly}</p>
                    {coach.monthly_sessions ? <p className="mt-1.5 text-[15px] font-medium text-ink2">{c.monthlySessions(coach.monthly_sessions)}</p> : null}
                  </div>
                  <p className="shrink-0 text-right leading-none">
                    <span className="stat text-[30px] text-ink">{formatPrice(coach.monthly_price_cents, locale)}</span>
                    <span className="mt-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{c.perMonth}</span>
                  </p>
                </div>
              ) : null}
              <p className="mt-5 max-w-xl text-[13px] leading-relaxed text-faint">{c.noCommission}</p>
            </Section>
          ) : null}

          {hasHow ? (
            <Section title={c.howTitle}>
              <div className="grid gap-8 sm:grid-cols-2">
                {offered.length > 0 ? (
                  <div data-testid="coach-places">
                    <h3 className="eyebrow text-muted">{c.placesTitle}</h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {offered.map((place) => (
                        <li key={place.kind} className={pill}>
                          <place.icon size={16} aria-hidden className="text-ink" />
                          {c.places[place.kind]}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {coach.travel_modes.length > 0 ? (
                  <div data-testid="coach-travel">
                    <h3 className="eyebrow text-muted">{c.travelTitle}</h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {coach.travel_modes.map((mode) => (
                        <li key={mode} className={pill}>
                          {mode === "car" ? <Car size={16} aria-hidden className="text-ink" /> : <TrainFront size={16} aria-hidden className="text-ink" />}
                          {c.travelModes[mode]}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              {coach.city || coach.radius_km != null || coach.departments.length > 0 ? (
                <div className="mt-8" data-testid="coach-zone">
                  <h3 className="eyebrow text-muted">{c.zoneTitle}</h3>
                  <p className="mt-3 text-[16px] font-medium text-ink">{[coach.city, coach.radius_km != null ? c.radiusShort(coach.radius_km) : null].filter(Boolean).join(" · ")}</p>
                  {coach.departments.length > 0 ? (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {coach.departments.map((code) => (
                        <li key={code} className={pill}>
                          {departmentName(code)}
                          <span className="tabular text-faint">{code}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              {coach.lat != null && coach.lng != null ? (
                <>
                  <div className="mt-6 h-[300px] overflow-hidden rounded-[24px] md:h-[360px]">
                    {/* when the coach hides how far they travel, the disc only says "around here" */}
                    <AreaMap center={{ lat: coach.lat, lng: coach.lng }} radiusKm={coach.radius_km ?? 2} fallback={t.site.search.mapUnavailable} className="h-full w-full" />
                  </div>
                  <p className="mt-3 text-[13px] text-faint">{c.areaNote}</p>
                </>
              ) : null}

              {coach.levels.length > 0 || coach.formats.length > 0 ? (
                <dl className="mt-8 grid gap-6 sm:grid-cols-2">
                  {coach.levels.length > 0 ? (
                    <div>
                      <dt className="eyebrow text-muted">{c.levelsTitle}</dt>
                      <dd className="mt-3 flex flex-wrap gap-2">
                        {coach.levels.map((level) => (
                          <span key={level} className={pill}>
                            {t.common.levels[level as Level]}
                          </span>
                        ))}
                      </dd>
                    </div>
                  ) : null}
                  {coach.formats.length > 0 ? (
                    <div>
                      <dt className="eyebrow text-muted">{c.formatsTitle}</dt>
                      <dd className="mt-3 flex flex-wrap gap-2">
                        {coach.formats.map((format) => (
                          <span key={format} className={pill}>
                            {t.common.formats[format as "private" | "group"]}
                          </span>
                        ))}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
            </Section>
          ) : null}

          {coach.coach_qualifications.length > 0 || coach.training_school ? (
            <Section title={c.qualifications}>
              <ul className="divide-y divide-line border-y border-line">
                {coach.coach_qualifications.map((qualification) => {
                  const verified = qualification.status === "verified" && isPublic;
                  return (
                    <li key={qualification.id} className="flex items-center gap-4 py-4">
                      <span className={verified ? "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-volt-soft text-volt" : "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand text-muted"}>
                        {verified ? <ShieldCheck size={20} aria-hidden /> : <GraduationCap size={20} aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15.5px] font-semibold text-ink">{qualification.title}</span>
                        <span className="mt-0.5 block text-[13.5px] text-muted">{[qualification.issuer, qualification.year_obtained].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className={verified ? "shrink-0 text-[12.5px] font-semibold text-volt" : "shrink-0 text-right text-[12.5px] text-faint"}>{verified ? c.qualificationVerified : c.qualificationDeclared}</span>
                    </li>
                  );
                })}
                {coach.training_school ? (
                  <li className="flex items-center gap-4 py-4" data-testid="coach-school">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand text-muted">
                      <School size={20} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15.5px] font-semibold text-ink">{coach.training_school}</span>
                      <span className="mt-0.5 block text-[13.5px] text-muted">{c.schoolLabel}</span>
                    </span>
                  </li>
                ) : null}
              </ul>
            </Section>
          ) : null}

          {workingDays.length > 0 ? (
            <Section title={c.availability}>
              <h3 className="eyebrow text-muted">{c.daysTitle}</h3>
              <ul className="mt-3 grid max-w-md grid-cols-7 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                  const on = workingDays.includes(day);
                  return (
                    <li
                      key={day}
                      className={
                        on
                          ? "relative flex h-12 items-center justify-center rounded-[14px] bg-sand2 text-[13px] font-semibold text-ink"
                          : "flex h-12 items-center justify-center rounded-[14px] text-[13px] text-faint line-through"
                      }
                    >
                      {weekdayName(day)}
                      {on ? <span aria-hidden className="absolute bottom-1.5 h-1 w-1 rounded-full bg-volt" /> : null}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-4 text-[13.5px] text-muted">{coach.accepting_bookings ? c.accepting : c.paused}</p>
            </Section>
          ) : null}

          <Section title={c.cancellation}>
            <dl className="grid max-w-xl grid-cols-2 gap-6" data-testid="coach-policy">
              <div>
                <dd className="stat text-[40px] text-ink">{coach.cancel_free_hours} h</dd>
                <dt className="mt-2 max-w-[20ch] text-[13px] leading-snug text-muted">{c.cancellationFree}</dt>
              </div>
              <div>
                <dd className="stat text-[40px] text-ink">{coach.cancel_fee_pct} %</dd>
                <dt className="mt-2 max-w-[24ch] text-[13px] leading-snug text-muted">{c.cancellationLate}</dt>
              </div>
            </dl>
            <p className="mt-6 max-w-xl text-[13.5px] leading-relaxed text-faint">{c.noCardAtBooking}</p>
          </Section>

          {coach.coach_media.length > 0 ? (
            <Section title={c.gallery}>
              <ul className="grid grid-cols-2 gap-2 md:grid-cols-3">
                {[...coach.coach_media]
                  .sort((a, b) => a.sort_order - b.sort_order)
                  .map((media, index) => (
                    <li key={media.id} className={index === 0 ? "group col-span-2 aspect-[16/10] overflow-hidden rounded-[22px] bg-sand2 md:col-span-2 md:row-span-2 md:aspect-auto" : "group aspect-square overflow-hidden rounded-[22px] bg-sand2"}>
                      <img src={mediaUrl(media.path) ?? ""} alt="" loading="lazy" className="h-full w-full object-cover grayscale transition-transform duration-700 ease-out-soft group-hover:scale-[1.04]" />
                    </li>
                  ))}
              </ul>
            </Section>
          ) : null}

          {coach.social_links.length > 0 || coach.website ? (
            <Section title={c.socials}>
              <ul className="flex flex-wrap gap-2" data-testid="coach-socials">
                {coach.social_links.map((link) => {
                  const Icon = SOCIAL_ICONS[link.network];
                  return (
                    <li key={link.network} className="max-w-full">
                      <a href={link.href} target="_blank" rel="noopener noreferrer nofollow" className="press inline-flex h-11 max-w-full items-center gap-2 rounded-full border border-line2 px-5 text-[14px] font-medium text-ink hover:border-ink">
                        <Icon size={16} aria-hidden className="shrink-0" />
                        <span className="shrink-0 text-muted">{SOCIAL_NAMES[link.network]}</span>
                        <span className="truncate">{link.label}</span>
                        <ArrowUpRight size={14} aria-hidden className="shrink-0 text-faint" />
                      </a>
                    </li>
                  );
                })}
                {coach.website ? (
                  <li>
                    <a href={coach.website} target="_blank" rel="noopener noreferrer nofollow" className="press inline-flex h-11 items-center gap-2 rounded-full border border-line2 px-5 text-[14px] font-medium text-ink hover:border-ink">
                      <Globe size={16} aria-hidden />
                      {c.website}
                      <ArrowUpRight size={14} aria-hidden className="text-faint" />
                    </a>
                  </li>
                ) : null}
              </ul>
            </Section>
          ) : null}
        </div>

        {/* desktop booking card */}
        <aside id="reserver" className="hidden scroll-mt-28 lg:block">
          <div className="sticky top-[96px] rounded-[28px] border border-line bg-paper p-6">
            <h2 className="display text-[24px] text-ink">{t.site.booking.title}</h2>
            <div className="mt-6">
              <BookingPanel {...panel} />
            </div>
          </div>
        </aside>
      </div>

      {!isOwn && isPublic ? <BookingLauncher {...panel} minPriceCents={minPrice} pricesHidden={pricesHidden} autoOpen={query.reserver === "1"} /> : null}
      {!isPublic && !isOwn ? (
        <div className="mx-auto max-w-[1320px] px-6 pb-10 md:px-8">
          <Notice tone="warn">{c.notAccepting}</Notice>
        </div>
      ) : null}
      <div className="hidden lg:block">
        <SiteFooter />
      </div>
    </>
  );
}
