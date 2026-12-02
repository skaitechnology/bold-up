"use client";

import { clsx } from "clsx";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { SportIcon } from "@/components/brand/sport-icon";
import { Chip } from "@/components/ui/chip";
import { familyName, familyOfSport, groupSports } from "@/lib/disciplines";
import { localizedName } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { SportRef } from "@/lib/search";

export type CategorySport = SportRef & { group_key: string | null };

/** The main categories only; tapping one unfolds its disciplines, smoothly, and folds the others. */
export function Categories({ sports, sport, family, onChange }: { sports: CategorySport[]; sport: string | null; family: string | null; onChange: (next: { sport: string | null; family: string | null }) => void }) {
  const { t, locale } = useI18n();
  const groups = groupSports(sports).filter((group) => group.family);
  const chosen = sport ? (familyOfSport(sports, sport)?.key ?? null) : family;
  const [open, setOpen] = useState<string | null>(chosen);
  return (
    <ul className="divide-y divide-line border-y border-line">
      {groups.map(({ family: item, sports: list }) => {
        if (!item) return null;
        const expanded = open === item.key;
        const lit = chosen === item.key;
        const name = familyName(item, locale);
        return (
          <li key={item.key}>
            <button type="button" aria-expanded={expanded} aria-controls={`category-${item.key}`} onClick={() => setOpen(expanded ? null : item.key)} className="press flex min-h-[60px] w-full items-center gap-4 text-left" data-testid={`category-${item.key}`}>
              <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors", lit ? "bg-volt text-black" : "bg-sand2 text-ink")}>
                <SportIcon icon={item.icon} size={19} />
              </span>
              <span className="flex-1 text-[15.5px] font-semibold tracking-tight text-ink">{name}</span>
              <ChevronDown size={18} aria-hidden className={clsx("shrink-0 text-muted transition-transform duration-300 ease-out-soft", expanded && "rotate-180")} />
            </button>
            <div id={`category-${item.key}`} className="fold" data-open={expanded}>
              <div>
                <div className="flex flex-wrap gap-2 pb-5 pt-1">
                  <Chip size="sm" active={lit && !sport} onClick={() => onChange(lit && !sport ? { sport: null, family: null } : { sport: null, family: item.key })} data-testid={`category-all-${item.key}`}>
                    {t.search.allOf(name)}
                  </Chip>
                  {list.map((entry) => (
                    <Chip key={entry.id} size="sm" active={sport === entry.slug} onClick={() => onChange(sport === entry.slug ? { sport: null, family: null } : { sport: entry.slug, family: null })} data-testid={`sport-${entry.slug}`}>
                      {localizedName(entry, locale)}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
