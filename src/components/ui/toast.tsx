"use client";

import { clsx } from "clsx";
import { Check, CircleAlert, Info } from "lucide-react";
import { useEffect, useRef, useSyncExternalStore } from "react";

type Toast = { id: number; kind: "success" | "error" | "info"; message: string; description?: string; leaving?: boolean };

const EXIT_MS = 220;

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function dismiss(id: number) {
  if (!toasts.some((item) => item.id === id && !item.leaving)) return;
  // first let it fade, then take it out
  toasts = toasts.map((item) => (item.id === id ? { ...item, leaving: true } : item));
  emit();
  setTimeout(() => {
    toasts = toasts.filter((item) => item.id !== id);
    emit();
  }, EXIT_MS);
}

function push(kind: Toast["kind"], message: string, description?: string) {
  const id = nextId++;
  toasts = [...toasts.slice(-2), { id, kind, message, description }];
  emit();
  setTimeout(() => dismiss(id), kind === "error" ? 6000 : 3500);
}

/**
 * Small feedback messages after an action. Call from client code: toast.success("Séance réservée").
 * A second argument adds a quieter line under the message.
 */
export const toast = {
  success: (message: string, description?: string) => push("success", message, description),
  error: (message: string, description?: string) => push("error", message, description),
  info: (message: string, description?: string) => push("info", message, description),
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const emptyToasts: Toast[] = [];

export function Toaster() {
  const items = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => emptyToasts,
  );
  const ref = useRef<HTMLDivElement>(null);
  const latest = items[items.length - 1]?.id;

  // A sheet is a modal <dialog>: it lives in the browser's top layer, above every z-index, and
  // would hide a toast raised from inside it. While toasts are shown, their container joins the
  // top layer too (as a manual popover); it re-enters when a dialog is open so that it sits above it.
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof node.showPopover !== "function") return;
    try {
      if (latest === undefined) {
        if (node.matches(":popover-open")) node.hidePopover();
        node.removeAttribute("popover");
        return;
      }
      node.setAttribute("popover", "manual");
      const open = node.matches(":popover-open");
      if (open && !document.querySelector("dialog[open]")) return;
      if (open) node.hidePopover();
      node.showPopover();
    } catch {
      // no popover support: the container simply stays a fixed element of the page
      node.removeAttribute("popover");
    }
  }, [latest]);

  return (
    <div
      ref={ref}
      aria-live="polite"
      // the resets (m-0, border-0, bg-transparent…) undo the browser's default look of a popover
      className="pointer-events-none fixed inset-x-0 bottom-[calc(92px+env(safe-area-inset-bottom))] top-auto z-[100] m-0 flex h-auto w-auto max-w-none flex-col items-center gap-2 overflow-visible border-0 bg-transparent px-4 py-0 text-ink md:bottom-8"
    >
      {items.map((item) => (
        <div
          key={item.id}
          role={item.kind === "error" ? "alert" : "status"}
          onClick={() => dismiss(item.id)}
          className={clsx(
            // the entrance animation is dropped when leaving, so that the fade below can take over
            !item.leaving && "animate-pop",
            "pointer-events-auto flex w-fit max-w-[min(26rem,100%)] cursor-pointer items-center gap-3 rounded-[20px] border bg-sand2 py-2.5 pl-2.5 pr-5 shadow-pop",
            "transition-[opacity,translate] ease-out",
            item.kind === "error" ? "border-danger/45" : "border-line2",
            item.leaving && "translate-y-2 opacity-0",
          )}
          style={{ transitionDuration: `${EXIT_MS}ms` }}
        >
          <span
            className={clsx(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
              item.kind === "success" && "bg-volt text-black",
              item.kind === "error" && "bg-danger-soft text-danger",
              item.kind === "info" && "bg-sand text-ink",
            )}
          >
            {item.kind === "success" ? <Check size={17} strokeWidth={2.6} aria-hidden /> : item.kind === "error" ? <CircleAlert size={17} aria-hidden /> : <Info size={17} aria-hidden />}
          </span>
          <span className="min-w-0">
            <span className="block text-[14px] font-semibold leading-snug text-ink">{item.message}</span>
            {item.description ? <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{item.description}</span> : null}
          </span>
        </div>
      ))}
    </div>
  );
}
