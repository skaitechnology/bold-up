"use client";

import { Check } from "lucide-react";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const subscribe = () => () => {};
const getTarget = () => document.getElementById("auth-side");
const getServerTarget = () => null;

/**
 * Lets each auth screen write its own promise on the image panel of the shared layout:
 * a small label, the headline, a sentence, and up to three plain facts.
 */
export function AuthSide({ title, text, eyebrow, points }: { title: string; text: string; eyebrow?: string; points?: string[] }) {
  // The panel only exists in the browser: read it as an external, client-only value.
  const target = useSyncExternalStore(subscribe, getTarget, getServerTarget);
  if (!target) return null;
  return createPortal(
    <div key={title} className="animate-fade-up">
      {eyebrow ? <p className="eyebrow text-volt">{eyebrow}</p> : null}
      <p className="display mt-4 max-w-[13ch] text-[52px] text-white xl:text-[68px]">{title}</p>
      <p className="mt-6 max-w-md text-[16px] leading-relaxed text-ink2">{text}</p>
      {points?.length ? (
        <ul className="mt-8 max-w-md space-y-3 border-t border-white/15 pt-7">
          {points.map((point) => (
            <li key={point} className="flex items-start gap-3 text-[14.5px] leading-snug text-ink2">
              <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-volt text-black">
                <Check size={12} strokeWidth={3} aria-hidden />
              </span>
              {point}
            </li>
          ))}
        </ul>
      ) : null}
    </div>,
    target,
  );
}
