import type { Metadata } from "next";
import { ClipboardList, HeartPulse, Lock, MessageCircle, NotebookPen, Ruler, Target, TrendingUp, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { clientSummaries, type StatSession } from "@/components/pro/stats";
import { ButtonLink } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { requireCoach } from "@/lib/auth/session";
import { listBookings } from "@/lib/data/bookings";
import { formatDateKey } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.tracking.title };
}

// The six previews are drawings, not data: grey shapes with no figure, no name and no
// unit, so that nothing on this screen can be read as a real measurement.
const bar = "rounded-full bg-line2";

function ProgrammeArt() {
  return (
    <div className="space-y-2.5">
      {[78, 62, 86, 54].map((width, index) => (
        <div key={index} className="flex items-center gap-2.5">
          <span className={index < 2 ? "h-4 w-4 shrink-0 rounded-full bg-ink3" : "h-4 w-4 shrink-0 rounded-full border border-line2"} />
          <span className={`${bar} h-2`} style={{ width: `${width}%` }} />
        </div>
      ))}
    </div>
  );
}
function NotesArt() {
  return (
    <div className="space-y-2">
      {[92, 100, 71, 84, 38].map((width, index) => (
        <span key={index} className={`${bar} block h-2`} style={{ width: `${width}%` }} />
      ))}
    </div>
  );
}
function AttendanceArt() {
  const filled = [1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1];
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {filled.map((on, index) => (
        <span key={index} className={on ? "aspect-square rounded-[5px] bg-ink3" : "aspect-square rounded-[5px] border border-line2"} />
      ))}
    </div>
  );
}
function PerformanceArt() {
  return (
    <svg viewBox="0 0 200 84" className="block w-full" aria-hidden>
      {[20, 42, 64].map((y) => (
        <line key={y} x1="0" x2="200" y1={y} y2={y} className="stroke-line" strokeWidth="1" />
      ))}
      <path d="M2 70 C 30 66, 44 52, 66 54 S 104 34, 126 36 S 168 14, 198 10" fill="none" className="stroke-ink3" strokeWidth="2.5" strokeLinecap="round" />
      {[
        [66, 54],
        [126, 36],
        [198, 10],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3.5" className="fill-black stroke-ink3" strokeWidth="2" />
      ))}
    </svg>
  );
}
function BodyArt() {
  return (
    <div className="flex h-[84px] items-end gap-2">
      {[58, 54, 60, 50, 46, 48, 42].map((height, index) => (
        <span key={index} className="flex-1 rounded-t-md bg-line2" style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}
function GoalsArt() {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg viewBox="0 0 200 84" className="block w-full" aria-hidden>
      <circle cx="42" cy="42" r={radius} fill="none" className="stroke-sand2" strokeWidth="9" />
      <circle cx="42" cy="42" r={radius} fill="none" className="stroke-ink3" strokeWidth="9" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * 0.36} transform="rotate(-90 42 42)" />
      <rect x="98" y="24" width="92" height="8" rx="4" className="fill-line2" />
      <rect x="98" y="42" width="64" height="8" rx="4" className="fill-line2" />
      <rect x="98" y="60" width="78" height="8" rx="4" className="fill-line2" />
    </svg>
  );
}

/** « Suivi »: the coach's real clients, and a preview of the tracking modules that are coming. Nothing works yet. */
export default async function ProTrackingPage() {
  const user = await requireCoach("/pro/suivi");
  const [{ t, locale }, bookings] = await Promise.all([getI18n(), listBookings("coach", user.id)]);
  const k = t.pro.tracking;
  const sessions: StatSession[] = bookings.map((booking) => ({
    id: booking.id,
    startsAt: booking.starts_at,
    endsAt: booking.ends_at,
    durationMin: booking.duration_min,
    priceCents: booking.price_cents,
    status: booking.status,
    customerId: booking.customer.id,
    customerName: booking.customer.name,
    service: booking.service_name,
  }));
  const clients = clientSummaries(sessions, new Date());
  const modules: { key: keyof typeof k.modules; icon: LucideIcon; art: ReactNode }[] = [
    { key: "programme", icon: ClipboardList, art: <ProgrammeArt /> },
    { key: "notes", icon: NotebookPen, art: <NotesArt /> },
    { key: "attendance", icon: HeartPulse, art: <AttendanceArt /> },
    { key: "performance", icon: TrendingUp, art: <PerformanceArt /> },
    { key: "body", icon: Ruler, art: <BodyArt /> },
    { key: "goals", icon: Target, art: <GoalsArt /> },
  ];
  const soon = (
    <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border border-line2 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink3">
      <Lock size={11} aria-hidden />
      {k.badge}
    </span>
  );

  return (
    <div data-testid="tracking">
      <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-volt px-3 text-[11.5px] font-bold uppercase tracking-[0.08em] text-black" data-testid="tracking-soon">
        <Lock size={12} strokeWidth={2.6} aria-hidden />
        {k.badge}
      </span>
      <h1 className="display mt-4 text-[36px] text-ink md:text-[54px]">{k.title}</h1>
      <p className="mt-3 max-w-2xl text-[15.5px] leading-relaxed text-muted">{k.text}</p>

      <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-14">
        {/* ------------------------------------------------ the coach's real clients */}
        <section className="min-w-0">
          <h2 className="display text-[24px] text-ink md:text-[28px]">{k.clientsTitle}</h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{k.clientsText}</p>
          {clients.length === 0 ? (
            <p className="mt-5 border-y border-line py-6 text-[14.5px] text-muted">{k.clientsEmpty}</p>
          ) : (
            <ul className="stagger mt-4 divide-y divide-line border-y border-line" data-testid="tracking-clients">
              {clients.map((client) => (
                <li key={client.id} className="flex items-center gap-3.5 py-4" data-testid="tracking-client">
                  <Avatar name={client.name} size={46} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15.5px] font-semibold text-ink">{client.name}</p>
                    <p className="truncate text-[13px] text-muted">
                      {k.sessions(client.sessions)}
                      {client.upcoming > 0 ? ` · ${k.upcoming(client.upcoming)}` : ""}
                    </p>
                    {client.lastKey ? <p className="truncate text-[12.5px] text-faint">{k.last(formatDateKey(client.lastKey, locale, "short"))}</p> : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1" aria-label={`${k.fileSoon} : ${k.locked}`}>
                    {soon}
                    <span className="text-[11.5px] text-faint">{k.fileSoon}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <ButtonLink href="/pro/messages" variant="secondary" icon={MessageCircle} className="mt-5">
            {k.messages}
          </ButtonLink>
        </section>

        {/* ------------------------------------------------ what is coming: locked previews */}
        <section className="min-w-0">
          <h2 className="display text-[24px] text-ink md:text-[28px]">{k.modulesTitle}</h2>
          <ul className="stagger mt-5 grid gap-3 sm:grid-cols-2" data-testid="tracking-modules">
            {modules.map((module) => (
              <li key={module.key} className="rounded-[24px] border border-line p-5" data-testid="tracking-module" data-locked="true">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sand2 text-ink2">
                    <module.icon size={18} aria-hidden />
                  </span>
                  {soon}
                </div>
                <h3 className="mt-4 text-[16px] font-semibold text-ink">{k.modules[module.key].title}</h3>
                <p className="mt-1 text-[13.5px] leading-snug text-muted">{k.modules[module.key].text}</p>
                <div className="mt-5 rounded-[16px] bg-paper p-4 opacity-70" role="img" aria-label={k.preview}>
                  {module.art}
                </div>
                <p className="mt-2 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">{k.preview}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="mt-10 flex max-w-2xl items-start gap-2.5 border-t border-line pt-6 text-[13px] leading-relaxed text-muted">
        <Lock size={15} className="mt-0.5 shrink-0" aria-hidden />
        {k.note}
      </p>
    </div>
  );
}
