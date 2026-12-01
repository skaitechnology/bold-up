import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Bell,
  Check,
  ChevronRight,
  ExternalLink,
  Hourglass,
  Lock,
  MessageCircle,
  MessageSquareWarning,
  ShieldCheck,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { ShareButton } from "@/components/coach/share-button";
import { AvailabilitySwitch, SubmitProfileButton } from "@/components/pro/dashboard-actions";
import { ImprintButton, ImprintLegend } from "@/components/pro/imprint";
import { RequestRow } from "@/components/pro/request-row";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { ActivityRing, CountUp } from "@/components/ui/motion";
import { requireCoach } from "@/lib/auth/session";
import { startOfWeek } from "@/lib/calendar";
import { listBookings } from "@/lib/data/bookings";
import { getChecklist, getOwnCoach } from "@/lib/data/pro";
import { getShellData } from "@/lib/data/shell";
import { CHECKLIST_KEYS, CHECKLIST_LINKS, canSubmitProfile, completionPercent, estimateEarnings, isChecklistComplete, nextChecklistStep } from "@/lib/domain";
import { siteUrl } from "@/lib/env";
import { addDaysToKey, firstName, formatDayLong, formatDayShort, formatDuration, formatPrice, formatTime, parisDateKey } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

function SectionTitle({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="display text-[22px] text-ink md:text-[26px]">{title}</h2>
      {href && link ? (
        <Link href={href} className="inline-flex shrink-0 items-center gap-0.5 text-[13.5px] font-semibold text-ink2 underline-offset-4 hover:text-ink hover:underline">
          {link}
          <ChevronRight size={15} aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}

export default async function ProDashboardPage() {
  const user = await requireCoach();
  const [{ t, locale }, coach, checklist, bookings, shell] = await Promise.all([getI18n(), getOwnCoach(user.id), getChecklist(user.id), listBookings("coach", user.id), getShellData()]);
  if (!coach) return null;

  const d = t.pro.dashboard;
  const h = t.pro.home;
  const status = coach.verification_status;
  const approved = status === "approved";
  const percent = completionPercent(checklist);
  const complete = isChecklistComplete(checklist);
  const nextStep = nextChecklistStep(checklist);
  const canSubmit = canSubmitProfile(status);
  const name = firstName(coach.display_name || user.fullName);
  const firstVisit = status === "draft" && !coach.submitted_at;

  const now = new Date();
  const todayKey = parisDateKey(now);
  const weekStart = startOfWeek(todayKey);
  const weekEnd = addDaysToKey(weekStart, 6);
  const pending = bookings.filter((booking) => booking.status === "requested" && new Date(booking.starts_at) > now);
  const held = bookings.filter((booking) => booking.status === "accepted" || booking.status === "completed");
  const today = held.filter((booking) => parisDateKey(booking.starts_at) === todayKey);
  const next = held.find((booking) => booking.status === "accepted" && new Date(booking.starts_at) > now && parisDateKey(booking.starts_at) !== todayKey);
  const week = held.filter((booking) => {
    const key = parisDateKey(booking.starts_at);
    return key >= weekStart && key <= weekEnd;
  });
  const todayNet = estimateEarnings(today).netCents;
  const policy = { freeHours: coach.cancel_free_hours, feePct: coach.cancel_fee_pct };

  const copy = approved
    ? coach.is_published
      ? d.status.approved
      : d.status.hidden
    : status === "draft"
      ? complete
        ? d.status.ready
        : { title: d.status.draft.title, text: d.status.draft.text(percent) }
      : d.status[status];
  const systemNote = coach.review_note && coach.review_note in d.systemNotes ? d.systemNotes[coach.review_note as keyof typeof d.systemNotes] : coach.review_note;
  const publicUrl = `${siteUrl()}/coach/${coach.slug}`;

  const shortcuts: { href: string; label: string; text: string; icon: LucideIcon; count?: number; soon?: boolean; testId: string }[] = [
    { href: "/pro/messages", label: t.pro.shell.messages, text: h.messagesText(shell.unreadMessages), icon: MessageCircle, count: shell.unreadMessages, testId: "shortcut-messages" },
    { href: "/pro/notifications", label: t.pro.shell.notifications, text: h.notificationsText(shell.unreadNotifications), icon: Bell, count: shell.unreadNotifications, testId: "shortcut-notifications" },
    { href: "/pro/profil?vue=revenus", label: h.revenue, text: h.revenueText, icon: TrendingUp, testId: "shortcut-revenue" },
    { href: "/pro/suivi", label: t.pro.shell.tracking, text: h.trackingText, icon: Activity, soon: true, testId: "shortcut-tracking" },
  ];

  const sessionRow = (booking: (typeof held)[number], withDay: boolean) => (
    <li key={booking.id} className="flex items-center gap-3.5 py-4" data-testid="today-session">
      <div className="w-[62px] shrink-0">
        <p className="stat text-[21px] text-ink">{formatTime(booking.starts_at, locale)}</p>
        <p className="mt-1 text-[12px] capitalize-first tabular text-muted">{withDay ? formatDayShort(booking.starts_at, locale) : formatDuration(booking.duration_min)}</p>
      </div>
      <Avatar name={booking.customer.name} size={42} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15.5px] font-semibold text-ink">{booking.customer.name}</p>
        <p className="truncate text-[13px] text-muted">
          <span className={booking.status === "completed" ? "sm:hidden" : "text-volt sm:hidden"}>{booking.status === "completed" ? h.done : h.confirmed} · </span>
          {booking.service_name} · {t.common.locations[booking.location_kind]}
        </p>
      </div>
      <Badge tone={booking.status === "completed" ? "neutral" : "success"} size="sm" className="max-sm:hidden">
        {booking.status === "completed" ? h.done : h.confirmed}
      </Badge>
      <ImprintButton clientId={booking.customer.id} clientName={booking.customer.name} policy={policy} />
    </li>
  );

  return (
    <div>
      {/* ------------------------------------------------ greeting */}
      <header className="flex flex-col gap-1 md:flex-row md:items-end md:justify-between md:gap-6">
        <div className="min-w-0">
          <p className="text-[15px] font-medium text-muted" data-testid="pro-greeting">
            {firstVisit ? d.welcome(name) : d.hello(name)}
          </p>
          <h1 className="display mt-2 text-[36px] text-ink md:text-[54px]">{h.title}</h1>
        </div>
        <p className="mt-1 shrink-0 text-[14px] capitalize-first text-muted md:mb-2 md:mt-0">{formatDayLong(now, locale)}</p>
      </header>

      {approved ? (
        <>
          {/* ------------------------------------------------ availability */}
          <section className="mt-8 border-y border-line py-5">
            <AvailabilitySwitch accepting={coach.accepting_bookings} />
          </section>

          {/* ------------------------------------------------ the day in three figures (real counts) */}
          <dl className="stagger grid grid-cols-3 divide-x divide-line border-b border-line py-6" data-testid="today-stats">
            <div className="pr-3">
              <dd className="stat text-[clamp(30px,10vw,40px)] text-ink md:text-[58px]">
                <CountUp value={today.length} locale={locale} />
              </dd>
              <dt className="mt-2 text-[12.5px] leading-snug text-muted">{h.stats.sessions}</dt>
            </div>
            <div className="px-3 md:px-6">
              <dd className={pending.length ? "stat text-[clamp(30px,10vw,40px)] text-volt md:text-[58px]" : "stat text-[clamp(30px,10vw,40px)] text-ink md:text-[58px]"}>
                <CountUp value={pending.length} locale={locale} />
              </dd>
              <dt className="mt-2 text-[12.5px] leading-snug text-muted">{h.stats.pending}</dt>
            </div>
            <div className="pl-3 md:pl-6">
              <dd className="stat whitespace-nowrap text-[clamp(30px,10vw,40px)] text-ink md:text-[58px]">
                <CountUp value={Math.round(todayNet / 100)} locale={locale} />
                <span className="ml-1 text-[0.5em] text-muted">€</span>
              </dd>
              <dt className="mt-2 text-[12.5px] leading-snug text-muted">
                {h.stats.net}
                <span className="block text-faint">{h.estimate}</span>
              </dt>
            </div>
          </dl>
        </>
      ) : null}

      <div className="mt-9 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-14">
        <div className="min-w-0 space-y-12">
          {!approved ? (
            /* ------------------------------------------------ profile and verification status */
            <section className="relative overflow-hidden rounded-[28px] border border-line bg-night p-6 md:p-9" data-testid="status-card" data-status={status}>
              <div className="flex flex-col gap-7 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0 max-w-xl">
                  <Badge tone={status === "rejected" || status === "suspended" ? "danger" : "outline"} icon={status === "awaiting_review" ? Hourglass : undefined}>
                    {t.common.verificationStatus[status]}
                  </Badge>
                  <h2 className="display mt-4 text-[28px] text-ink md:text-[36px]">{copy.title}</h2>
                  <p className="mt-3 text-[15.5px] leading-relaxed text-ink2" data-testid="status-text">
                    {copy.text}
                  </p>

                  {systemNote ? (
                    <div className="mt-5 flex gap-3 rounded-2xl bg-sand2 px-4 py-3.5 text-[14px] leading-relaxed">
                      <MessageSquareWarning size={18} className="mt-0.5 shrink-0 text-volt" aria-hidden />
                      <div>
                        <p className="font-semibold text-ink">{d.reviewNote}</p>
                        <p className="mt-0.5 text-ink2" data-testid="review-note">
                          {systemNote}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    {canSubmit && complete ? (
                      <SubmitProfileButton label={status === "draft" ? d.submit : d.resubmit} variant="accent" />
                    ) : canSubmit && firstVisit ? (
                      <ButtonLink href="/pro/bienvenue" variant="accent" size="lg" iconRight={ArrowRight} data-testid="next-step">
                        {percent === 0 ? h.startOnboarding : h.continueOnboarding}
                      </ButtonLink>
                    ) : canSubmit && nextStep ? (
                      <>
                        <ButtonLink href={CHECKLIST_LINKS[nextStep]} variant="accent" size="lg" iconRight={ArrowRight} data-testid="next-step">
                          {d.checklist[nextStep]}
                        </ButtonLink>
                        <ButtonLink href="/pro/bienvenue" variant="ghost" size="lg">
                          {h.fixApplication}
                        </ButtonLink>
                      </>
                    ) : status === "awaiting_review" ? (
                      <ButtonLink href="/pro/bienvenue" variant="secondary" size="lg" iconRight={ArrowRight}>
                        {h.followReview}
                      </ButtonLink>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4 md:flex-col md:gap-3">
                  <ActivityRing value={percent} max={100} size={132} stroke={10} label={`${d.completion} : ${percent} %`}>
                    <span className="stat text-[34px] text-ink" data-testid="completion-percent">
                      {percent}
                      <span className="text-[16px] text-muted"> %</span>
                    </span>
                  </ActivityRing>
                  <p className="text-[13px] text-muted">{d.completion}</p>
                </div>
              </div>
            </section>
          ) : null}

          {/* ------------------------------------------------ today's sessions */}
          {approved ? (
            <section>
              <SectionTitle title={h.todayTitle(today.length)} href="/pro/agenda" link={h.agendaLink} />
              {today.length ? (
                <>
                  <ul className="stagger mt-2 divide-y divide-line border-b border-line">{today.map((booking) => sessionRow(booking, false))}</ul>
                  <ImprintLegend className="mt-4" />
                </>
              ) : (
                <div className="mt-2 border-b border-line pb-1">
                  <p className="py-5 text-[15px] text-muted">{h.noSession}</p>
                  {next ? (
                    <>
                      <p className="eyebrow text-muted">{h.nextSession}</p>
                      <ul>{sessionRow(next, true)}</ul>
                    </>
                  ) : null}
                </div>
              )}
              {!today.length && next ? <ImprintLegend className="mt-4" /> : null}
            </section>
          ) : null}

          {/* ------------------------------------------------ pending requests */}
          <section>
            <SectionTitle title={h.requestsTitle} href={pending.length ? "/pro/demandes" : undefined} link={h.seeAll} />
            {!approved ? (
              <p className="mt-4 flex items-center gap-2.5 text-[14.5px] text-muted">
                <Lock size={17} aria-hidden className="shrink-0" />
                {d.bookingsLocked}
              </p>
            ) : pending.length === 0 ? (
              <p className="mt-4 text-[15px] text-muted">
                {h.noRequests} <span className="text-ink2">{h.upToDate}</span>
              </p>
            ) : (
              <>
                <div className="mt-1 border-b border-line">
                  <RequestRow
                    request={{
                      id: pending[0]!.id,
                      customerName: pending[0]!.customer.name,
                      line: `${formatDayShort(pending[0]!.starts_at, locale)} · ${formatTime(pending[0]!.starts_at, locale)} · ${pending[0]!.service_name}`,
                      price: formatPrice(pending[0]!.price_cents, locale),
                      message: pending[0]!.message,
                    }}
                  />
                </div>
                {pending.length > 1 ? (
                  <Link href="/pro/demandes" className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-semibold text-ink2 underline-offset-4 hover:text-ink hover:underline" data-testid="more-requests">
                    {h.moreRequests(pending.length - 1)}
                    <ChevronRight size={15} aria-hidden />
                  </Link>
                ) : null}
              </>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-12">
          {!approved ? (
            /* ------------------------------------------------ checklist (computed by the database) */
            <section>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="display text-[22px] text-ink">{d.checklistTitle}</h2>
                <span className="stat shrink-0 whitespace-nowrap text-[18px] text-ink">{percent} %</span>
              </div>
              <p className="mt-2 text-[13.5px] leading-snug text-muted">{d.checklistText}</p>
              <ul className="mt-3 divide-y divide-line border-y border-line" data-testid="checklist">
                {CHECKLIST_KEYS.map((key) => {
                  const done = checklist[key];
                  return (
                    <li key={key}>
                      <Link href={CHECKLIST_LINKS[key]} className="group flex items-center gap-3 py-3" data-done={done ? "true" : "false"} data-step={key}>
                        <span className={done ? "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sand2 text-volt" : "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line2"}>
                          {done ? <Check size={14} strokeWidth={3} aria-hidden /> : null}
                        </span>
                        <span className={done ? "flex-1 text-[14.5px] text-muted" : "flex-1 text-[14.5px] font-medium text-ink"}>{d.checklist[key]}</span>
                        <ChevronRight size={16} aria-hidden className="shrink-0 text-faint group-hover:text-ink" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : (
            /* ------------------------------------------------ the week, then the published profile */
            <section className="rounded-[24px] bg-sand p-5" data-testid="status-card" data-status={status}>
              <div className="flex items-start gap-3.5">
                <span className={coach.is_published ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-volt text-black" : "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink2"}>
                  <ShieldCheck size={19} aria-hidden />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[16px] font-semibold leading-snug text-ink">{copy.title}</h2>
                  <p className="mt-0.5 text-[13.5px] leading-snug text-muted" data-testid="status-text">
                    {copy.text}
                  </p>
                </div>
              </div>
              <p className="mt-4 truncate border-t border-line2 pt-4 text-[13px] tabular text-ink2" data-testid="public-url">
                {publicUrl.replace(/^https?:\/\//, "")}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <ShareButton url={publicUrl} title={coach.display_name} variant="full" />
                <Link href={`/coach/${coach.slug}`} className="press inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-ink hover:bg-sand2">
                  {t.pro.nav.publicProfile}
                  <ExternalLink size={14} aria-hidden />
                </Link>
              </div>
            </section>
          )}

          {/* ------------------------------------------------ shortcuts */}
          <section>
            <h2 className="eyebrow text-muted">{h.shortcuts}</h2>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {shortcuts.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="press group flex items-center gap-3.5 py-3.5" data-testid={item.testId}>
                    <span className={item.count ? "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-volt-soft text-volt" : "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand2 text-ink2"}>
                      <item.icon size={19} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                        {item.label}
                        {item.soon ? <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">{t.pro.shell.soon}</span> : null}
                      </span>
                      <span className="block truncate text-[13px] text-muted">{item.text}</span>
                    </span>
                    {item.count ? <span className="stat text-[18px] text-volt">{item.count}</span> : null}
                    <ChevronRight size={17} aria-hidden className="shrink-0 text-faint group-hover:text-ink" />
                  </Link>
                </li>
              ))}
            </ul>
            {approved ? (
              <p className="mt-4 text-[12.5px] tabular text-faint">
                {h.stats.week} : {t.calendar.sessions.count(week.length)}
              </p>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
