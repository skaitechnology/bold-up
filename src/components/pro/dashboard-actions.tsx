"use client";

import { Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { submitProfileAction } from "@/lib/actions/pro";
import { useI18n } from "@/lib/i18n/client";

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
