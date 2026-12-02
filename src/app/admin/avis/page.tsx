import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, Flag, MessageSquareText } from "lucide-react";
import { ActionButton } from "@/components/admin/admin-toggle";
import type { ReportReason } from "@/components/reviews/model";
import { Stars } from "@/components/reviews/stars";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { ChipLink } from "@/components/ui/chip";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { moderateReviewAction } from "@/lib/actions/admin";
import { requireAdmin } from "@/lib/auth/session";
import { listReviewsAdmin } from "@/lib/data/admin";
import { formatDate, formatDateTimeCompact } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { mediaUrl } from "@/lib/media";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.reviews.admin.title };
}

const FILTERS = ["signales", "masques"] as const;
type Filter = (typeof FILTERS)[number];

/** Moderation of spot reviews: what was reported first, then the latest. */
export default async function AdminReviewsPage({ searchParams }: { searchParams: Promise<{ filtre?: string }> }) {
  await requireAdmin("/admin/avis");
  const [params, { t, locale }, all] = await Promise.all([searchParams, getI18n(), listReviewsAdmin()]);
  const a = t.reviews.admin;
  const filter = (FILTERS as readonly string[]).includes(params.filtre ?? "") ? (params.filtre as Filter) : null;
  const reported = all.filter((review) => review.openReports.length > 0);
  const hidden = all.filter((review) => review.status === "hidden");
  const reviews = filter === "signales" ? reported : filter === "masques" ? hidden : all;
  const tabs = [
    { key: null, label: a.filterAll, total: all.length },
    { key: "signales", label: a.filterReported, total: reported.length },
    { key: "masques", label: a.filterHidden, total: hidden.length },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={a.title} text={a.text} />
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
        {tabs.map((tab) => (
          <ChipLink key={tab.key ?? "all"} href={tab.key ? `/admin/avis?filtre=${tab.key}` : "/admin/avis"} active={filter === tab.key} quiet={tab.key === null} size="sm">
            {tab.label}
            <span className="tabular opacity-60">{tab.total}</span>
          </ChipLink>
        ))}
      </div>

      {reviews.length === 0 ? (
        <EmptyState icon={MessageSquareText} title={all.length === 0 ? a.empty : a.emptyFilter} text={all.length === 0 ? a.emptyText : undefined} />
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {reviews.map((review) => {
            const closed = review.reports.length - review.openReports.length;
            return (
              <li key={review.id} className="grid gap-x-8 gap-y-4 py-6 lg:grid-cols-[minmax(0,1fr)_auto]" data-testid="admin-review" data-status={review.status} data-reported={review.openReports.length > 0 ? "true" : "false"}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={review.status === "hidden" ? "warn" : "outline"} size="sm">
                      {review.status === "hidden" ? a.hidden : a.published}
                    </Badge>
                    {review.openReports.length ? (
                      <Badge tone="danger" size="sm" icon={Flag}>
                        {a.reports(review.openReports.length)}
                      </Badge>
                    ) : null}
                    <Stars value={review.rating} label={t.reviews.stars(review.rating)} />
                  </div>
                  <p className="mt-3 font-display text-[17px] font-bold tracking-[-0.015em] text-ink">
                    <Link href={`/street-workout/${review.venue.slug}#avis`} target="_blank" className="inline-flex items-center gap-1.5 underline decoration-line2 underline-offset-4 hover:decoration-volt" title={a.viewSpot}>
                      {review.venue.name}
                      <ExternalLink size={14} aria-hidden className="shrink-0 text-muted" />
                    </Link>
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                    <span className="[overflow-wrap:anywhere]">
                      {a.author} : {review.author.full_name || "—"} · {review.author.email}
                    </span>
                    {review.author.is_demo ? <DemoBadge label={t.common.demo} /> : null}
                    <span className="tabular">{formatDate(review.created_at, locale)}</span>
                  </p>
                  <p className={review.body ? "mt-3 max-w-3xl whitespace-pre-line text-[15px] leading-relaxed text-ink2 [overflow-wrap:anywhere]" : "mt-3 text-[14px] text-faint"}>{review.body || a.noText}</p>
                  {review.photos.length ? (
                    <ul className="mt-4 flex flex-wrap gap-2.5">
                      {review.photos.map((path, index) => {
                        const src = mediaUrl(path, "review-media") ?? "";
                        return (
                          <li key={path}>
                            <a href={src} target="_blank" rel="noopener noreferrer" className="press block h-24 w-24 overflow-hidden rounded-2xl bg-sand2 focus-visible:!rounded-2xl">
                              <img src={src} alt={t.reviews.photoAlt(review.author.full_name || "—", index + 1)} loading="lazy" className="h-full w-full object-cover" />
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                  {review.openReports.length ? (
                    <ul className="mt-5 space-y-3 rounded-2xl bg-sand px-4 py-3.5 text-[13.5px]">
                      {review.openReports.map((report) => (
                        <li key={report.id}>
                          <p className="font-semibold text-ink">{t.reviews.report.reasons[report.reason as ReportReason]}</p>
                          {report.note ? <p className="mt-0.5 text-ink2 [overflow-wrap:anywhere]">{report.note}</p> : null}
                          <p className="mt-0.5 text-[12.5px] text-muted">{a.reportBy(report.profiles?.full_name || "—", formatDateTimeCompact(report.created_at, locale))}</p>
                        </li>
                      ))}
                    </ul>
                  ) : closed > 0 ? (
                    <p className="mt-3 text-[12.5px] text-muted">{a.closedReports(closed)}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-start gap-2 lg:flex-col lg:items-stretch">
                  {review.status === "hidden" ? (
                    <ActionButton action={moderateReviewAction.bind(null, review.id, "publish")} label={a.publish} success={a.publishedDone} testId="review-publish" />
                  ) : (
                    <ActionButton action={moderateReviewAction.bind(null, review.id, "hide")} label={a.hide} success={a.hiddenDone} variant="danger" testId="review-hide" />
                  )}
                  {review.openReports.length ? <ActionButton action={moderateReviewAction.bind(null, review.id, "dismiss")} label={a.dismiss} success={a.dismissedDone} testId="review-dismiss" /> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
