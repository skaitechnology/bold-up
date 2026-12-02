import type { Metadata } from "next";
import { ArrowLeft, BadgeEuro, CreditCard, FileText, CalendarClock } from "lucide-react";
import { PlanPicker } from "@/components/pro/plan-picker";
import { SettingLine } from "@/components/pro/settings-controls";
import { DemoBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { requireActiveCoach } from "@/lib/auth/session";
import { getOwnCoach } from "@/lib/data/pro";
import { DEMO_BILLING } from "@/lib/demo/pro";
import { coachPlan } from "@/lib/domain";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.pro.plans.title };
}

/** The coach's BoldUP Pro plan. The choice is real and saved; billing is not connected and says so. */
export default async function ProSubscriptionPage() {
  const user = await requireActiveCoach("/pro/abonnement");
  const [{ t }, coach] = await Promise.all([getI18n(), getOwnCoach(user.id)]);
  if (!coach) return null;
  const p = t.pro.plans;
  const plan = coachPlan(coach.plan);

  return (
    <div>
      <h1 className="display text-[36px] text-ink md:text-[54px]">{p.title}</h1>
      <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-muted">{p.text}</p>

      <div className="mt-7 flex items-center gap-4 border-y border-line py-5" data-testid="no-commission">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-volt text-black">
          <BadgeEuro size={22} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[16px] font-semibold text-ink">{p.noCommission}</p>
          <p className="mt-0.5 text-[13.5px] text-muted">{p.noCommissionText}</p>
        </div>
      </div>

      <div className="mt-8">
        <PlanPicker current={plan.key} />
      </div>
      <p className="mt-5 max-w-2xl text-[13px] leading-relaxed text-muted">{p.allOpen}</p>

      <section className="mt-14 border-t border-line pt-10" data-testid="billing-demo" data-active={DEMO_BILLING.active ? "true" : "false"}>
        <div className="flex items-center gap-3">
          <h2 className="display text-[24px] text-ink md:text-[28px]">{p.billing}</h2>
          <DemoBadge label={t.common.demo} />
        </div>
        <p className="mt-2.5 max-w-2xl text-[14.5px] leading-relaxed text-muted">{p.billingDemo}</p>
        <ul className="mt-5 max-w-xl divide-y divide-line border-y border-line">
          <li>
            <SettingLine label={p.method} value={p.methodValue} right={<CreditCard size={18} aria-hidden className="shrink-0 text-faint" />} />
          </li>
          <li>
            <SettingLine label={p.next} value={p.nextValue} right={<CalendarClock size={18} aria-hidden className="shrink-0 text-faint" />} />
          </li>
          <li>
            <SettingLine label={p.invoices} value={p.invoicesValue} right={<FileText size={18} aria-hidden className="shrink-0 text-faint" />} />
          </li>
        </ul>
      </section>

      <ButtonLink href="/pro/profil" variant="ghost" icon={ArrowLeft} className="mt-8">
        {p.back}
      </ButtonLink>
    </div>
  );
}
