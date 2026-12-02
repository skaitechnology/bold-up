"use client";

import { clsx } from "clsx";
import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Avatar } from "@/components/ui/misc";
import { SuccessMark } from "@/components/ui/motion";
import { toast } from "@/components/ui/toast";
import { respondBookingAction } from "@/lib/actions/bookings";
import { useI18n } from "@/lib/i18n/client";

export type RequestRowData = {
  id: string;
  customerName: string;
  /** « mar. 10 nov. · 10:00 · Musculation · En salle », built on the server. */
  line: string;
  price: string;
  message?: string | null;
};

/**
 * A pending request, compact: who, when, what, how much, and the two answers.
 * Declining takes two taps (the button arms itself), accepting takes one.
 */
export function RequestRow({ request, readOnly, className }: { request: RequestRowData; readOnly?: boolean; className?: string }) {
  const { t } = useI18n();
  const r = t.pro.requests;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  // the answer, shown for a moment before the list takes the row away
  const [answered, setAnswered] = useState<"accept" | "decline" | null>(null);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  const run = (action: "accept" | "decline") => {
    setBusy(action);
    startTransition(async () => {
      const result = await respondBookingAction(request.id, action);
      setArmed(false);
      setBusy(null);
      if (!result.ok) {
        toast.error(t.common.errors[result.error]);
        router.refresh();
        return;
      }
      setAnswered(action);
      toast.success(action === "accept" ? r.accepted : r.declined);
      setTimeout(() => router.refresh(), 700);
    });
  };

  return (
    <div className={clsx("py-4 transition-opacity duration-500", answered === "decline" && "opacity-40", className)} data-testid="request-row" data-answered={answered ?? undefined}>
      <div className="flex items-center gap-3.5">
        {answered === "accept" ? <SuccessMark size={46} /> : <Avatar name={request.customerName} size={46} />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15.5px] font-semibold text-ink">{request.customerName}</p>
          <p className="truncate text-[13px] capitalize-first text-muted">{request.line}</p>
        </div>
        <p className="stat shrink-0 text-[20px] text-ink">{request.price}</p>
      </div>
      {request.message ? <p className="mt-3 line-clamp-2 rounded-2xl bg-sand px-3.5 py-2.5 text-[13.5px] leading-relaxed text-ink2">{request.message}</p> : null}
      {readOnly || answered ? null : (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => (armed ? run("decline") : setArmed(true))}
            className={clsx(
              "press inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full border text-[14px] font-semibold disabled:opacity-50",
              armed ? "border-danger bg-danger text-paper" : "border-line2 text-ink2 hover:border-danger hover:text-danger",
            )}
            data-testid="booking-decline"
            data-armed={armed ? "true" : "false"}
          >
            <X size={16} aria-hidden />
            {armed ? `${t.common.actions.confirm} ?` : busy === "decline" ? t.common.actions.loading : r.decline}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run("accept")}
            className="press inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-volt text-[14px] font-semibold text-black hover:brightness-110 disabled:opacity-50"
            data-testid="booking-accept"
          >
            <Check size={16} strokeWidth={2.6} aria-hidden />
            {busy === "accept" ? t.common.actions.loading : r.accept}
          </button>
        </div>
      )}
    </div>
  );
}
