// Keyword search, without I/O. Case, accents, punctuation and extra spaces never matter,
// and a part of a word is enough.

import type { CoachCard, EventCard, VenueCard } from "@/lib/search";

export function searchKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * How well a query matches: 0 for no match, higher is better. Every word of the query must be
 * found somewhere; "streetworkout" also finds "Street Workout". The title counts more.
 */
export function matchScore(query: string, title: string, extra: readonly (string | null | undefined)[] = []): number {
  const q = searchKey(query);
  if (!q) return 1;
  const name = searchKey(title);
  const rest = extra.map((value) => searchKey(value ?? "")).filter(Boolean).join(" ");
  const all = `${name} ${rest}`;
  const squashed = q.replace(/ /g, "");
  if (name === q) return 100;
  if (name.startsWith(q)) return 80;
  if (name.split(" ").some((word) => word.startsWith(q))) return 70;
  if (name.includes(q) || (squashed.length > 2 && name.replace(/ /g, "").includes(squashed))) return 60;
  const words = q.split(" ");
  if (words.every((word) => name.includes(word))) return 50;
  if (words.every((word) => all.includes(word))) return 30;
  if (squashed.length > 3 && [title, ...extra].some((value) => searchKey(value ?? "").replace(/ /g, "").includes(squashed))) return 20;
  return 0;
}

/** Keeps what matches, best first; equal scores keep the order they came in (distance, date…). */
export function rank<T>(items: readonly T[], score: (item: T) => number): T[] {
  return items
    .map((item, index) => ({ item, index, value: score(item) }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value || a.index - b.index)
    .map((entry) => entry.item);
}

export const coachScore = (coach: CoachCard, query: string) =>
  matchScore(query, coach.displayName, [coach.headline, coach.city, ...coach.sports.flatMap((s) => [s.name_fr, s.name_en]), ...coach.specialties]);

export const venueScore = (venue: VenueCard, query: string, words: readonly string[]) => matchScore(query, venue.name, [venue.city, ...venue.sports, ...words]);

export const eventScore = (event: EventCard, query: string, words: readonly string[]) =>
  matchScore(query, event.name, [event.city, event.placeName, event.sportSlug, ...event.formats, ...words]);
