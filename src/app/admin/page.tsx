import Link from "next/link";
import { ArrowUpRight, Building2, CalendarCheck, ChevronRight, CircleCheck, CircleX, FileSearch, Flag, HandHeart, Hourglass, Inbox, UserCheck, Users, type LucideIcon } from "lucide-react";
import { DemoBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Avatar, EmptyState, PageHeader } from "@/components/ui/misc";
import { countReportedReviews, countSapWaiting, getAdminStats, listRecentActivity, listReviewQueue, listVenuesAdmin } from "@/lib/data/admin";
import { formatDate, formatDateTimeCompact } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { mediaUrl } from "@/lib/media";

/** Overview of the platform: counts read from the database, the files to review, what happened lately. */
export default async function AdminDashboardPage() {
  const [{ t, locale }, stats, queue, activity, { inquiries, venues }, reported, sapToReview] = await Promise.all([
    getI18n(),
    getAdminStats(),
    listReviewQueue(),
    listRecentActivity(),
    listVenuesAdmin(),
    countReportedReviews(),
    countSapWaiting(),
  ]);
  const d = t.admin.dashboard;
  const ACTIVITY: Record<string, keyof typeof d.activity> = {
    "coach.approve": "coachApprove",
    "coach.reject": "coachReject",
    "coach.request_changes": "coachRequestChanges",
    "coach.suspend": "coachSuspend",
    "coach.reinstate": "coachReinstate",
    "coach.publish": "coachPublish",
    "coach.unpublish": "coachUnpublish",
    "document.approve": "documentApprove",
    "document.reject": "documentReject",
    "document.request_info": "documentRequestInfo",
    "qualification.verified": "qualificationVerified",
    "qualification.declared": "qualificationDeclared",
    "user.suspend": "userSuspend",
    "user.reinstate": "userReinstate",
    review_hide: "reviewHide",
    review_publish: "reviewPublish",
    review_dismiss: "reviewDismiss",
    "account.deletion_requested": "deletionRequested",
  };
  const activityLabel = (action: string) => d.activity[ACTIVITY[action] ?? "other"];
  const tiles: { label: string; value: number; icon: LucideIcon; href: string; accent?: boolean }[] = [
    { label: d.stats.pending, value: stats.coachesPending, icon: Hourglass, href: "/admin/coachs?statut=awaiting_review", accent: stats.coachesPending > 0 },
    { label: d.stats.documents, value: stats.documentsToReview, icon: FileSearch, href: "/admin/coachs?statut=awaiting_review", accent: stats.documentsToReview > 0 },
    { label: t.admin.sap.toReview, value: sapToReview, icon: HandHeart, href: "/admin/coachs?sap=waiting", accent: sapToReview > 0 },
    { label: t.reviews.admin.stat, value: reported, icon: Flag, href: "/admin/avis?filtre=signales", accent: reported > 0 },
    { label: d.stats.coaches, value: stats.coachesTotal, icon: UserCheck, href: "/admin/coachs" },
    { label: d.stats.approved, value: stats.coachesApproved, icon: CircleCheck, href: "/admin/coachs?statut=approved" },
    { label: d.stats.rejected, value: stats.coachesRejected, icon: CircleX, href: "/admin/coachs?statut=rejected" },
    { label: d.stats.customers, value: stats.customersTotal, icon: Users, href: "/admin/utilisateurs?role=customer" },
    { label: d.stats.bookings, value: stats.bookingsTotal, icon: CalendarCheck, href: "/admin" },
    { label: d.stats.venues, value: stats.venuesTotal, icon: Building2, href: "/admin/salles" },
  ];

  return (
    <div className="space-y-12">
      <PageHeader title={d.title} text={d.text} />

      {/* figures side by side, separated by hairlines: what waits for a decision is volt */}
      <ul className="stagger grid grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-line bg-line lg:grid-cols-5">
        {tiles.map((tile) => (
          <li key={tile.label} className="bg-base">
            <Link href={tile.href} className="press group block h-full p-5 transition-colors hover:bg-paper focus-visible:!rounded-none md:p-6" data-testid="admin-stat">
              <span className="flex items-center justify-between gap-2">
                <tile.icon size={18} strokeWidth={1.9} aria-hidden className={tile.accent ? "text-volt" : "text-faint"} />
                <ArrowUpRight size={15} aria-hidden className="text-faint opacity-0 transition-opacity group-hover:opacity-100" />
              </span>
              <span className={tile.accent ? "stat mt-5 block text-[40px] text-volt md:text-[48px]" : "stat mt-5 block text-[40px] text-ink md:text-[48px]"}>{tile.value}</span>
              <span className="mt-2 block text-[13px] leading-snug text-muted">{tile.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-14">
        <section className="min-w-0">
          <h2 className="display text-[24px] text-ink">
            {d.queueTitle} {queue.length ? <span className="stat ml-1 text-[22px] text-volt">{queue.length}</span> : null}
          </h2>
          {queue.length === 0 ? (
            <EmptyState className="mt-5" icon={Inbox} title={d.queueEmpty} text={d.queueEmptyText} />
          ) : (
            <ul className="stagger mt-4 divide-y divide-line border-y border-line">
              {queue.map((coach) => (
                <li key={coach.id} className="flex items-center gap-4 py-4" data-testid="queue-item">
                  <Avatar src={mediaUrl(coach.photo_path)} name={coach.display_name} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-display text-[17px] font-bold tracking-[-0.015em] text-ink">
                      {coach.display_name}
                      {coach.is_demo ? <DemoBadge label={t.common.demo} /> : null}
                    </p>
                    <p className="mt-1 truncate text-[13.5px] text-muted">
                      {[coach.city, coach.submitted_at ? d.submittedOn(formatDate(coach.submitted_at, locale)) : null].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <ButtonLink href={`/admin/coachs/${coach.id}`} size="sm" iconRight={ChevronRight} className="shrink-0" data-testid="queue-review">
                    {d.review}
                  </ButtonLink>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="min-w-0 space-y-12">
          <section>
            <h2 className="eyebrow text-faint">{d.activityTitle}</h2>
            {activity.length === 0 ? (
              <p className="mt-4 text-[14px] text-muted">{d.activityEmpty}</p>
            ) : (
              <ol className="mt-4 space-y-4 border-l border-line pl-5">
                {activity.map((entry) => (
                  <li key={entry.id} className="relative text-[14px]">
                    <span aria-hidden className="absolute -left-[24.5px] top-[7px] h-2 w-2 rounded-full bg-line2 ring-4 ring-base" />
                    <p className="font-medium text-ink">{activityLabel(entry.action)}</p>
                    <p className="tabular mt-0.5 text-[12px] text-faint">{formatDateTimeCompact(entry.created_at, locale)}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
          <section>
            <div className="flex items-center justify-between gap-3">
              <h2 className="eyebrow text-faint">{d.inquiriesTitle}</h2>
              <Link href="/admin/salles" className="text-[13px] font-semibold text-ink underline decoration-line2 underline-offset-[5px] transition-colors hover:decoration-volt">
                {t.common.actions.seeAll}
              </Link>
            </div>
            {inquiries.length === 0 ? (
              <p className="mt-4 text-[14px] text-muted">{d.inquiriesEmpty}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {inquiries.slice(0, 4).map((inquiry) => (
                  <li key={inquiry.id} className="py-3.5 text-[14px]">
                    <p className="font-semibold text-ink">
                      {inquiry.name} <span className="font-normal text-muted">· {venues.find((venue) => venue.id === inquiry.venue_id)?.name}</span>
                    </p>
                    <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed text-muted">{inquiry.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
