import type { Metadata } from "next";
import { CalendarCheck, History, Inbox, Lock } from "lucide-react";
import { BookingCard } from "@/components/booking/booking-card";
import { SegmentedControl } from "@/components/ui/segmented";
import { requireCoach } from "@/lib/auth/session";
import { listBookings } from "@/lib/data/bookings";
import { getOwnCoach } from "@/lib/data/pro";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.requests.title };
}

export default async function ProRequestsPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  const user = await requireCoach("/pro/demandes");
  const [params, { t }, coach, bookings] = await Promise.all([searchParams, getI18n(), getOwnCoach(user.id), listBookings("coach", user.id)]);
  const r = t.pro.requests;
  const now = new Date();
  const pending = bookings.filter((booking) => booking.status === "requested" && new Date(booking.starts_at) > now);
  const confirmed = bookings.filter((booking) => booking.status === "accepted" && new Date(booking.ends_at) > now);
  // "accepted" sessions whose end has passed stay actionable (mark as completed) at the top of the history.
  const history = bookings.filter((booking) => !pending.includes(booking) && !confirmed.includes(booking)).sort((a, b) => b.starts_at.localeCompare(a.starts_at));

  const view = params.vue === "confirmees" ? "confirmed" : params.vue === "historique" ? "history" : "pending";
  const list = view === "pending" ? pending : view === "confirmed" ? confirmed : history;
  const count = (value: number) => <span className="ml-1 tabular opacity-60">{value}</span>;
  const empty = {
    pending: { icon: Inbox, title: r.emptyPending, text: r.emptyPendingText },
    confirmed: { icon: CalendarCheck, title: r.emptyConfirmed, text: null },
    history: { icon: History, title: r.emptyHistory, text: null },
  }[view];

  return (
    <div>
      <h1 className="display text-[36px] text-ink md:text-[54px]">{r.title}</h1>
      <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-muted">
        {r.text} {t.pro.planning.requestsHint}
      </p>
      {coach && coach.verification_status !== "approved" ? (
        <p className="mt-5 flex items-center gap-2.5 rounded-[20px] bg-sand px-4 py-3.5 text-[14px] text-ink2">
          <Lock size={17} aria-hidden className="shrink-0 text-volt" />
          {t.pro.dashboard.bookingsLocked}
        </p>
      ) : null}
      <SegmentedControl
        className="mt-6 w-full sm:w-[460px]"
        label={t.pro.planning.requestsTabs}
        value={view}
        options={[
          { value: "pending", href: "/pro/demandes", testId: "tab-pending", label: <>{r.tabPending}{count(pending.length)}</> },
          { value: "confirmed", href: "/pro/demandes?vue=confirmees", testId: "tab-confirmed", label: <>{r.tabConfirmed}{count(confirmed.length)}</> },
          { value: "history", href: "/pro/demandes?vue=historique", testId: "tab-history", label: <>{r.tabHistory}{count(history.length)}</> },
        ]}
      />

      {list.length === 0 ? (
        <div className="mt-14 flex flex-col items-center text-center" data-testid="requests-empty">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sand2 text-ink2">
            <empty.icon size={24} aria-hidden />
          </span>
          <p className="mt-5 text-[18px] font-semibold text-ink">{empty.title}</p>
          {empty.text ? <p className="mt-1.5 max-w-sm text-[14px] leading-relaxed text-muted">{empty.text}</p> : null}
          {view === "pending" ? <p className="mt-1 text-[14px] text-ink2">{t.pro.home.upToDate}</p> : null}
        </div>
      ) : (
        <div className="stagger mt-7 space-y-3">
          {list.map((booking) => (
            <BookingCard key={booking.id} booking={booking} as="coach" />
          ))}
        </div>
      )}
    </div>
  );
}
