"use client";

import { clsx } from "clsx";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { setPlanAction } from "@/lib/actions/pro";
import { COACH_PLANS, type CoachPlan } from "@/lib/domain";
import { formatPrice } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";

type FeatureKey = "directory" | "requests" | "agenda" | "stats" | "boost" | "advanced" | "priority" | "gold" | "tracking";
/** What each plan lists. `soon`: announced by the prototype, not in service yet (nothing is gated by plan today). */
const FEATURES: Record<CoachPlan, { key: FeatureKey; soon?: boolean }[]> = {
  starter: [{ key: "directory" }, { key: "requests" }, { key: "agenda" }, { key: "stats" }],
  pro: [{ key: "boost", soon: true }, { key: "advanced", soon: true }],
  premium: [{ key: "priority", soon: true }, { key: "gold", soon: true }, { key: "tracking", soon: true }],
};
const INCLUDES: Partial<Record<CoachPlan, CoachPlan>> = { pro: "starter", premium: "pro" };

/** The three BoldUP Pro plans. Choosing one asks for a confirmation, then saves it; nothing is charged. */
export function PlanPicker({ current }: { current: CoachPlan }) {
  const { t, locale } = useI18n();
  const p = t.pro.plans;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState<CoachPlan | null>(null);
  const chosen = COACH_PLANS.find((plan) => plan.key === choice) ?? null;
  const nameOf = (key: CoachPlan) => COACH_PLANS.find((plan) => plan.key === key)!.name;

  const confirm = () => {
    if (!chosen) return;
    startTransition(async () => {
      const result = await setPlanAction(chosen.key);
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        return;
      }
      toast.success(p.updated(chosen.name));
      setChoice(null);
      router.refresh();
    });
  };

  return (
    <>
      <ul className="stagger grid gap-4 lg:grid-cols-3" role="radiogroup" aria-label={p.title}>
        {COACH_PLANS.map((plan) => {
          const active = plan.key === current;
          const base = INCLUDES[plan.key];
          return (
            <li key={plan.key} className={clsx("flex flex-col rounded-[28px] border p-6", active ? "border-volt bg-night" : "border-line bg-paper")} data-testid={`plan-${plan.key}`} data-current={active ? "true" : "false"}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="display text-[26px] text-ink">{plan.name}</h2>
                {active ? (
                  <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-volt px-3 text-[11.5px] font-bold uppercase tracking-[0.06em] text-black">
                    <Check size={13} strokeWidth={3} aria-hidden />
                    {p.current}
                  </span>
                ) : null}
              </div>
              <p className="mt-5 flex items-baseline gap-1.5">
                <span className="stat text-[54px] text-ink">{formatPrice(plan.priceCents, locale)}</span>
                <span className="text-[14px] text-muted">{p.perMonth}</span>
              </p>
              <p className="mt-2 text-[14.5px] font-medium text-ink2">{plan.description[locale]}</p>
              <ul className="mt-5 flex-1 space-y-2.5 border-t border-line pt-5 text-[14px] text-ink2">
                {base ? (
                  <li className="flex items-start gap-2.5">
                    <Check size={16} strokeWidth={2.6} className="mt-0.5 shrink-0 text-volt" aria-hidden />
                    {p.everything(nameOf(base))}
                  </li>
                ) : null}
                {FEATURES[plan.key].map((feature) => (
                  <li key={feature.key} className="flex items-start gap-2.5">
                    <Check size={16} strokeWidth={2.6} className={clsx("mt-0.5 shrink-0", feature.soon ? "text-faint" : "text-volt")} aria-hidden />
                    <span className="min-w-0 flex-1">{p.features[feature.key]}</span>
                    {feature.soon ? <span className="mt-0.5 shrink-0 text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">{p.soon}</span> : null}
                  </li>
                ))}
              </ul>
              <Button variant={active ? "secondary" : "inverse"} block className="mt-6" disabled={active} onClick={() => setChoice(plan.key)} role="radio" aria-checked={active} data-testid={`plan-choose-${plan.key}`}>
                {active ? p.current : p.choose(plan.name)}
              </Button>
            </li>
          );
        })}
      </ul>

      <Sheet open={chosen !== null} onClose={() => setChoice(null)} title={chosen ? p.confirmTitle(chosen.name) : p.title} closeLabel={t.common.actions.close}>
        {chosen ? (
          <div className="pt-1" data-testid="plan-confirm-sheet">
            <p className="text-[15px] leading-relaxed text-ink2">{p.confirmText(chosen.name, formatPrice(chosen.priceCents, locale))}</p>
            <p className="mt-4 flex items-start gap-2.5 rounded-2xl bg-sand px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
              <DemoBadge label={t.common.demo} className="mt-0.5 shrink-0" />
              <span>{p.billingDemo}</span>
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <Button variant="secondary" size="lg" block onClick={() => setChoice(null)} disabled={pending}>
                {t.common.actions.cancel}
              </Button>
              <Button size="lg" block loading={pending} onClick={confirm} data-testid="plan-confirm">
                {p.confirm}
              </Button>
            </div>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}
