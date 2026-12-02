import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarOff } from "lucide-react";
import { Agenda, type AgendaSession } from "@/components/pro/agenda";
import { AvailabilityEditor } from "@/components/pro/availability-editor";
import { DeleteButton } from "@/components/pro/delete-button";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Select, Switch } from "@/components/ui/field";
import { SegmentedControl } from "@/components/ui/segmented";
import { addDayOffAction, deleteDayOffAction, saveBookingSettingsAction } from "@/lib/actions/pro";
import { requireActiveCoach } from "@/lib/auth/session";
import { parseCalendarView, parseDateKey } from "@/lib/calendar";
import { listBookings } from "@/lib/data/bookings";
import { getOwnCoach, listBlocks, listDaysOff } from "@/lib/data/pro";
import { formatDateKey, formatDuration, parisDateKey } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.planning.title };
}

export default async function ProAgendaPage({ searchParams }: { searchParams: Promise<{ vue?: string; semaine?: string; cal?: string; date?: string }> }) {
  const user = await requireActiveCoach("/pro/agenda");
  const [params, { t, locale }, coach, bookings, daysOff, blocks] = await Promise.all([
    searchParams,
    getI18n(),
    getOwnCoach(user.id),
    listBookings("coach", user.id),
    listDaysOff(user.id),
    listBlocks(user.id),
  ]);
  if (!coach) return null;
  const a = t.pro.agenda;
  const p = t.pro.planning;
  const view = params.vue === "disponibilites" ? "availability" : "sessions";
  const now = new Date();
  const todayKey = parisDateKey(now);

  // Sessions that took or will take place, and the requests waiting for an answer.
  const sessions: AgendaSession[] = bookings
    .filter((booking) => booking.status === "requested" || booking.status === "accepted" || booking.status === "completed")
    .map((booking) => ({
      id: booking.id,
      startsAt: booking.starts_at,
      endsAt: booking.ends_at,
      durationMin: booking.duration_min,
      priceCents: booking.price_cents,
      status: booking.status as AgendaSession["status"],
      expired: booking.status === "requested" && new Date(booking.starts_at) <= now,
      customerId: booking.customer.id,
      customerName: booking.customer.name,
      service: booking.service_name,
      location: booking.location_kind === "to_agree" ? t.pro.session.toAgree : t.common.locations[booking.location_kind],
      message: booking.message,
    }));

  return (
    <div>
      <h1 className="display text-[36px] text-ink md:text-[54px]">{p.title}</h1>
      <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-muted">{p.text}</p>
      <SegmentedControl
        className="mt-6 w-full sm:w-[340px]"
        label={p.tabsLabel}
        value={view}
        options={[
          { value: "sessions", label: a.tabSessions, href: "/pro/agenda", testId: "tab-sessions" },
          { value: "availability", label: a.tabAvailability, href: "/pro/agenda?vue=disponibilites", testId: "tab-availability" },
        ]}
      />

      {view === "sessions" ? (
        <div className="mt-7">
          {/* `?semaine=` (links from before the calendar) still opens that week */}
          <Agenda
            today={todayKey}
            nowIso={now.toISOString()}
            sessions={sessions}
            blocks={blocks}
            daysOff={daysOff.map((item) => ({ from: item.starts_on, to: item.ends_on }))}
            rules={coach.availability_rules.map((rule) => ({ weekday: rule.weekday, start_time: rule.start_time, end_time: rule.end_time }))}
            coach={{ id: user.id, name: coach.display_name || user.fullName }}
            initialView={parseCalendarView(params.cal)}
            initialDate={parseDateKey(params.date) ?? parseDateKey(params.semaine)}
          />
        </div>
      ) : (
        <div className="mt-9 space-y-14">
          <section id="disponibilites" className="scroll-mt-28">
            <h2 className="display text-[24px] text-ink md:text-[28px]">{a.availabilityTitle}</h2>
            <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-muted">{a.availabilityText}</p>
            <div className="mt-3">
              <AvailabilityEditor initial={coach.availability_rules} />
            </div>
            <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] leading-relaxed text-muted">
              {p.hourBlocksHint}
              <Link href="/pro/agenda" className="inline-flex items-center gap-1 font-semibold text-ink underline-offset-4 hover:underline">
                {p.hourBlocksLink}
                <ArrowRight size={14} aria-hidden />
              </Link>
            </p>
          </section>

          <section className="border-t border-line pt-10">
            <h2 className="display text-[24px] text-ink md:text-[28px]">{a.settingsTitle}</h2>
            <ActionForm action={saveBookingSettingsAction} className="mt-5 max-w-xl space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={a.slotStep}>
                  <Select name="slot_step_min" defaultValue={coach.slot_step_min}>
                    {[15, 30, 60].map((minutes) => (
                      <option key={minutes} value={minutes}>
                        {formatDuration(minutes)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={a.minNotice}>
                  <Select name="min_notice_hours" defaultValue={coach.min_notice_hours}>
                    {[...new Set([0, 2, 6, 12, 24, 48, 72, coach.min_notice_hours])]
                      .sort((x, y) => x - y)
                      .map((hours) => (
                        <option key={hours} value={hours}>
                          {a.hours(hours)}
                        </option>
                      ))}
                  </Select>
                </Field>
              </div>
              <Switch name="accepting_bookings" defaultChecked={coach.accepting_bookings} label={a.accepting} description={a.acceptingText} />
              <SubmitButton variant="secondary">{t.common.actions.save}</SubmitButton>
            </ActionForm>
          </section>

          <section className="border-t border-line pt-10">
            <h2 className="display text-[24px] text-ink md:text-[28px]">{a.daysOffTitle}</h2>
            <p className="mt-2 max-w-2xl text-[14.5px] leading-relaxed text-muted">{a.daysOffText}</p>
            {daysOff.length === 0 ? (
              <p className="mt-5 text-[14.5px] text-muted">{a.dayOffEmpty}</p>
            ) : (
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {daysOff.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-3.5" data-testid="day-off">
                    <CalendarOff size={18} aria-hidden className="shrink-0 text-muted" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[14.5px] font-medium capitalize-first text-ink">
                        {formatDateKey(item.starts_on, locale)}
                        {item.ends_on !== item.starts_on ? ` → ${formatDateKey(item.ends_on, locale)}` : ""}
                      </p>
                      {item.reason ? <p className="text-[13px] text-muted">{item.reason}</p> : null}
                    </div>
                    {item.ends_on < todayKey ? <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">{t.account.bookings.past}</span> : null}
                    <DeleteButton action={deleteDayOffAction} id={item.id} label={t.common.actions.delete} success={a.dayOffDeleted} />
                  </li>
                ))}
              </ul>
            )}
            <ActionForm action={addDayOffAction} resetOnSuccess className="mt-6 grid gap-4 sm:grid-cols-2 md:grid-cols-[1fr_1fr_1.4fr_auto] md:items-end">
              <Field label={a.dayOffFrom}>
                <Input name="starts_on" type="date" required min={todayKey} />
              </Field>
              <Field label={a.dayOffTo}>
                <Input name="ends_on" type="date" min={todayKey} />
              </Field>
              <Field label={a.dayOffReason} optional={t.common.optional}>
                <Input name="reason" maxLength={120} />
              </Field>
              <SubmitButton variant="secondary" className="!h-12" data-testid="day-off-add">
                {a.dayOffAdd}
              </SubmitButton>
            </ActionForm>
          </section>
        </div>
      )}
    </div>
  );
}
