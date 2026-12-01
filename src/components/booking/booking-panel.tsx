"use client";

import Link from "next/link";
import { clsx } from "clsx";
import { CalendarCheck, CalendarPlus, Check, ChevronRight, Clock, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { SlotPicker } from "@/components/calendar/slot-picker";
import { DemoBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { SuccessMark } from "@/components/ui/motion";
import { getOpenSlotsAction, requestBookingAction } from "@/lib/actions/bookings";
import { DEFAULT_CANCEL_POLICY, type LocationKind } from "@/lib/domain";
import { formatDayLong, formatDuration, formatPrice, formatTime, parisDateKey } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { GuaranteeDemo } from "./guarantee-demo";
import { buildSessionIcs, downloadIcs } from "./ics";

/** `price_cents` is null when the coach shows « Prix sur demande »: the figure never reaches the browser. */
export type BookableService = { id: string; name: string; description: string; duration_min: number; price_cents: number | null };

type Props = {
  coach: { id: string; slug: string; displayName: string; acceptingBookings: boolean };
  services: BookableService[];
  locations: LocationKind[];
  signedIn: boolean;
  isOwn: boolean;
  /** Bookable only when the profile is approved and published. */
  bookable: boolean;
  initialServiceId?: string;
  /** The coach's own cancellation policy, reminded before the request is sent. */
  policy?: { freeHours: number; feePct: number };
};

type Draft = { serviceId: string; startsAt: string | null; location: LocationKind; message: string };
type Slots = { slots: string[]; failed: boolean };
/** What was just requested, kept for the confirmation. */
type Sent = { id: string; service: BookableService; startsAt: string; location: LocationKind };

/** Step marker: its number, then a tick once the step is answered. */
function Step({ index, done }: { index: number; done: boolean }) {
  return (
    <span
      aria-hidden
      className={clsx(
        "inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular transition-colors duration-300",
        done ? "bg-ink text-black" : "bg-sand2 text-muted",
      )}
    >
      {done ? <Check size={12} strokeWidth={3.2} /> : index}
    </span>
  );
}

/**
 * The whole booking request, in one panel: service, day and time (by day, week or month),
 * place, message, then an animated confirmation. Slots come from the database and the
 * request is stored there; nothing is simulated, except the optional « Garantir ma
 * réservation » walkthrough at the very end, which is labelled as a demonstration.
 */
export function BookingPanel({ coach, services, locations, signedIn, isOwn, bookable, initialServiceId, policy = DEFAULT_CANCEL_POLICY }: Props) {
  const { t, locale } = useI18n();
  const b = t.site.booking;
  const router = useRouter();
  const storageKey = `bu.booking.${coach.id}`;

  const [serviceId, setServiceId] = useState(initialServiceId ?? services[0]?.id ?? "");
  // Free times are kept per session length: going back to a service, or to another one of
  // the same length, shows its times at once.
  const [cache, setCache] = useState<Record<number, Slots>>({});
  const cacheRef = useRef(cache);
  const [day, setDay] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [location, setLocation] = useState<LocationKind>(locations[0] ?? "to_agree");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const [guarantee, setGuarantee] = useState(false);
  const [submitting, startSubmit] = useTransition();
  const restored = useRef<Draft | null>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLSpanElement>(null);

  const service = services.find((item) => item.id === serviceId) ?? services[0];
  const duration = service?.duration_min ?? 0;
  const durationRef = useRef(duration);
  const loaded = cache[duration];
  const slots = loaded ? loaded.slots : null;
  const durations = useMemo(() => [...new Set(services.map((item) => item.duration_min))], [services]);

  useEffect(() => {
    cacheRef.current = cache;
    durationRef.current = duration;
  });

  /** Free times arrived (or were already there) for the length now on screen: keep the choice if it still exists. */
  const adopt = useCallback((list: string[]) => {
    const wanted = restored.current?.startsAt;
    restored.current = null;
    if (wanted && list.includes(wanted)) {
      setDay(parisDateKey(wanted));
      setStartsAt(wanted);
      return;
    }
    setStartsAt((current) => (current && list.includes(current) ? current : null));
    setDay((current) => (current && list.some((slot) => parisDateKey(slot) === current) ? current : list[0] ? parisDateKey(list[0]) : null));
  }, []);

  const load = useCallback(
    async (length: number): Promise<Slots> => {
      const result = await getOpenSlotsAction(coach.id, length);
      const entry: Slots = result.ok ? { slots: result.data, failed: false } : { slots: [], failed: true };
      setCache((current) => ({ ...current, [length]: entry }));
      return entry;
    },
    [coach.id],
  );

  // A visitor who had to sign in comes back to the choices they had made.
  useEffect(() => {
    let draft: Draft;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return;
      sessionStorage.removeItem(storageKey);
      draft = JSON.parse(raw) as Draft;
    } catch {
      return; // nothing to restore
    }
    const restoredService = services.find((item) => item.id === draft.serviceId);
    if (!restoredService) return;
    restored.current = draft;
    const frame = requestAnimationFrame(() => {
      setServiceId(draft.serviceId);
      setLocation(draft.location);
      setMessage(draft.message);
      const known = cacheRef.current[restoredService.duration_min];
      if (known) adopt(known.slots);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The chosen length first, then the others in the background, so that switching service never waits.
  useEffect(() => {
    if (!bookable || !duration) return;
    let cancelled = false;
    (async () => {
      for (const length of [duration, ...durations.filter((item) => item !== duration)]) {
        if (cancelled) return;
        if (cacheRef.current[length]) continue;
        const entry = await load(length);
        if (!cancelled && length === durationRef.current) adopt(entry.slots);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bookable, duration, durations, load, adopt]);

  // Each new step starts at its top: the phone's sheet was scrolled down to the request button.
  const step = sent ? (guarantee ? "guarantee" : "sent") : "form";
  useEffect(() => {
    if (step !== "form") topRef.current?.scrollIntoView({ block: "nearest" });
  }, [step]);

  // Today as seen from Paris, whatever the device's own time zone.
  const today = useMemo(() => parisDateKey(new Date()), []);

  const priceOf = (item: BookableService) => (item.price_cents == null ? b.onRequest : formatPrice(item.price_cents, locale));
  const policyText = t.site.coach.cancellationPolicy(policy.freeHours, policy.feePct);

  // ---------------------------------------------------------------- after the request: confirmation, then the optional demo

  if (sent) {
    const endsAt = new Date(new Date(sent.startsAt).getTime() + sent.service.duration_min * 60_000).toISOString();
    const when = `${formatDayLong(sent.startsAt, locale)} ${t.common.at} ${formatTime(sent.startsAt, locale)}`;
    const due = sent.service.price_cents == null ? b.payCoach : `${formatPrice(sent.service.price_cents, locale)} · ${b.payCoach.toLowerCase()}`;

    if (guarantee) {
      return (
        <div key="guarantee" className="lg:-mx-2 lg:max-h-[calc(100dvh-212px)] lg:overflow-y-auto lg:px-2">
          <span ref={topRef} aria-hidden className="block" />
          <GuaranteeDemo coachName={coach.displayName} session={{ service: sent.service.name, when, price: due }} policy={policy} onBack={() => setGuarantee(false)} />
        </div>
      );
    }

    const addToCalendar = () =>
      downloadIcs(
        b.calendarFile,
        buildSessionIcs({
          uid: sent.id,
          title: b.calendarTitle(sent.service.name, coach.displayName),
          description: `${b.calendarPending}\n${policyText}`,
          location: t.common.locations[sent.location],
          startsAt: sent.startsAt,
          endsAt,
          tentative: true,
          url: `${window.location.origin}/reservations`,
        }),
      );

    return (
      <div key="sent" className="lg:-mx-2 lg:max-h-[calc(100dvh-212px)] lg:overflow-y-auto lg:px-2" data-testid="booking-sent">
        <span ref={topRef} aria-hidden className="block" />
        <div className="flex flex-col items-center pt-3 text-center">
          <SuccessMark size={72} />
          <p className="eyebrow animate-fade-up mt-6 text-volt">{b.sentEyebrow}</p>
          <h3 className="display animate-fade-up mt-2 text-[26px] leading-[1.05] text-ink">{b.sentTitle}</h3>
          <p className="animate-fade-up mt-2.5 max-w-xs text-[14.5px] leading-relaxed text-muted">{b.sentText(coach.displayName)}</p>
        </div>

        <dl className="stagger mt-6 divide-y divide-line border-y border-line text-[14px]" data-testid="booking-recap">
          {[
            { label: b.stepService, value: `${sent.service.name} · ${formatDuration(sent.service.duration_min)}` },
            { label: b.stepSlot, value: when },
            { label: b.recapCoach, value: coach.displayName },
            { label: b.recapPlace, value: t.common.locations[sent.location] },
            { label: b.recapPrice, value: due },
          ].map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 py-3">
              <dt className="shrink-0 text-muted">{row.label}</dt>
              <dd className="min-w-0 text-right font-medium capitalize-first text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-4 flex items-start gap-2 text-[12.5px] leading-snug text-muted">
          <ShieldCheck size={14} aria-hidden className="mt-0.5 shrink-0 text-volt" />
          {policyText}
        </p>

        <div className="mt-5 grid gap-2">
          <ButtonLink href="/reservations" size="lg" icon={CalendarCheck} block data-testid="booking-see-agenda">
            {b.seeAgenda}
          </ButtonLink>
          <Button variant="secondary" size="lg" icon={CalendarPlus} block onClick={addToCalendar} data-testid="booking-ics">
            {b.addToCalendar}
          </Button>
        </div>

        {/* the prototype's card imprint, as an optional walkthrough */}
        <button
          type="button"
          onClick={() => setGuarantee(true)}
          className="press mt-4 flex w-full items-center gap-3 rounded-[20px] bg-sand px-4 py-3.5 text-left hover:bg-sand2"
          data-testid="guarantee-open"
        >
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold text-ink">
              {b.guarantee.cta}
              <DemoBadge label={t.common.demo} />
            </span>
            <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{b.guarantee.ctaText}</span>
          </span>
          <ChevronRight size={18} aria-hidden className="shrink-0 text-faint" />
        </button>
      </div>
    );
  }

  if (isOwn) {
    return (
      <div className="rounded-[20px] bg-sand px-4 py-5 text-center">
        <p className="text-[14.5px] text-muted">{t.site.coach.ownProfile}</p>
        <ButtonLink href="/pro/profil" variant="secondary" className="mt-4">
          {t.site.coach.editProfile}
        </ButtonLink>
      </div>
    );
  }

  if (!bookable || !coach.acceptingBookings || services.length === 0) {
    return <p className="rounded-[20px] bg-sand px-4 py-5 text-center text-[14.5px] text-muted">{t.site.coach.notAccepting}</p>;
  }

  const chooseService = (id: string) => {
    setServiceId(id);
    const next = services.find((item) => item.id === id);
    const known = next ? cache[next.duration_min] : undefined;
    // another length already loaded: its times are shown at once, and the choice is kept when it still fits
    if (known && next && next.duration_min !== duration) adopt(known.slots);
  };

  const chooseSlot = (slot: string) => {
    setStartsAt(slot);
    setDay(parisDateKey(slot));
    setError(null);
    // the rest of the request appears under the picker: bring it into view
    requestAnimationFrame(() => detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };

  const submit = () => {
    if (!service || !startsAt) return;
    setError(null);
    if (!signedIn) {
      const draft: Draft = { serviceId: service.id, startsAt, location, message };
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(draft));
      } catch {
        // private browsing: the visitor will simply choose again
      }
      router.push(`/connexion?next=${encodeURIComponent(`/coach/${coach.slug}?reserver=1`)}`);
      return;
    }
    startSubmit(async () => {
      const result = await requestBookingAction({ serviceId: service.id, startsAt, locationKind: location, message });
      if (!result.ok) {
        setError(t.common.errors[result.error]);
        if (result.error === "slot_unavailable") {
          // somebody was faster: show what is really left
          setStartsAt(null);
          await load(duration);
        }
        return;
      }
      setSent({ id: result.data.id, service, startsAt, location });
      router.refresh();
    });
  };

  return (
    // On desktop the panel lives in a sticky column: it scrolls on its own so that nothing,
    // and above all the request button, ends up below the fold.
    <div key="form" className="space-y-6 lg:-mx-2 lg:max-h-[calc(100dvh-212px)] lg:overflow-y-auto lg:px-2" data-testid="booking-panel">
      {/* 1 — service */}
      <fieldset>
        <legend className="mb-3 flex items-center gap-2.5 text-[13px] font-semibold text-ink">
          <Step index={1} done={Boolean(service)} />
          {b.chooseService}
        </legend>
        <div className="space-y-1.5">
          {services.map((item) => {
            const active = item.id === service?.id;
            return (
              <label
                key={item.id}
                className={clsx(
                  "flex cursor-pointer items-center gap-3 rounded-[18px] border px-4 py-2.5 transition-[background-color,border-color,transform] duration-150 ease-out-soft active:scale-[0.985]",
                  active ? "border-volt bg-volt-soft" : "border-transparent bg-sand hover:bg-sand2",
                )}
              >
                <input type="radio" name="service" value={item.id} checked={active} onChange={() => chooseService(item.id)} className="sr-only" data-testid="service-option" />
                <span aria-hidden className={clsx("flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150", active ? "border-volt" : "border-line2")}>
                  <span className={clsx("h-2.5 w-2.5 rounded-full bg-volt transition-transform duration-200 ease-spring", active ? "scale-100" : "scale-0")} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-semibold text-ink">{item.name}</span>
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[12.5px] text-muted">
                    <Clock size={12} aria-hidden />
                    {formatDuration(item.duration_min)}
                  </span>
                </span>
                <span className={clsx("shrink-0 text-ink", item.price_cents == null ? "text-[12.5px] font-semibold text-ink2" : "stat text-[19px]")}>{priceOf(item)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* 2 — day and time: by day, by week (shown first) or by month */}
      <div>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <p className="flex items-center gap-2.5 text-[13px] font-semibold text-ink">
            <Step index={2} done={Boolean(startsAt)} />
            {b.stepSlot}
          </p>
          <p className="shrink-0 text-[11.5px] text-faint">{b.timezone}</p>
        </div>
        {slots === null ? (
          <div aria-busy="true">
            <p className="sr-only" role="status">
              {b.loadingSlots}
            </p>
            <div className="skeleton h-11 !rounded-full" aria-hidden />
            <div className="mt-4 space-y-1.5" aria-hidden>
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="flex gap-3 p-1.5">
                  <div className="skeleton h-[52px] w-[50px] shrink-0 !rounded-[16px]" />
                  <div className="grid flex-1 grid-cols-4 gap-1.5">
                    {[0, 1, 2, 3].map((cell) => (
                      <div key={cell} className="skeleton h-11 !rounded-[14px]" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : slots.length === 0 ? (
          <p className="rounded-[20px] bg-sand px-4 py-4 text-[14px] text-muted">{loaded?.failed ? t.common.errors.generic : b.noSlots}</p>
        ) : (
          <SlotPicker slots={slots} today={today} day={day} startsAt={startsAt} onDay={setDay} onSlot={chooseSlot} />
        )}
      </div>

      {/* 3 — place and message, then what is about to be sent */}
      {startsAt ? (
        <div ref={detailsRef} className="animate-fade-up space-y-5">
          <fieldset>
            <legend className="mb-3 flex items-center gap-2.5 text-[13px] font-semibold text-ink">
              <Step index={3} done />
              {b.where}
            </legend>
            <div className="flex flex-wrap gap-2">
              {locations.map((kind) => (
                <label key={kind} className="press cursor-pointer">
                  <input type="radio" name="location" value={kind} checked={location === kind} onChange={() => setLocation(kind)} className="peer sr-only" />
                  <span className="inline-flex h-10 items-center rounded-full bg-sand px-4 text-[13.5px] font-medium text-ink2 transition-colors duration-150 peer-checked:bg-ink peer-checked:text-black peer-focus-visible:ring-2 peer-focus-visible:ring-volt">
                    {t.common.locations[kind]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="mb-1.5 flex items-baseline justify-between">
              <span className="text-[13px] font-semibold text-ink">{b.messageLabel}</span>
              <span className="text-[12px] text-faint">{t.common.optional}</span>
            </span>
            <Textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={600} rows={3} placeholder={b.messagePlaceholder} name="message" />
          </label>

          <div className="rounded-[20px] bg-sand px-4 py-4" data-testid="booking-summary">
            <p className="eyebrow text-volt">{t.calendar.slots.chosen}</p>
            <p className="mt-1.5 text-[15px] font-semibold text-ink">
              {service?.name} · {formatDuration(duration)}
            </p>
            <p className="mt-0.5 text-[14px] capitalize-first text-ink2">
              {formatDayLong(startsAt, locale)} {t.common.at} {formatTime(startsAt, locale)}
            </p>
            <p className="mt-3 border-t border-line pt-3 text-[12.5px] leading-snug text-muted">{service?.price_cents == null ? b.priceOnRequestNote : b.priceNote}</p>
            {/* the coach's rule on cancelling, before anything is sent */}
            <p className="mt-2 flex items-start gap-2 text-[12.5px] leading-snug text-muted" data-testid="booking-policy">
              <ShieldCheck size={14} aria-hidden className="mt-0.5 shrink-0 text-volt" />
              <span>
                <span className="font-semibold text-ink2">{t.site.coach.cancellation} · </span>
                {policyText}
              </span>
            </p>
          </div>
        </div>
      ) : null}

      {/* always reachable: sticks to the bottom of the sheet (phones) or of the panel (desktop) */}
      <div className="sticky -bottom-5 z-10 -mx-1 space-y-3 bg-paper px-1 pb-2 pt-3 lg:bottom-0 lg:pb-1">
        {error ? (
          <p role="alert" className="animate-fade-up rounded-[18px] bg-danger-soft px-4 py-3 text-[13.5px] text-danger">
            {error}
          </p>
        ) : null}
        <Button size="lg" variant="accent" block onClick={submit} disabled={!startsAt} loading={submitting} data-testid="booking-submit">
          {b.submit}
          {service && service.price_cents != null ? <span className="font-normal opacity-80">· {formatPrice(service.price_cents, locale)}</span> : null}
        </Button>
        {!signedIn ? (
          <p className="text-center text-[12.5px] text-muted">
            {b.loginToBook} ·{" "}
            <Link href={`/connexion?next=${encodeURIComponent(`/coach/${coach.slug}`)}`} className="font-semibold text-ink underline underline-offset-2">
              {t.common.nav.login}
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
