"use client";

import { clsx } from "clsx";
import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

/** How long the sheet takes to leave. The dialog itself closes when this has elapsed. */
const EXIT_MS = 260;
/** Dragged further than this, or flicked down, the sheet closes; otherwise it springs back. */
const CLOSE_DISTANCE = 120;
const FLICK_VELOCITY = 0.55; // px per ms

const ENTER = "translate 460ms cubic-bezier(0.3, 1.15, 0.4, 1), scale 320ms var(--ease-out-soft), opacity 220ms ease-out";
const EXIT = "translate 260ms cubic-bezier(0.4, 0, 1, 1), scale 200ms ease-in, opacity 200ms ease-in";

/**
 * Modal built on the native <dialog>: focus trap, Escape and inert background come for free.
 * Bottom sheet on phones (it rises with a soft spring, can be dragged down by its handle and
 * closes when let go low enough), centred dialog from tablet up. The backdrop fades in and out
 * with it, and the content stays mounted while the sheet leaves.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  closeLabel,
  size = "md",
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  closeLabel: string;
  size?: "md" | "lg";
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // `present`: the content is in the DOM (it stays there while the sheet leaves).
  // `shown`: the sheet has been told to come in, which is what the transitions listen to.
  const [present, setPresent] = useState(open);
  const [shown, setShown] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ startY: number; startTime: number; pointerId: number } | null>(null);
  if (open && !present) setPresent(true);
  const openRef = useRef(open);
  /** The dialog is being closed by this component (not by the person): its "close" event must not close the sheet. */
  const closingItself = useRef(false);
  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      // two frames: the first paints the sheet below the screen, the second lets it travel
      let inner = 0;
      const outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setShown(true));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    if (!dialog.open) return;
    // Leaving: the page behind must be usable at once, not after the exit animation.
    // A modal <dialog> keeps everything else inert for as long as it is open, so it is
    // closed now and shown again as a plain, inert layer that only plays its way out.
    dialog.close();
    dialog.setAttribute("inert", "");
    dialog.show();
    const timer = window.setTimeout(() => {
      if (dialog.open) dialog.close();
      dialog.removeAttribute("inert");
      setPresent(false);
      setShown(false);
      setDragY(0);
    }, EXIT_MS);
    return () => {
      window.clearTimeout(timer);
      // reopened before the exit finished: back to a clean, closed dialog for showModal(). The
      // "close" event of that layer arrives after the sheet is open again: it is ignored.
      if (dialog.open) {
        closingItself.current = true;
        dialog.close();
      }
      dialog.removeAttribute("inert");
    };
  }, [open]);

  const visible = open && shown;

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // phones only: from tablet up the sheet is a centred dialog
    if (window.matchMedia("(min-width: 768px)").matches) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button, a, input, textarea, select")) return;
    drag.current = { startY: event.clientY, startTime: performance.now(), pointerId: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    setDragY(Math.max(0, event.clientY - drag.current.startY));
  };
  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!start || start.pointerId !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
    const distance = Math.max(0, event.clientY - start.startY);
    const velocity = distance / Math.max(1, performance.now() - start.startTime);
    if (event.type !== "pointercancel" && (distance > CLOSE_DISTANCE || (distance > 24 && velocity > FLICK_VELOCITY))) onClose();
    else setDragY(0);
  };

  const panelStyle = {
    "--sheet-y": visible ? `${dragY}px` : "100%",
    "--sheet-s": visible ? 1 : 0.96,
    "--sheet-o": visible ? 1 : 0,
    transition: dragging ? "none" : visible ? ENTER : EXIT,
  } as CSSProperties;

  return (
    <dialog
      ref={ref}
      className="bu-dialog backdrop:!bg-transparent"
      aria-labelledby={titleId}
      onClose={() => {
        if (closingItself.current) {
          closingItself.current = false;
          return;
        }
        if (openRef.current) onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {present ? (
        <div className="relative flex h-full w-full items-end justify-center overflow-hidden md:items-center md:p-6">
          <div
            aria-hidden
            onClick={onClose}
            className="absolute inset-0 bg-scrim"
            style={{ opacity: visible ? 1 - Math.min(0.6, dragY / 420) : 0, transition: dragging ? "none" : `opacity ${visible ? 300 : EXIT_MS}ms ease-out` }}
          />
          <div
            data-state={visible ? "open" : "closed"}
            className={clsx(
              // The spring overshoots by a few pixels: the shadow continues the sheet downwards so that no gap
              // shows under it. A shadow, not an element: it must not make the dialog scrollable.
              "relative flex max-h-[92dvh] w-full flex-col rounded-t-[28px] border-t border-line2 bg-paper shadow-[0_96px_0_0_var(--color-paper)] md:rounded-[28px] md:border md:shadow-pop",
              "translate-y-[var(--sheet-y)] md:translate-y-0 md:scale-[var(--sheet-s)] md:opacity-[var(--sheet-o)]",
              size === "md" ? "md:max-w-lg" : "md:max-w-2xl",
            )}
            style={panelStyle}
          >
            <div className="shrink-0 touch-none md:touch-auto" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
              <div aria-hidden className="flex justify-center pb-1 pt-2.5 md:hidden">
                <span className={clsx("h-1 w-10 rounded-full transition-colors duration-200", dragging ? "bg-ink3" : "bg-line2")} />
              </div>
              <div className="flex items-start justify-between gap-4 px-5 pb-3 pt-2 md:px-7 md:pt-6">
                <div className="min-w-0">
                  <h2 id={titleId} className="display text-[24px] text-ink md:text-[26px]">
                    {title}
                  </h2>
                  {description ? <p className="mt-2 text-[14px] leading-snug text-muted">{description}</p> : null}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={closeLabel}
                  className="press -mr-1.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand text-ink2 hover:bg-sand2 hover:text-ink"
                >
                  <X size={19} aria-hidden />
                </button>
              </div>
            </div>
            <div className={clsx("min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 md:px-7 md:pb-7", footer ? "pb-5" : "pb-[max(1.25rem,env(safe-area-inset-bottom))]")}>{children}</div>
            {footer ? <div className="shrink-0 border-t border-line bg-paper px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 md:rounded-b-[28px] md:px-7">{footer}</div> : null}
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
