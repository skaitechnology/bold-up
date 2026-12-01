"use client";

import { clsx } from "clsx";
import { ArrowLeft, Check, CreditCard, Lock, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SuccessMark } from "@/components/ui/motion";
import { firstName } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";

type Props = {
  coachName: string;
  /** What is being guaranteed, already formatted: the service, when, and what is due to the coach. */
  session: { service: string; when: string; price: string };
  policy: { freeHours: number; feePct: number };
  onBack: () => void;
};

/**
 * « Garantir ma réservation »: the card-imprint step of the client's prototype, as a
 * DEMONSTRATION. No payment provider is connected, so this screen asks for nothing and
 * stores nothing: there is no card field at all. It shows the steps the athlete will go
 * through and says, at each of them, what the final version will do.
 */
export function GuaranteeDemo({ coachName, session, policy, onBack }: Props) {
  const { t } = useI18n();
  const g = t.site.booking.guarantee;
  const c = t.site.coach;
  const [accepted, setAccepted] = useState(false);
  const [done, setDone] = useState(false);
  const name = firstName(coachName);

  if (done) {
    return (
      <div className="flex flex-col items-center px-1 py-6 text-center" data-testid="guarantee-done">
        <SuccessMark size={68} />
        <DemoBadge label={t.common.demo} className="mt-6" />
        <h3 className="display mt-3 text-[24px] text-ink">{g.doneTitle}</h3>
        <p className="mt-2.5 max-w-xs text-[14.5px] leading-relaxed text-muted">{g.doneText}</p>
        <Button variant="secondary" className="mt-6" icon={ArrowLeft} onClick={onBack}>
          {g.back}
        </Button>
      </div>
    );
  }

  return (
    <div className="animate-fade-up space-y-5" data-testid="guarantee-demo">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="press -ml-2 inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-[13.5px] font-semibold text-ink2 hover:bg-sand hover:text-ink">
          <ArrowLeft size={16} aria-hidden />
          {g.back}
        </button>
        <DemoBadge label={t.common.demo} />
      </div>

      <div>
        <h3 className="display text-[24px] text-ink">{g.title}</h3>
        <p className="mt-2 text-[13px] leading-snug text-faint">{g.demoNote}</p>
      </div>

      {/* what is being guaranteed */}
      <div className="rounded-[20px] bg-sand px-4 py-3.5">
        <p className="text-[15px] font-semibold text-ink">{session.service}</p>
        <p className="mt-0.5 text-[13.5px] capitalize-first text-muted">{session.when}</p>
        <p className="mt-2 text-[13.5px] font-medium text-ink2">{session.price}</p>
      </div>

      <div className="flex gap-3">
        <ShieldCheck size={20} aria-hidden className="mt-0.5 shrink-0 text-volt" />
        <div>
          <p className="text-[14.5px] font-semibold text-ink">{g.noPaymentTitle}</p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{g.noPaymentText(name)}</p>
        </div>
      </div>

      <div className="rounded-[20px] bg-volt-soft px-4 py-3.5">
        <p className="eyebrow text-volt">{t.site.booking.policyTitle(name)}</p>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink2">{c.cancellationPolicy(policy.freeHours, policy.feePct)}</p>
      </div>

      {/* where the card would be entered: with the provider, never here */}
      <div>
        <p className="text-[13px] font-semibold text-ink">{g.cardTitle}</p>
        <div className="mt-2.5 flex items-center gap-3 rounded-[20px] border border-dashed border-line2 px-4 py-4" aria-hidden>
          <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded-[10px] bg-sand2 text-muted">
            <CreditCard size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13.5px] font-medium text-ink2">{g.cardPlaceholder}</span>
            <span className="mt-1.5 flex gap-1.5">
              {[0, 1, 2, 3].map((group) => (
                <span key={group} className="h-1.5 w-9 rounded-full bg-line2" />
              ))}
            </span>
          </span>
          <Lock size={16} className="shrink-0 text-faint" />
        </div>
        <p className="mt-2.5 text-[12.5px] leading-snug text-muted">{g.cardText}</p>
      </div>

      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} className="peer sr-only" data-testid="guarantee-consent" />
        <span
          aria-hidden
          className={clsx(
            "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-volt",
            accepted ? "border-volt bg-volt text-black" : "border-line2 text-transparent",
          )}
        >
          <Check size={15} strokeWidth={3} />
        </span>
        <span className="text-[13.5px] leading-snug text-ink2">{g.consent}</span>
      </label>

      <Button block size="lg" variant="primary" disabled={!accepted} onClick={() => setDone(true)} data-testid="guarantee-confirm">
        {accepted ? g.confirm : g.confirmDisabled}
      </Button>
    </div>
  );
}
