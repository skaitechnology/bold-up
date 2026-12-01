"use client";

import { Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { setAcceptingAction, submitProfileAction } from "@/lib/actions/pro";
import { useI18n } from "@/lib/i18n/client";
import { ProSwitch } from "./controls";

/** Sends the completed profile to the human review queue. */
export function SubmitProfileButton({
  label,
  disabled,
  variant = "primary",
  size = "lg",
}: {
  label: string;
  disabled?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant={variant}
      size={size}
      icon={Send}
      disabled={disabled}
      loading={pending}
      data-testid="submit-profile"
      onClick={() =>
        startTransition(async () => {
          const result = await submitProfileAction();
          if (!result.ok) toast.error(t.common.errors[result.error]);
          else toast.success(t.pro.dashboard.submitted);
          router.refresh();
        })
      }
    >
      {label}
    </Button>
  );
}

/**
 * « Disponible pour de nouvelles demandes »: the switch of the home screen. Off, the
 * coach's slots are no longer offered (`accepting_bookings`); nothing else changes.
 */
export function AvailabilitySwitch({ accepting }: { accepting: boolean }) {
  const { t } = useI18n();
  const h = t.pro.home;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // shown at once, corrected by the server's answer if the change is refused
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const on = optimistic ?? accepting;

  const change = (next: boolean) => {
    setOptimistic(next);
    startTransition(async () => {
      const result = await setAcceptingAction(next);
      if (!result.ok) toast.error(t.common.errors[result.error]);
      else toast.success(next ? h.availableOn : h.availableOff);
      router.refresh();
      setOptimistic(null);
    });
  };

  return (
    <div className="flex items-center gap-4" data-testid="availability" data-accepting={on ? "true" : "false"}>
      <span className="relative flex h-3 w-3 shrink-0">
        <span className={on ? "animate-pulse-volt h-3 w-3 rounded-full bg-volt" : "h-3 w-3 rounded-full bg-line2"} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15.5px] font-semibold leading-snug text-ink">{on ? h.available : h.unavailable}</p>
        <p className="mt-0.5 text-[13px] leading-snug text-muted">{on ? h.availableHint : h.unavailableHint}</p>
      </div>
      <ProSwitch checked={on} onChange={change} disabled={pending} label={h.availabilityLabel} testId="availability-switch" />
    </div>
  );
}
