"use client";

import { clsx } from "clsx";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocaleAction } from "@/lib/i18n/actions";
import { useI18n } from "@/lib/i18n/client";
import { LOCALES } from "@/lib/i18n/config";

/** FR / EN toggle. The choice is remembered in a cookie (and on the profile when signed in). */
export function LanguageSwitch({ className }: { /** Kept for callers written before the dark theme: there is one look now. */ inverse?: boolean; className?: string }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div
      role="group"
      aria-label={t.common.switchLanguage}
      className={clsx("inline-flex h-9 shrink-0 items-center rounded-full border border-line2 p-0.5 text-[11.5px] font-bold transition-opacity", pending && "opacity-60", className)}
    >
      {LOCALES.map((code) => {
        const active = code === locale;
        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={active}
            disabled={pending}
            onClick={() => {
              if (active) return;
              startTransition(async () => {
                await setLocaleAction(code);
                router.refresh();
              });
            }}
            className={clsx(
              "press inline-flex h-7 min-w-9 items-center justify-center rounded-full px-2.5 uppercase tracking-[0.08em] focus-visible:!rounded-full",
              active ? "bg-white text-black" : "text-muted hover:text-ink",
            )}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
