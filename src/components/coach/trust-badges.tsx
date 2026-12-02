"use client";

import { clsx } from "clsx";
import { HandHeart, ShieldCheck, ShieldQuestion } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { DemoNote, SapBadge, UnverifiedBadge, VerifiedBadge } from "@/components/ui/badge";
import { Sheet } from "@/components/ui/sheet";
import { useI18n } from "@/lib/i18n/client";

type Kind = "verified" | "sap" | "unverified";

/**
 * The badges of a coach, each one a button that says what it means: « Vérifié » (a person
 * approved the profile), then « SAP » (a person approved the SAP document). A profile that
 * is not approved says « Non vérifié » and never shows the others.
 *
 * On a card, place this next to the stretched link, never inside it: a button inside a link
 * is invalid. `relative z-10` keeps it above the link, and a tap stops here.
 */
export function TrustBadges({ verified, sap, demo, variant = "pill", verifiedLabel, className }: { verified: boolean; sap: boolean; demo?: boolean; variant?: "pill" | "inline"; verifiedLabel?: string; className?: string }) {
  const { t } = useI18n();
  const b = t.reviews.badges;
  const [kind, setKind] = useState<Kind | null>(null);
  const [open, setOpen] = useState(false);
  const kinds: Kind[] = verified ? ["verified", ...(sap ? (["sap"] as const) : [])] : ["unverified"];
  const label: Record<Kind, string> = { verified: verifiedLabel ?? b.verified, sap: b.sap, unverified: b.unverified };
  const title: Record<Kind, string> = { verified: b.verifiedTitle, sap: b.sapTitle, unverified: b.unverifiedTitle };
  const text: Record<Kind, string> = { verified: b.verifiedText, sap: b.sapText, unverified: b.unverifiedText };
  const Icon = kind === "sap" ? HandHeart : kind === "unverified" ? ShieldQuestion : ShieldCheck;

  const show = (next: Kind) => (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setKind(next);
    setOpen(true);
  };

  return (
    <>
      {kinds.map((item) => (
        <button
          key={item}
          type="button"
          onClick={show(item)}
          aria-label={b.explain(label[item])}
          aria-haspopup="dialog"
          data-testid={`${item}-badge`}
          className={clsx(
            "press relative z-10 inline-flex shrink-0 cursor-pointer items-center rounded-full focus-visible:!rounded-full",
            // a small mark, a full-size touch target
            "before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-['']",
            // opaque under the pill: it can sit on a photograph
            variant === "pill" && "bg-paper",
            className,
          )}
        >
          {variant === "inline" ? (
            <span className={clsx("inline-flex items-center gap-1 text-[12px] font-semibold", item === "verified" ? "text-volt" : item === "sap" ? "text-ink" : "text-muted")}>
              {item === "verified" ? <ShieldCheck size={13} aria-hidden /> : item === "sap" ? <HandHeart size={13} aria-hidden /> : <ShieldQuestion size={13} aria-hidden />}
              {label[item]}
            </span>
          ) : item === "verified" ? (
            <VerifiedBadge label={label[item]} />
          ) : item === "sap" ? (
            <SapBadge label={label[item]} />
          ) : (
            <UnverifiedBadge label={label[item]} />
          )}
        </button>
      ))}
      {/* in the body: the card can be animated or sit on a dark block, the explanation must not */}
      {kind
        ? createPortal(
            <Sheet open={open} onClose={() => setOpen(false)} title={title[kind]} closeLabel={t.common.actions.close}>
              <div className="space-y-4 pt-1 text-[15px] leading-relaxed text-ink2" data-testid="badge-explanation" onClick={(event) => event.stopPropagation()}>
                <p className="flex items-start gap-3">
                  <Icon size={20} aria-hidden className={clsx("mt-0.5 shrink-0", kind === "verified" ? "text-volt" : "text-ink")} />
                  {text[kind]}
                </p>
                {kind === "sap" ? <p className="rounded-2xl bg-sand px-4 py-3.5 text-[14px]">{b.sapLimit}</p> : null}
                {demo ? <DemoNote label={t.common.demo}>{b.demoText}</DemoNote> : null}
              </div>
            </Sheet>,
            document.body,
          )
        : null}
    </>
  );
}
