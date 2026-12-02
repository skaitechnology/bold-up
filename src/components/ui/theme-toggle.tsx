"use client";

import { clsx } from "clsx";
import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useI18n } from "@/lib/i18n/client";
import { currentTheme, setTheme, THEME_EVENT, type Theme } from "@/lib/theme";

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange);
  return () => window.removeEventListener(THEME_EVENT, onChange);
}

/** The theme on screen, kept up to date. "dark" during server rendering. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme, () => "dark" as const);
}

/** Round sun / moon button: the icon is the theme one goes to. Both icons are drawn and CSS picks one, so nothing flickers. */
export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useI18n();
  const theme = useTheme();
  const label = theme === "dark" ? t.common.theme.toLight : t.common.theme.toDark;
  return (
    <button
      type="button"
      onClick={() => setTheme(currentTheme() === "dark" ? "light" : "dark")}
      aria-label={label}
      title={label}
      data-testid="theme-toggle"
      className={clsx("press relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink2 transition-colors hover:bg-sand hover:text-ink focus-visible:!rounded-full", className)}
    >
      <Sun size={19} aria-hidden className="transition-[rotate,scale,opacity] duration-500 ease-spring [[data-theme=light]_&]:rotate-90 [[data-theme=light]_&]:scale-0 [[data-theme=light]_&]:opacity-0" />
      <Moon size={19} aria-hidden className="absolute -rotate-90 scale-0 opacity-0 transition-[rotate,scale,opacity] duration-500 ease-spring [[data-theme=light]_&]:rotate-0 [[data-theme=light]_&]:scale-100 [[data-theme=light]_&]:opacity-100" />
    </button>
  );
}

/** The same choice as a two-way switch, for the settings screens. */
export function ThemeChoice() {
  const { t } = useI18n();
  const theme = useTheme();
  return (
    <div role="group" aria-label={t.common.theme.title} className="inline-flex rounded-full border border-line2 p-1" data-testid="theme-choice">
      {(["light", "dark"] as const).map((key) => {
        const Icon = key === "light" ? Sun : Moon;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={theme === key}
            onClick={() => setTheme(key)}
            className={clsx("press inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold focus-visible:!rounded-full", theme === key ? "bg-volt text-black" : "text-muted hover:text-ink")}
          >
            <Icon size={16} aria-hidden />
            {t.common.theme[key]}
          </button>
        );
      })}
    </div>
  );
}
