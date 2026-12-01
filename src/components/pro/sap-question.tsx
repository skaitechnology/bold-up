"use client";

import { clsx } from "clsx";
import { Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "@/components/ui/toast";
import { setSapDeclaredAction } from "@/lib/actions/pro";
import { useI18n } from "@/lib/i18n/client";

/**
 * The optional question of the onboarding: « Avez-vous votre agrément Services à la
 * Personne ? ». « Oui » asks for the document (`children`); « Pas encore » shows what
 * BoldUP plans to offer. The answer is a declaration: the badge needs an approved document.
 */
export function SapQuestion({ declared, children }: { declared: boolean; children: ReactNode }) {
  const { t } = useI18n();
  const d = t.pro.onboarding.documents;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [saidNo, setSaidNo] = useState(false);
  const answer = declared ? "yes" : saidNo ? "no" : null;

  const choose = (next: "yes" | "no") =>
    startTransition(async () => {
      const result = await setSapDeclaredAction(next === "yes");
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        return;
      }
      setSaidNo(next === "no");
      router.refresh();
    });

  const option = (value: "yes" | "no", label: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={answer === value}
      disabled={pending}
      onClick={() => choose(value)}
      className={clsx(
        "press h-12 flex-1 rounded-full border text-[14.5px] font-semibold disabled:opacity-60",
        answer === value ? "border-volt bg-volt text-black" : "border-line2 text-ink hover:border-ink",
      )}
      data-testid={`sap-${value}`}
    >
      {label}
    </button>
  );

  return (
    <section className="rounded-[24px] bg-sand p-5 md:p-6" data-testid="sap-question">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-[16px] font-semibold leading-snug text-ink">{d.sapQuestion}</h2>
        <span className="mt-0.5 inline-flex h-6 shrink-0 items-center rounded-full border border-line2 px-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink3">{d.sapOptional}</span>
      </div>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{d.sapText}</p>
      <div className="mt-4 flex gap-2" role="radiogroup" aria-label={d.sapQuestion}>
        {option("yes", d.sapYes)}
        {option("no", d.sapNo)}
      </div>
      {answer === "yes" ? (
        <div className="animate-fade-up mt-4">
          <p className="mb-3 text-[13.5px] leading-relaxed text-ink2">{d.sapDocument}</p>
          {children}
        </div>
      ) : null}
      {answer === "no" ? (
        <div className="animate-fade-up mt-4 flex gap-3 rounded-[18px] border border-line2 px-4 py-3.5" data-testid="sap-help">
          <Sparkles size={18} className="mt-0.5 shrink-0 text-volt" aria-hidden />
          <p className="text-[13.5px] leading-relaxed text-ink2">
            <span className="font-semibold text-ink">{d.sapHelpTitle}</span> {d.sapHelpText}{" "}
            <span className="ml-1 inline-flex h-5 items-center rounded-full bg-sand2 px-2 align-middle text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink3">{d.soon}</span>
          </p>
        </div>
      ) : null}
    </section>
  );
}
