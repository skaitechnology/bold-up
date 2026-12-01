import type { ReactNode } from "react";
import { PlaceIcon } from "@/components/brand/kind-icon";

/**
 * Header of a place listing: a label, one large headline whose last words are volt, a
 * sentence, and real counts as plain figures. The category icon is drawn very large and
 * very faint behind it, as the only decoration.
 */
export function ListingHero({
  category,
  eyebrow,
  headline,
  accent,
  text,
  stats,
  note,
}: {
  category: "club" | "street_workout" | "gym" | "shop";
  eyebrow: string;
  headline: string;
  accent: string;
  text: string;
  /** Real counts read from the database, never invented figures. */
  stats: string[];
  note?: ReactNode;
}) {
  return (
    <section className="bg-night relative isolate overflow-hidden border-b border-line">
      <span aria-hidden className="absolute -bottom-16 right-[-40px] -z-10 text-white/[0.05] md:right-[6%]">
        <PlaceIcon category={category} size={380} />
      </span>
      <div className="mx-auto max-w-[1320px] px-6 pb-10 pt-10 md:px-8 md:pb-16 md:pt-16">
        <p className="eyebrow animate-fade-up inline-flex items-center gap-2.5 text-volt">
          <PlaceIcon category={category} size={15} />
          {eyebrow}
        </p>
        <h1 className="display animate-fade-up mt-4 max-w-[16ch] text-[44px] text-ink sm:text-[56px] md:text-[80px]" style={{ animationDelay: "60ms" }}>
          {headline} <span className="text-volt">{accent}</span>
        </h1>
        <p className="animate-fade-up mt-5 max-w-xl text-[16px] leading-relaxed text-ink2 md:text-[17.5px]" style={{ animationDelay: "120ms" }}>
          {text}
        </p>
        {stats.length ? (
          <ul className="animate-fade-up mt-8 flex flex-wrap gap-x-8 gap-y-3 border-t border-line pt-5" style={{ animationDelay: "180ms" }}>
            {stats.map((stat) => {
              // "10 clubs" reads as a figure and its unit
              const [figure, ...unit] = stat.split(" ");
              const numeric = /^\d/.test(figure ?? "");
              return (
                <li key={stat} className="flex items-baseline gap-2">
                  {numeric ? (
                    <>
                      <span className="stat text-[30px] text-ink md:text-[36px]">{figure}</span>
                      <span className="text-[13.5px] font-medium text-muted">{unit.join(" ")}</span>
                    </>
                  ) : (
                    <span className="text-[14px] font-semibold text-ink2">{stat}</span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
        {note ? (
          <div className="animate-fade-up mt-5" style={{ animationDelay: "220ms" }}>
            {note}
          </div>
        ) : null}
      </div>
    </section>
  );
}
