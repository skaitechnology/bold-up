"use client";

import { clsx } from "clsx";
import { ArrowLeft, Ban, CalendarClock, Check, ChevronRight, CreditCard, MessageCircle, MessageSquareText, Send, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { SlotPicker } from "@/components/calendar/slot-picker";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Avatar } from "@/components/ui/misc";
import { SuccessMark } from "@/components/ui/motion";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { getOpenSlotsAction, messageClientAction, rescheduleBookingAction, respondBookingAction } from "@/lib/actions/bookings";
import { listRemindersAction, sendReminderAction, type ReminderRow } from "@/lib/actions/reminders";
import { firstName, formatDayLong, formatDayShort, formatDuration, formatPrice, formatTime, parisDateKey } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { REMINDER_MESSAGE_MAX, offsetLabel, reminderMessage, sessionClock, shownStatus } from "@/lib/reminders";

export type SheetSession = {
  id: string;
  startsAt: string;
  endsAt: string;
  durationMin: number;
  priceCents: number;
  status: "requested" | "accepted" | "completed";
  customerId: string;
  customerName: string;
  service: string;
  /** Where, already translated. */
  location: string;
  message: string | null;
};
export type SheetCoach = { id: string; name: string };

type View = "details" | "remind" | "move";

function Action({ icon: Icon, label, onClick, disabled, tag, type = "button", testId }: { icon: LucideIcon; label: string; onClick?: () => void; disabled?: boolean; tag?: string; type?: "button" | "submit"; testId: string }) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="press flex min-h-[56px] w-full items-center gap-3.5 text-left text-[15.5px] font-medium text-ink disabled:cursor-not-allowed disabled:text-faint"
      data-testid={testId}
    >
      <Icon size={19} strokeWidth={1.8} aria-hidden className={clsx("shrink-0", !disabled && "text-ink2")} />
      <span className="min-w-0 flex-1">{label}</span>
      {tag ? <span className="shrink-0 rounded-full border border-line2 px-2.5 py-1 text-[11px] font-semibold text-muted">{tag}</span> : disabled ? null : <ChevronRight size={17} aria-hidden className="shrink-0 text-faint" />}
    </button>
  );
}

