"use client";

import Link from "next/link";
import { EyeOff, Flag, MessageSquareText, PencilLine, Trash2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { ChoiceChip, Field, Textarea } from "@/components/ui/field";
import { EmptyState, Notice, ProgressBar } from "@/components/ui/misc";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { deleteReviewAction, reportReviewAction } from "@/lib/actions/reviews";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { mediaUrl } from "@/lib/media";
import { REPORT_REASONS, REVIEW_NOTE_MAX, starCounts, type MyReview, type ReportReason, type SpotReview } from "./model";
import { ReviewForm } from "./review-form";
import { ratingLabel, Stars } from "./stars";

const STEP = 6;
const textButton = "press -mx-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-[13px] font-medium text-muted hover:text-ink focus-visible:!rounded-full";

/** Reviews of a street workout spot: the average, the reviews, and what the visitor can do with them. */
export function SpotReviews({
  venueId,
  userId,
  rating,
  reviews,
  mine,
}: {
  venueId: string;
  /** Null for a visitor who is not signed in. */
  userId: string | null;
  rating: { average: number; total: number } | null;
  reviews: SpotReview[];
  mine: MyReview | null;
}) {
  const { t, locale } = useI18n();
  const r = t.reviews;
  const router = useRouter();
  const pathname = usePathname();
  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [reporting, setReporting] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("offensive");
  const [note, setNote] = useState("");
  const [reported, setReported] = useState<string[]>([]);
  const [photo, setPhoto] = useState<{ src: string; alt: string } | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [limit, setLimit] = useState(STEP);
  const [pending, startTransition] = useTransition();

  const signInHref = `/connexion?next=${encodeURIComponent(`${pathname}#avis`)}`;
  // the person's own review comes first
  const ordered = [...reviews.filter((review) => review.isMine), ...reviews.filter((review) => !review.isMine)];
  const hidden = mine?.status === "hidden";

  const write = userId ? (
    <Button icon={PencilLine} onClick={() => setFormOpen(true)} data-testid="review-write">
      {mine ? r.form.titleEdit : r.write}
    </Button>
  ) : (
    <Link href={signInHref} className={buttonClass({})} data-testid="review-sign-in">
      {r.signIn}
    </Link>
  );

  const remove = () =>
    startTransition(async () => {
      if (!mine) return;
      const result = await deleteReviewAction(mine.id);
      if (!result.ok) return toast.error(t.common.errors[result.error]);
      toast.success(r.remove.done);
      setDeleteOpen(false);
      router.refresh();
    });

  const report = () =>
    startTransition(async () => {
      if (!reporting) return;
      const result = await reportReviewAction({ reviewId: reporting, reason, note });
      if (!result.ok) return toast.error(t.common.errors[result.error]);
      setReported((list) => [...list, reporting]);
      setReportOpen(false);
      toast.success(r.report.done);
    });

  const ownActions = (
    <>
      <button type="button" className={textButton} onClick={() => setFormOpen(true)} data-testid="review-edit">
        <PencilLine size={15} aria-hidden />
        {t.common.actions.edit}
      </button>
      <button type="button" className={`${textButton} hover:!text-danger`} onClick={() => setDeleteOpen(true)} data-testid="review-delete">
        <Trash2 size={15} aria-hidden />
        {t.common.actions.delete}
      </button>
    </>
  );

  return (
    <section id="avis" className="mt-16 scroll-mt-24 border-t border-line pt-12 md:mt-20 md:pt-16" data-testid="spot-reviews">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h2 className="display text-[30px] text-ink md:text-[40px]">{r.title}</h2>
          <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-muted">{r.text}</p>
        </div>
        {/* the empty state carries its own button */}
        {rating ? <div className="shrink-0">{hidden ? null : write}</div> : null}
      </div>

      {hidden ? (
        <div className="mt-7">
          <Notice tone="warn" icon={EyeOff} title={r.hiddenTitle}>
            {r.hiddenText}
            <div className="mt-2 flex flex-wrap gap-x-6">{ownActions}</div>
          </Notice>
        </div>
      ) : null}

      {!rating ? (
        <EmptyState className="mt-8" icon={MessageSquareText} title={r.empty} text={r.emptyText} action={hidden ? undefined : write} />
      ) : (
        <div className="mt-9 grid gap-9 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-16">
          <div className="flex items-center gap-7 self-start lg:block" data-testid="rating-summary">
            <div className="shrink-0">
              <p className="sr-only">{r.average(ratingLabel(rating.average, locale), r.count(rating.total))}</p>
              <p aria-hidden className="stat text-[60px] text-ink md:text-[76px]">
                {ratingLabel(rating.average, locale)}
              </p>
              <Stars value={rating.average} size={18} className="mt-2" />
              <p aria-hidden className="mt-2 text-[13.5px] text-muted">
                {r.count(rating.total)}
              </p>
            </div>
            {/* the bars need every review on the page */}
            {reviews.length === rating.total ? (
              <ul className="min-w-0 flex-1 space-y-2 lg:mt-6">
                {starCounts(reviews).map(({ stars, total }) => (
                  <li key={stars} className="flex items-center gap-3 text-[12.5px] text-muted">
                    <span aria-hidden className="tabular w-2">
                      {stars}
                    </span>
                    <ProgressBar value={(total / reviews.length) * 100} label={r.starsRow(stars, total)} />
                    <span aria-hidden className="tabular w-4 text-right">
                      {total}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="min-w-0">
            <ul className="divide-y divide-line border-y border-line">
              {ordered.slice(0, limit).map((review) => (
                <li key={review.id} className="py-6" data-testid="review-item" data-mine={review.isMine ? "true" : undefined}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <p className="font-display text-[16.5px] font-bold tracking-[-0.015em] text-ink">{review.isMine ? `${review.authorName} · ${r.mine}` : review.authorName}</p>
                    <Stars value={review.rating} label={r.stars(review.rating)} />
                  </div>
                  <p className="mt-1 text-[12.5px] text-muted">
                    <time dateTime={review.createdAt}>{formatDate(review.createdAt, locale)}</time>
                    {review.edited ? ` · ${r.edited}` : null}
                  </p>
                  {review.body ? <p className="mt-3 max-w-2xl whitespace-pre-line text-[15px] leading-relaxed text-ink2 [overflow-wrap:anywhere]">{review.body}</p> : null}
                  {review.photos.length ? (
                    <ul className="mt-4 flex flex-wrap gap-2.5">
                      {review.photos.map((path, index) => {
                        const src = mediaUrl(path, "review-media") ?? "";
                        return (
                          <li key={path}>
                            <button
                              type="button"
                              aria-label={r.openPhoto(index + 1)}
                              onClick={() => {
                                setPhoto({ src, alt: r.photoAlt(review.authorName, index + 1) });
                                setPhotoOpen(true);
                              }}
                              className="press block h-24 w-24 overflow-hidden rounded-2xl bg-sand2 focus-visible:!rounded-2xl"
                              data-testid="review-photo-open"
                            >
                              <img src={src} alt={r.photoAlt(review.authorName, index + 1)} loading="lazy" className="h-full w-full object-cover" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                  <div className="mt-2 flex flex-wrap gap-x-6">
                    {review.isMine ? (
                      ownActions
                    ) : reported.includes(review.id) ? (
                      <span className={textButton}>
                        <Flag size={14} aria-hidden />
                        {r.report.already}
                      </span>
                    ) : userId ? (
                      <button
                        type="button"
                        className={textButton}
                        onClick={() => {
                          setReporting(review.id);
                          setReason("offensive");
                          setNote("");
                          setReportOpen(true);
                        }}
                        data-testid="review-report"
                      >
                        <Flag size={14} aria-hidden />
                        {r.report.action}
                      </button>
                    ) : (
                      <Link href={signInHref} className={textButton} data-testid="review-report">
                        <Flag size={14} aria-hidden />
                        {r.report.action}
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {ordered.length > limit ? (
              <Button variant="secondary" className="mt-6" onClick={() => setLimit((value) => value + STEP)} data-testid="review-more">
                {r.more}
              </Button>
            ) : null}
          </div>
        </div>
      )}

      {userId ? <ReviewForm venueId={venueId} userId={userId} mine={mine} open={formOpen} onClose={() => setFormOpen(false)} /> : null}

      <Sheet
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={r.remove.title}
        closeLabel={t.common.actions.close}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" block onClick={() => setDeleteOpen(false)}>
              {t.common.actions.cancel}
            </Button>
            <Button variant="danger" block loading={pending} onClick={remove} data-testid="review-delete-confirm">
              {r.remove.confirm}
            </Button>
          </div>
        }
      >
        <p className="text-[14.5px] leading-relaxed text-ink2">{r.remove.text}</p>
      </Sheet>

      <Sheet
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title={r.report.title}
        description={r.report.text}
        closeLabel={t.common.actions.close}
        footer={
          <Button block size="lg" loading={pending} onClick={report} data-testid="review-report-submit">
            {r.report.submit}
          </Button>
        }
      >
        <div className="space-y-5 pt-2">
          <div role="radiogroup" aria-label={r.report.title} className="flex flex-wrap gap-2">
            {REPORT_REASONS.map((key) => (
              <ChoiceChip key={key} type="radio" name="report-reason" value={key} checked={reason === key} onChange={() => setReason(key)}>
                {r.report.reasons[key]}
              </ChoiceChip>
            ))}
          </div>
          <Field label={r.report.note} optional={t.common.optional}>
            <Textarea rows={3} maxLength={REVIEW_NOTE_MAX} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
        </div>
      </Sheet>

      <Sheet open={photoOpen} onClose={() => setPhotoOpen(false)} title={r.photosTitle} closeLabel={t.common.actions.close} size="lg">
        {photo ? <img src={photo.src} alt={photo.alt} className="mx-auto max-h-[70dvh] w-auto max-w-full rounded-2xl object-contain" /> : null}
      </Sheet>
    </section>
  );
}
