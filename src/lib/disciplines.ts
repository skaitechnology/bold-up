// Discipline families and their sub-categories.
//
// A family is what the athlete sees first (a tile with an icon); its sub-categories are
// rows of the `sports` table whose `group_key` is the family key. A sport with no
// `group_key` is its own family. The list below gives the order, the label and the icon
// of each family; the sports themselves, and which coach teaches what, stay in the database
// (reference data: supabase/migrations/20261130100110_noir_volt_sports_data.sql).

export type DisciplineFamily = {
  key: string;
  fr: string;
  en: string;
  /** Icon key understood by SportIcon. */
  icon: string;
};

/** The five main categories (feedback of 2 December 2026): the only thing shown before one is opened. */
export const DISCIPLINE_FAMILIES: readonly DisciplineFamily[] = [
  { key: "force", fr: "Forme & Force", en: "Fitness & Strength", icon: "dumbbell" },
  { key: "mouvement", fr: "Mouvement", en: "Movement", icon: "flower" },
  { key: "combat", fr: "Sports de contact", en: "Combat sports", icon: "boxing" },
  { key: "balle", fr: "Sports de balle", en: "Ball sports", icon: "volleyball" },
  { key: "autres", fr: "Autres disciplines", en: "Other disciplines", icon: "shapes" },
];

/** Keys used before the five categories: links shared back then still open the right one. */
const OLD_KEYS: Record<string, string> = { musculation: "force", forme: "force", cross: "force", yoga: "mouvement", danse: "mouvement", eau: "autres", running: "autres" };

type SportLike = { slug: string; group_key?: string | null };

export function findFamily(key: string | null | undefined): DisciplineFamily | null {
  const wanted = key ? (OLD_KEYS[key] ?? key) : null;
  return DISCIPLINE_FAMILIES.find((family) => family.key === wanted) ?? null;
}

/** Label of a family in the reader's language. */
export function familyName(family: DisciplineFamily, locale: "fr" | "en"): string {
  return locale === "fr" ? family.fr : family.en;
}

/** Groups sports by family, keeping the family order above; ungrouped sports come last, each on its own. */
export function groupSports<T extends SportLike>(sports: T[]): { family: DisciplineFamily | null; sports: T[] }[] {
  const groups = DISCIPLINE_FAMILIES.map((family) => ({ family: family as DisciplineFamily | null, sports: sports.filter((sport) => sport.group_key === family.key) })).filter((group) => group.sports.length > 0);
  const known = new Set(DISCIPLINE_FAMILIES.map((family) => family.key));
  const loose = sports.filter((sport) => !sport.group_key || !known.has(sport.group_key)).map((sport) => ({ family: null, sports: [sport] }));
  return [...groups, ...loose];
}

/** Slugs of the sports of one family. An unknown key gives an empty list. */
export function familySports<T extends SportLike>(sports: readonly T[], familyKey: string | null | undefined): string[] {
  if (!familyKey) return [];
  return sports.filter((sport) => sport.group_key === familyKey).map((sport) => sport.slug);
}

/** The family a sport belongs to, when it has one. */
export function familyOfSport<T extends SportLike>(sports: readonly T[], slug: string | null | undefined): DisciplineFamily | null {
  if (!slug) return null;
  return findFamily(sports.find((sport) => sport.slug === slug)?.group_key);
}