/** What happened to each reminder, with its real status. */
function History({ rows }: { rows: ReminderRow[] | null }) {
  const { t, locale } = useI18n();
  const r = t.pro.reminders;
  const [now] = useState(() => new Date());
  return (
    <section className="mt-7" data-testid="reminder-history">
      <h3 className="eyebrow text-muted">{r.history}</h3>
      {rows === null ? (
        <div className="skeleton mt-3 h-5 w-2/3 rounded-full" aria-hidden />
      ) : rows.length === 0 ? (
        <p className="mt-2 text-[13.5px] text-muted">{r.historyNone}</p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {rows.map((row) => {
            const status = shownStatus(row, now);
            const at = row.sent_at ?? row.due_at;
            const channel = row.channel in r.channels ? r.channels[row.channel as keyof typeof r.channels] : row.channel;
            return (
              <li key={row.id} className="flex items-start gap-3 py-3 text-[13.5px]" data-testid="reminder-row" data-status={status} data-kind={row.kind}>
                <span className="min-w-0 flex-1">
                  <span className="block text-ink2">
                    {row.kind === "manual" ? r.kinds.manual : `${r.kinds.auto} · ${row.offset_min ? r.before(offsetLabel(row.offset_min, locale)) : ""}`}
                  </span>
                  <span className="block tabular text-muted">
                    {channel} · {formatDayShort(at, locale)} {formatTime(at, locale)}
                  </span>
                </span>
                <span className={clsx("shrink-0 font-semibold", status === "sent" ? "text-volt" : status === "failed" ? "text-danger" : status === "pending" ? "text-ink2" : "text-faint")}>{r.statuses[status]}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * One session, opened from « Aujourd'hui » or the agenda: who, when, where, and what the coach
 * can do (remind, move, write, cancel, close). Views slide inside the same sheet.
 */
export function SessionSheet({ session, coach, nowIso, open, onClose }: { session: SheetSession; coach: SheetCoach; nowIso: string; open: boolean; onClose: () => void }) {
  const { t, locale } = useI18n();
  const s = t.pro.session;
  const r = t.pro.reminders;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [view, setView] = useState<View>("details");
  const [history, setHistory] = useState<ReminderRow[] | null>(null);
  const [armed, setArmed] = useState(false);
  const [text, setText] = useState("");
  const [justSent, setJustSent] = useState(false);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);

  const first = firstName(session.customerName) || session.customerName;
  const now = new Date(nowIso);
  const upcoming = session.status === "accepted" && new Date(session.startsAt) > now;
  const ended = session.status === "accepted" && new Date(session.endsAt) <= now;

  const loadHistory = async () => {
    const result = await listRemindersAction(session.id);
    setHistory(result.ok ? result.data : []);
  };
  useEffect(() => {
    if (!open) return;
    let live = true;
    void listRemindersAction(session.id).then((result) => {
      if (live) setHistory(result.ok ? result.data : []);
    });
    return () => {
      live = false;
    };
  }, [open, session.id]);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  const close = () => {
    onClose();
    // back to the first view once the sheet has left
    setTimeout(() => {
      setView("details");
      setArmed(false);
      setJustSent(false);
      setSlot(null);
      setSlots(null);
    }, 280);
  };
  const openReminder = () => {
    setText(reminderMessage(r, { client: session.customerName, coach: coach.name, startsAt: session.startsAt }, new Date(), locale));
    setJustSent(false);
    setView("remind");
  };
  const openMove = () => {
    setView("move");
    setSlot(null);
    void getOpenSlotsAction(coach.id, session.durationMin).then((result) => {
      const list = result.ok ? result.data : [];
      setSlots(list);
      setDay(list[0] ? parisDateKey(list[0]) : null);
      if (!result.ok) toast.error(t.common.errors[result.error]);
    });
  };
  const sendReminder = () =>
    startTransition(async () => {
      const result = await sendReminderAction(session.id, text);
      if (!result.ok) {
        toast.error(result.error === "rate_limited" ? r.tooSoon : t.common.errors[result.error]);
        return;
      }
      setJustSent(true);
      await loadHistory();
    });
  const move = () => {
    if (!slot) return;
    startTransition(async () => {
      const result = await rescheduleBookingAction(session.id, slot);
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        // the slot was taken meanwhile: show what is left
        if (result.error === "slot_unavailable") openMove();
        return;
      }
      toast.success(s.moved);
      close();
      router.refresh();
    });
  };
  const respond = (action: "cancel" | "complete") =>
    startTransition(async () => {
      const result = await respondBookingAction(session.id, action);
      if (!result.ok) toast.error(t.common.errors[result.error]);
      else toast.success(action === "cancel" ? t.pro.requests.cancelled : t.pro.requests.completed);
      close();
      router.refresh();
    });

  const back = (
    <button type="button" onClick={() => setView("details")} className="press -ml-2 mb-3 inline-flex h-10 items-center gap-1.5 rounded-full px-2 text-[14px] font-semibold text-ink2 hover:text-ink" data-testid="session-back">
      <ArrowLeft size={16} aria-hidden />
      {s.back}
    </button>
  );

  let content: ReactNode;
  if (view === "remind") {
    content = justSent ? (
      <div className="animate-fade-up flex flex-col items-center pb-2 pt-6 text-center" data-testid="reminder-sent">
        <SuccessMark size={76} />
        <p className="mt-5 text-[18px] font-semibold text-ink">{r.sent}</p>
        <Button variant="secondary" className="mt-6" onClick={() => setView("details")}>
          {s.back}
        </Button>
      </div>
    ) : (
      <div className="animate-slide-in" data-testid="reminder-preview">
        {back}
        <label className="block">
          <span className="mb-1.5 block text-[14px] font-semibold text-ink">{r.preview}</span>
          <Textarea rows={5} maxLength={REMINDER_MESSAGE_MAX} value={text} onChange={(event) => setText(event.target.value)} data-testid="reminder-text" />
        </label>
        <p className="mt-1.5 flex justify-between gap-3 text-[12.5px] text-muted">
          <span>{r.sheetText(first)}</span>
          <span className="shrink-0 tabular">{r.count(text.length, REMINDER_MESSAGE_MAX)}</span>
        </p>
        <Button size="lg" block icon={Send} loading={pending} disabled={!text.trim()} onClick={sendReminder} className="mt-5" data-testid="reminder-send">
          {r.send}
        </Button>
      </div>
    );
  } else if (view === "move") {
    content = (
      <div className="animate-slide-in" data-testid="move-view">
        {back}
        <p className="mb-5 text-[14px] leading-relaxed text-muted">{s.moveText(first)}</p>
        {slots === null ? (
          <div aria-busy="true" aria-label={s.moveLoading} className="space-y-3">
            {[0, 1, 2].map((row) => (
              <div key={row} className="skeleton h-14 rounded-2xl" />
            ))}
          </div>
        ) : slots.length === 0 ? (
          <p className="py-6 text-[14.5px] text-ink2">{s.moveNone}</p>
        ) : (
          <SlotPicker
            slots={slots}
            today={parisDateKey(now)}
            day={day}
            startsAt={slot}
            onDay={setDay}
            onSlot={(value) => {
              setSlot(value);
              setDay(parisDateKey(value));
            }}
          />
        )}
      </div>
    );
  } else {
    content = (
      <div className="animate-fade" data-testid="session-details">
        <div className="flex items-center gap-4">
          <Avatar name={session.customerName} size={52} />
          <div className="min-w-0">
            <p className="truncate text-[18px] font-semibold text-ink">{session.customerName}</p>
            <p className="truncate text-[14px] text-muted">{session.service}</p>
          </div>
        </div>
        <p className="mt-5 text-[16px] font-medium capitalize-first text-ink" data-testid="session-when">
          {formatDayLong(session.startsAt, locale)} · {formatTime(session.startsAt, locale)} – {formatTime(session.endsAt, locale)}
        </p>
        <p className="mt-1 text-[14px] text-muted">
          {[formatDuration(session.durationMin), session.location, formatPrice(session.priceCents, locale)].join(" · ")}
        </p>
        {session.message ? <p className="mt-4 rounded-2xl bg-sand px-4 py-3 text-[14px] leading-relaxed text-ink2">{session.message}</p> : null}

        <div className="mt-5 divide-y divide-line border-y border-line">
          {upcoming ? (
            <>
              <Action icon={MessageSquareText} label={s.remind} onClick={openReminder} testId="send-reminder" />
              <Action icon={CreditCard} label={s.imprint} disabled tag={s.soon} testId="imprint-soon" />
              <Action icon={CalendarClock} label={s.move} onClick={openMove} testId="booking-move" />
            </>
          ) : null}
          <form action={messageClientAction}>
            <input type="hidden" name="customerId" value={session.customerId} />
            <Action icon={MessageCircle} label={s.write} type="submit" testId="session-message" />
          </form>
          {ended ? <Action icon={Check} label={s.complete} onClick={() => respond("complete")} disabled={pending} testId="session-complete" /> : null}
        </div>

        <History rows={history} />

        {upcoming ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => (armed ? respond("cancel") : setArmed(true))}
            className={clsx(
              "press mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border text-[14px] font-semibold disabled:opacity-50",
              armed ? "border-danger text-danger" : "border-transparent text-muted hover:text-danger",
            )}
            data-testid="session-cancel"
            data-armed={armed ? "true" : "false"}
          >
            <Ban size={16} aria-hidden />
            {armed ? s.cancelConfirm : s.cancel}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={close}
      title={view === "remind" ? r.sheetTitle : view === "move" ? s.moveTitle : s.title}
      closeLabel={t.common.actions.close}
      footer={
        view === "move" && slots?.length ? (
          <Button size="lg" block loading={pending} disabled={!slot} onClick={move} data-testid="move-confirm">
            {slot ? s.moveTo(formatDayShort(slot, locale), sessionClock(slot, locale)) : s.movePick}
          </Button>
        ) : undefined
      }
    >
      {content}
    </Sheet>
  );
}

/** A line of the day that opens the session's details. */
export function SessionRow({
  session,
  coach,
  nowIso,
  badge,
  highlight,
  dimmed,
  sub,
  testId,
  status,
}: {
  session: SheetSession;
  coach: SheetCoach;
  nowIso: string;
  badge?: string | null;
  /** The session under way or coming next: its hour is volt. */
  highlight?: boolean;
  dimmed?: boolean;
  sub?: string | null;
  testId: string;
  status: string;
}) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.pro.session.open(session.customerName, formatTime(session.startsAt, locale))}
        className={clsx("press group flex w-full items-center gap-4 py-5 text-left transition-opacity", dimmed && "opacity-60")}
        data-testid={testId}
        data-status={status}
      >
        <span className="w-[66px] shrink-0">
          <span className={clsx("stat block text-[24px]", highlight ? "text-volt" : "text-ink")}>{formatTime(session.startsAt, locale)}</span>
          <span className="mt-1 block text-[12px] tabular text-muted">{formatDuration(session.durationMin)}</span>
        </span>
        <Avatar name={session.customerName} size={46} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold text-ink">{session.customerName}</span>
          <span className="block truncate text-[13.5px] text-muted">{[session.service, session.location, sub].filter(Boolean).join(" · ")}</span>
          {badge ? <span className={clsx("mt-1.5 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold", highlight ? "bg-volt text-black" : "bg-sand2 text-muted")}>{badge}</span> : null}
        </span>
        <ChevronRight size={18} aria-hidden className="shrink-0 text-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink" />
      </button>
      <SessionSheet session={session} coach={coach} nowIso={nowIso} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
