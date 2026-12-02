import { clsx } from "clsx";
import { Star } from "lucide-react";
import { intlLocale, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { STAR_VALUES, starFill } from "./model";

/** "4,3" in French, "4.3" in English. */
export function ratingLabel(average: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale(locale), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(average);
}

/** Five stars filled up to `value`. Pass `label` when nothing next to them says the figure. */
export function Stars({ value, size = 16, label, className }: { value: number; size?: number; label?: string; className?: string }) {
  return (
    <span className={clsx("inline-flex shrink-0 gap-0.5", className)} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {STAR_VALUES.map((star) => {
        const fill = starFill(value, star);
        return (
          <span key={star} className="relative inline-flex">
            <Star size={size} strokeWidth={1.6} className="fill-sand2 text-line2" aria-hidden />
            {fill > 0 ? (
              <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star size={size} strokeWidth={1.6} className="max-w-none fill-volt text-volt-edge" aria-hidden />
              </span>
            ) : null}
          </span>
        );
      })}
    </span>
  );
}

/** "★ 4,3 (12 avis)", for a card or the top of a page. */
export function RatingLine({ rating, t, locale, className }: { rating: { average: number; total: number }; t: Dictionary; locale: Locale; className?: string }) {
  const value = ratingLabel(rating.average, locale);
  return (
    <span className={clsx("inline-flex items-center gap-1.5 text-[13px]", className)} data-testid="rating-summary">
      <Star size={14} className="fill-volt text-volt-edge" strokeWidth={1.6} aria-hidden />
      <span className="sr-only">{t.reviews.average(value, t.reviews.count(rating.total))}</span>
      <span aria-hidden className="tabular font-bold text-ink">
        {value}
      </span>
      <span aria-hidden className="text-muted">
        {t.reviews.count(rating.total)}
      </span>
    </span>
  );
}
