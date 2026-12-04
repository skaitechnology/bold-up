"use client";

import { clsx } from "clsx";
import { SportIcon } from "@/components/brand/sport-icon";
import { Chip } from "@/components/ui/chip";
import { familyName, familyOfSport, groupSports } from "@/lib/disciplines";
import { localizedName } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/client";
import type { SportRef } from "@/lib/search";

export type CategorySport = SportRef & { group_key: string | null };

/**
 * Every discipline at once, grouped by category. On wide screens the categories sit on two
 * columns (Forme & Force | Mouvement, Sports de contact | Sports de balle), the last one alone
 * on its row; on phones they follow each other. Tapping a discipline filters, tapping it again clears.
 * `columns={false}` keeps one column (the filters sheet is narrow).
 */
export function Categories({ sports, sport, family, onChange, columns = true }: { sports: CategorySport[]; sport: string | null; family: string | null; onChange: (next: { sport: string | null; family: string | null }) => void; columns?: boolean }) {
  const { locale } = useI18n();
  const groups = groupSports(sports).filter((group) => group.family);
  const chosen = sport ? (familyOfSport(sports, sport)?.key ?? null) : family;
  const last = groups.length - 1;
  return (
    <ul className={clsx("grid gap-3", columns && "md:grid-cols-2")}>
      {groups.map(({ family: item, sports: list }, index) => {
        if (!item) return null;
        const lit = chosen === item.key;
        const name = familyName(item, locale);
        // an odd last category takes the whole row
        const alone = columns && index === last && groups.length % 2 === 1;
        return (
          <li key={item.key} className={clsx("rounded-[22px] border border-line p-4", alone && "md:col-span-2")} data-testid={`category-${item.key}`}>
            <h3 className="flex items-center gap-3">
              <span className={clsx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors", lit ? "bg-volt text-black" : "bg-sand2 text-ink")}>
                <SportIcon icon={item.icon} size={17} />
              </span>
              <span className="text-[15px] font-semibold tracking-tight text-ink">{name}</span>
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {list.map((entry) => (
                <Chip key={entry.id} size="sm" active={sport === entry.slug} onClick={() => onChange(sport === entry.slug ? { sport: null, family: null } : { sport: entry.slug, family: null })} data-testid={`sport-${entry.slug}`}>
                  {localizedName(entry, locale)}
                </Chip>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
