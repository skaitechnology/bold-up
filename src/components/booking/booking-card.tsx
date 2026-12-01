"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { Check, Clock, MapPin, MessageCircle, RotateCcw, ShieldCheck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { respondBookingAction } from "@/lib/actions/bookings";
import { contactCoachAction } from "@/lib/actions/messages";
import { bookingAnchor } from "@/lib/calendar";
import type { BookingView } from "@/lib/data/bookings";
import { bookingActions, cancellationFeeCents, isCancellationFree, type BookingAction } from "@/lib/domain";
import { TIME_ZONE, formatDateTimeCompact, formatDayShort, formatDuration, formatPrice, formatTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { intlLocale } from "@/lib/i18n/config";
import { BOOKING_TONES } from "./tones";

// kept here for the components that already import it from this file
export { BOOKING_TONES };

/**
 * One booking, for the coach or for the customer, with the actions that role may take.
 * The customer's side also carries what the agenda promises: the coach's cancellation
 * policy reminded before cancelling, a message to the coach, and booking again.
 */
export function BookingCard({ booking, as }: { booking: BookingView; as: "coach" | "customer" }) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState<BookingAction | null>(null);
  const r = t.pro.requests;
  const a = t.site.agenda;

  const actions = bookingActions(booking, as);
  const date = new Date(booking.starts_at);
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale(locale), { timeZone: TIME_ZONE, ...options }).format(date);
  const past = new Date(booking.ends_at) <= new Date();
  const dimmed = booking.status === "declined" || booking.status === "cancelled";
  const upcoming = !past && !dimmed;
  const hidePrice = as === "customer" && booking.coach.pricesHidden;

  const run = (action: BookingAction) => {
    startTransition(async () => {
      const result = await respondBookingAction(booking.id, action);
      setConfirming(null);
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        router.refresh();
        return;
      }
      toast.success({ accept: r.accepted, decline: r.declined, cancel: r.cancelled, complete: r.completed }[action]);
      router.refresh();
    });
  };

  const labels: Record<BookingAction, string> = {
    accept: r.accept,
    decline: r.decline,
    cancel: as === "coach" ? r.cancel : booking.status === "requested" ? a.cancelRequest : a.cancel,
    complete: r.complete,
  };
  const needsConfirm = (action: BookingAction) => action === "decline" || action === "cancel";

  // What cancelling now means for the customer, under this coach's policy.
  const { cancelFreeHours, cancelFeePct } = booking.coach;
  const free = isCancellationFree(booking.starts_at, cancelFreeHours);
  const deadline = new Date(date.getTime() - cancelFreeHours * 3_600_000);
  const deadlineLabel = `${formatDayShort(deadline, locale)} ${t.common.at} ${formatTime(deadline, locale)}`;
  const cancelNotice =
    booking.status === "requested"
      ? a.policyPending
      : free
        ? a.policyFreeUntil(deadlineLabel)
        : hidePrice
          ? a.policyLateNoAmount(cancelFreeHours, cancelFeePct)
          : a.policyLate(cancelFreeHours, cancelFeePct, formatPrice(cancellationFeeCents(booking.price_cents, cancelFeePct), locale));

  return (
    <article
      id={bookingAnchor(booking.id)}
      className={clsx(
        "scroll-mt-28 rounded-[24px] bg-paper p-4 ring-1 ring-inset ring-line transition-[box-shadow,opacity] duration-300 md:p-5",
        // reached from the calendar: the card it points to stands out
        "target:ring-2 target:ring-volt",
        dimmed && "opacity-60",
      )}
      data-testid="booking-card"
      data-status={booking.status}
    >
      <div className="flex gap-4">
        <div
          className={clsx(
            "flex h-[78px] w-[64px] shrink-0 flex-col items-center justify-center rounded-[18px] leading-none",
            !upcoming ? "bg-sand text-muted" : booking.status === "accepted" ? "bg-volt text-black" : "bg-sand2 text-ink",
          )}
        >
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] opacity-75">{part({ weekday: "short" }).replace(".", "")}</span>
          <span className="stat mt-1 text-[26px]">{part({ day: "numeric" })}</span>
          <span className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] opacity-75">{part({ month: "short" }).replace(".", "")}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
            <h3 className="text-[16.5px] font-semibold tracking-tight text-ink">{booking.service_name}</h3>
            <Badge tone={BOOKING_TONES[booking.status]} size="sm">
              {booking.status === "requested" && past ? r.expired : t.common.bookingStatus[booking.status]}
            </Badge>
          </div>
          <p className="mt-0.5 text-[14.5px] text-ink2">
            {as === "coach" ? (
              <span className="font-medium" data-testid="booking-customer">
                {booking.customer.name}
              </span>
            ) : (
              <>
                {a.with}{" "}
                <Link href={`/coach/${booking.coach.slug}`} className="font-medium underline-offset-4 hover:underline">
                  {booking.coach.name}
                </Link>
              </>
            )}
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[13.5px] text-muted">
            <li className="inline-flex items-center gap-1.5 tabular">
              <Clock size={14} aria-hidden />
              {formatTime(booking.starts_at, locale)} – {formatTime(booking.ends_at, locale)} · {formatDuration(booking.duration_min)}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <MapPin size={14} aria-hidden />
              {t.common.locations[booking.location_kind]}
            </li>
            <li className="font-medium text-ink2">{hidePrice ? a.payCoach : formatPrice(booking.price_cents, locale)}</li>
          </ul>
        </div>
      </div>

      {booking.message ? (
        <blockquote className="mt-4 rounded-[18px] bg-sand px-4 py-3 text-[14px] leading-relaxed text-ink2">
          <span className="mb-1 block text-[12px] font-semibold text-muted">{as === "coach" ? r.customerMessage : a.yourMessage}</span>
          {booking.message}
        </blockquote>
      ) : null}

      {/* the customer always knows until when cancelling a confirmed session is free */}
      {as === "customer" && upcoming && booking.status === "accepted" && !confirming ? (
        <p className="mt-4 flex items-start gap-2 text-[12.5px] leading-snug text-muted" data-testid="booking-policy">
          <ShieldCheck size={14} aria-hidden className={clsx("mt-px shrink-0", free ? "text-volt" : "text-faint")} />
          {cancelNotice}
        </p>
      ) : null}

      {confirming ? (
        <div className="animate-fade-up mt-4 rounded-[18px] bg-sand px-4 py-4" data-testid="booking-confirm-box">
          <p className="text-[14.5px] font-semibold text-ink">{confirming === "decline" ? r.declineConfirm : as === "coach" ? r.cancelConfirm : a.cancelConfirm}</p>
          {as === "customer" ? (
            <>
              <p className="mt-2 flex items-start gap-2 text-[13px] leading-snug text-ink2" data-testid="cancel-policy">
                <ShieldCheck size={15} aria-hidden className={clsx("mt-px shrink-0", free || booking.status === "requested" ? "text-volt" : "text-danger")} />
                {cancelNotice}
              </p>
              <p className="mt-1.5 text-[12.5px] leading-snug text-muted">
                {a.cancelConfirmText} {a.policyNote}
              </p>
            </>
          ) : (
            <p className="mt-1 text-[13px] text-muted">{r.confirmText}</p>
          )}
          <div className="mt-3.5 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setConfirming(null)} disabled={pending}>
              {as === "coach" ? r.keep : a.keep}
            </Button>
            <Button variant="danger" size="sm" onClick={() => run(confirming)} loading={pending} data-testid="booking-confirm">
              {t.common.actions.confirm}
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12.5px] text-faint">{as === "coach" ? r.receivedOn(formatDateTimeCompact(booking.created_at, locale)) : a.requestedOn(formatDateTimeCompact(booking.created_at, locale))}</p>
          <div className="flex flex-wrap items-center gap-2">
            {as === "customer" && booking.coach.slug ? (
              <form action={contactCoachAction}>
                <input type="hidden" name="coachId" value={booking.coach.id} />
                <input type="hidden" name="back" value="/reservations" />
                <Button type="submit" variant="ghost" size="sm" icon={MessageCircle}>
                  {a.message}
                </Button>
              </form>
            ) : null}
            {as === "customer" && !upcoming && booking.coach.slug ? (
              <ButtonLink href={`/coach/${booking.coach.slug}?reserver=1`} variant="secondary" size="sm" icon={RotateCcw} data-testid="booking-again">
                {a.bookAgain}
              </ButtonLink>
            ) : null}
            {actions.map((action) => (
              <Button
                key={action}
                size="sm"
                variant={action === "accept" ? "accent" : action === "complete" ? "primary" : "secondary"}
                icon={action === "accept" || action === "complete" ? Check : X}
                loading={pending && !needsConfirm(action)}
                onClick={() => (needsConfirm(action) ? setConfirming(action) : run(action))}
                data-testid={`booking-${action}`}
              >
                {labels[action]}
              </Button>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
