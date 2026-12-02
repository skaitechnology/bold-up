"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** A row one swipes; with a mouse, two arrows. The children are `<li>`s. */
export function Carousel({ children, previous, next }: { children: ReactNode; previous: string; next: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setEdge({ start: node.scrollLeft < 8, end: node.scrollLeft + node.clientWidth > node.scrollWidth - 8 });
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    node.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", measure);
    };
  }, []);
  const move = (direction: 1 | -1) => ref.current?.scrollBy({ left: direction * ref.current.clientWidth * 0.8, behavior: "smooth" });
  const button = "press absolute top-[38%] z-10 hidden h-12 w-12 items-center justify-center rounded-full border border-line2 bg-paper text-ink shadow-lift transition-opacity disabled:pointer-events-none disabled:opacity-0 md:flex focus-visible:!rounded-full";
  return (
    <div className="relative">
      <ul ref={ref} tabIndex={0} className="no-scrollbar -mx-6 flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-2 md:-mx-8 md:scroll-px-8 md:gap-5 md:px-8">
        {children}
      </ul>
      <button type="button" aria-label={previous} disabled={edge.start} onClick={() => move(-1)} className={`${button} -left-4`}>
        <ArrowLeft size={19} aria-hidden />
      </button>
      <button type="button" aria-label={next} disabled={edge.end} onClick={() => move(1)} className={`${button} -right-4`}>
        <ArrowRight size={19} aria-hidden />
      </button>
    </div>
  );
}
