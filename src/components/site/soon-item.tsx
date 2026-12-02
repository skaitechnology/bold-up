"use client";

import { clsx } from "clsx";
import { CircleHelp } from "lucide-react";
import { toast } from "@/components/ui/toast";
import { useI18n } from "@/lib/i18n/client";

/** « ? — Bientôt »: says that something is coming, and nothing about what. Opens nothing. */
export function SoonItem({ variant }: { variant: "header" | "tab" }) {
  const { t } = useI18n();
  const s = t.search.soon;
  return (
    <button
      type="button"
      onClick={() => toast.success(s.toast)}
      aria-label={s.short}
      data-testid="nav-soon"
      className={clsx(
        "press font-semibold",
        variant === "header"
          ? "hidden h-[72px] items-center whitespace-nowrap px-3.5 text-[14px] text-faint transition-colors hover:text-muted lg:inline-flex"
          : "flex h-[62px] w-full flex-col items-center justify-center gap-[5px] text-[10.5px] text-faint",
      )}
    >
      {variant === "tab" ? <CircleHelp size={22} strokeWidth={1.8} aria-hidden /> : null}
      {variant === "header" ? s.label : s.short}
    </button>
  );
}
