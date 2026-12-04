"use client";

import { clsx } from "clsx";
import Link from "next/link";
import { ArrowRight, LoaderCircle, PencilLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { spotReviewsPreviewAction } from "@/lib/actions/reviews";
import { formatDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import type { MyReview, SpotRating, SpotReview } from "./model";
import { ReviewForm } from "./review-form";
import { ratingLabel, Stars } from "./stars";

type Preview = { signedIn: boolean; userId: string | null; rating: SpotRating | null; latest: SpotReview[]; mine: MyReview | null };

/**
 * The reviews of a street workout spot, at the top of its sheet in Explorer: the average and
 * how many, the two latest, and « Donner un avis » right there. A visitor who is not signed in
 * is sent to sign in, then brought back to this spot with the form open (`resume`).
 */
export function SpotReviewSummary({ venueId, pageHref, rating: known, resume = false }: { venueId: string; pageHref: string; rating: SpotRating | null | undefined; resume?: boolean }) {
  const { t, locale } = useI18n();
  const r = t.reviews;
  const [preview, setPreview] = useState<Preview | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const router = useRouter();

  useEffect(() => {
    let live = true;
    spotReviewsPreviewAction(venueId)
      .then((result) => {
        if (!live || !result) return;
        setPreview(result);
        if (resume && result.signedIn && version === 0) setFormOpen(true);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // `resume` only matters for the first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [venueId, version]);
  /** Sign in, then come back to this very view of Explorer, with the form to open. */
  const signIn = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("avis", "1");
    router.push(`/connexion?next=${encodeURIComponent(url.pathname + url.search)}`);
  };

  const rating = preview ? preview.rating : (known ?? null);

  return (
    <section className="border-t border-line py-4 first:border-t-0 first:pt-0" aria-labelledby={`reviews-${venueId}`} data-testid="sheet-reviews">
      <div className="flex items-center justify-between gap-3">
        <h3 id={`reviews-${venueId}`} className="eyebrow text-faint">
          {r.title}
        </h3>
        <Link href={`${pageHref}#avis`} className="press inline-flex h-8 shrink-0 items-center gap-1 text-[12.5px] font-semibold text-ink underline decoration-line2 underline-offset-4 hover:decoration-volt" data-testid="sheet-reviews-all">
          {r.seeAll}
          <ArrowRight size={13} aria-hidden />
        </Link>
      </div>

      <div className="mt-2 flex items-center gap-2.5" data-testid="sheet-rating">
        {rating && rating.total > 0 ? (
          <>
            <span className="stat text-[26px] leading-none text-ink">{ratingLabel(rating.average, locale)}</span>
            <span className="min-w-0">
              <Stars value={rating.average} size={15} label={r.average(ratingLabel(rating.average, locale), r.count(rating.total))} />
              <span className="block text-[12.5px] text-muted">{r.count(rating.total)}</span>
            </span>
          </>
        ) : (
          <span className="text-[14px] text-muted">{r.noneShort}</span>
        )}
      </div>

      {preview === null ? (
        <p className="mt-3 flex items-center gap-2 text-[12.5px] text-muted">
          <LoaderCircle size={14} className="animate-spin" aria-hidden />
          {r.loading}
        </p>
      ) : preview.latest.length ? (
        <ul className="mt-3 space-y-2.5" aria-label={r.latest}>
          {preview.latest.map((review) => (
            <li key={review.id} className="rounded-[18px] bg-sand2/60 p-3">
              <p className="flex items-center gap-2 text-[12.5px]">
                <Stars value={review.rating} size={12} label={r.stars(review.rating)} />
                <span className="min-w-0 truncate font-semibold text-ink">{review.isMine ? r.mine : review.authorName}</span>
                <span className="shrink-0 text-faint">{formatDate(review.createdAt, locale)}</span>
              </p>
              {review.body ? <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-relaxed text-ink2">{review.body}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3.5">
        {preview?.signedIn && preview.userId ? (
          <button type="button" onClick={() => setFormOpen(true)} className={clsx(buttonClass({ size: "sm" }))} data-testid="sheet-review-write">
            <PencilLine size={15} aria-hidden />
            {preview.mine ? r.edit : r.give}
          </button>
        ) : preview ? (
          <button type="button" onClick={signIn} className={buttonClass({ size: "sm" })} data-testid="sheet-review-sign-in">
            <PencilLine size={15} aria-hidden />
            {r.give}
          </button>
        ) : null}
      </div>

      {preview?.userId ? (
        <ReviewForm
          venueId={venueId}
          userId={preview.userId}
          mine={preview.mine}
          open={formOpen}
          onClose={() => {
            setFormOpen(false);
            setVersion((value) => value + 1);
          }}
        />
      ) : null}
    </section>
  );
}
