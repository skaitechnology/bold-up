"use client";

import { clsx } from "clsx";
import { Check, CreditCard } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { DemoBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { IMPRINT_STORAGE_KEY, applyImprintAction, readImprints, type ImprintAction, type ImprintMap, type ImprintState } from "@/lib/demo/pro";
import { firstName } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";

// The demonstration state lives in this browser (localStorage) and is shared by every
// button on the page: asking Camille for an imprint on one row updates her other rows.
const EMPTY: ImprintMap = {};
let cache: ImprintMap | null = null;
const listeners = new Set<() => void>();

function load(): ImprintMap {
  if (cache) return cache;
  try {
    cache = readImprints(window.localStorage.getItem(IMPRINT_STORAGE_KEY));
  } catch {
    cache = EMPTY;
  }
  return cache;
}
function store(next: ImprintMap) {
  cache = next;
  try {
    window.localStorage.setItem(IMPRINT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // private browsing: the demonstration simply lasts as long as the page
  }
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useImprint(clientId: string): [ImprintState, (action: ImprintAction) => void] {
  const map = useSyncExternalStore(subscribe, load, () => EMPTY);
  return [map[clientId] ?? "none", (action) => store(applyImprintAction(load(), clientId, action))];
}

export type ImprintPolicy = { freeHours: number; feePct: number };

/**
 * The card button next to a confirmed session: grey (not requested), ringed (sent), volt
 * (received). Opens the sheet where the coach sends, reminds or cancels. A demonstration.
 */
export function ImprintButton({ clientId, clientName, policy }: { clientId: string; clientName: string; policy: ImprintPolicy }) {
  const { t } = useI18n();
  const i = t.pro.imprint;
  const [state, act] = useImprint(clientId);
  const [open, setOpen] = useState(false);
  const first = firstName(clientName) || clientName;
  const stateLabel = state === "none" ? i.stateNone : state === "sent" ? i.stateSent : i.stateReceived;

  const run = (action: ImprintAction, message?: string, close = true) => {
    act(action);
    if (message) toast.success(message);
    if (close) setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={i.buttonLabel(clientName, stateLabel)}
        title={stateLabel}
        data-testid="imprint-button"
        data-state={state}
        className={clsx(
          "press relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border",
          state === "none" && "border-line2 text-faint hover:border-ink hover:text-ink",
          state === "sent" && "border-volt text-volt",
          state === "received" && "border-volt bg-volt text-black",
        )}
      >
        <CreditCard size={18} aria-hidden />
        {state === "sent" ? <span aria-hidden className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-volt ring-2 ring-black" /> : null}
        {state === "received" ? (
          <span aria-hidden className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-black ring-2 ring-black">
            <Check size={10} strokeWidth={4} />
          </span>
        ) : null}
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={state === "none" ? i.noneTitle(first) : state === "sent" ? i.sentTitle(first) : i.receivedTitle(first)}
        closeLabel={t.common.actions.close}
      >
        <div className="pt-1" data-testid="imprint-sheet" data-state={state}>
          <span className={clsx("flex h-14 w-14 items-center justify-center rounded-full", state === "received" ? "bg-volt text-black" : "bg-volt-soft text-volt")}>
            <CreditCard size={24} aria-hidden />
          </span>
          <p className="mt-4 text-[14.5px] leading-relaxed text-ink2">
            {state === "none" ? i.noneText(first, policy.freeHours, policy.feePct) : state === "sent" ? i.sentText(first) : i.receivedText(first, policy.freeHours, policy.feePct)}
          </p>
          <p className="mt-4 flex items-start gap-2.5 rounded-2xl bg-sand px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
            <DemoBadge label={t.common.demo} className="mt-0.5 shrink-0" />
            <span>{i.demo}</span>
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            {state === "none" ? (
              <>
                <Button variant="secondary" size="lg" block onClick={() => setOpen(false)}>
                  {i.dontAsk}
                </Button>
                <Button size="lg" block onClick={() => run("send", i.toastSent(first))} data-testid="imprint-send">
                  {i.send}
                </Button>
              </>
            ) : state === "sent" ? (
              <>
                <Button variant="secondary" size="lg" block onClick={() => run("cancel", i.toastCancelled(first))} data-testid="imprint-cancel">
                  {i.cancel}
                </Button>
                <Button size="lg" block onClick={() => run("remind", i.toastReminded(first))} data-testid="imprint-remind">
                  {i.remind}
                </Button>
              </>
            ) : (
              <Button size="lg" block onClick={() => setOpen(false)}>
                {t.common.actions.close}
              </Button>
            )}
          </div>
          {state === "sent" ? (
            <button
              type="button"
              onClick={() => run("receive", i.toastReceived(first), false)}
              className="press mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-dashed border-line2 text-[13.5px] font-semibold text-ink2 hover:border-ink"
              data-testid="imprint-simulate"
            >
              {i.simulate}
              <DemoBadge label={t.common.demo} />
            </button>
          ) : null}
          {state === "received" ? (
            <button type="button" onClick={() => run("reset", undefined, false)} className="press mt-3 inline-flex h-11 w-full items-center justify-center gap-2 text-[13.5px] font-semibold text-muted hover:text-ink" data-testid="imprint-reset">
              {i.forget}
              <DemoBadge label={t.common.demo} />
            </button>
          ) : null}
        </div>
      </Sheet>
    </>
  );
}

/** The line that explains the three states, with its « Démo » marker. */
export function ImprintLegend({ className }: { className?: string }) {
  const { t } = useI18n();
  const i = t.pro.imprint;
  return (
    <p className={clsx("flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[12.5px] text-muted", className)} data-testid="imprint-legend">
      <span className="inline-flex items-center gap-1.5 font-medium text-ink2">
        <CreditCard size={14} aria-hidden />
        {i.legend}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-2 w-2 rounded-full border border-faint" />
        {i.none}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-2 w-2 rounded-full border border-volt" />
        {i.sent}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-2 w-2 rounded-full bg-volt" />
        {i.received}
      </span>
      <DemoBadge label={t.common.demo} />
    </p>
  );
}
