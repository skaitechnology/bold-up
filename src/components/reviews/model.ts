// What a review of a street workout spot is made of, shared by the server and the browser.
// The limits repeat those of the database (supabase/migrations/*_spot_reviews.sql).

export const REVIEW_PHOTOS_MAX = 4;
export const REVIEW_BODY_MAX = 1000;
export const REVIEW_NOTE_MAX = 300;
export const REVIEW_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const REVIEW_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const REPORT_REASONS = ["offensive", "spam", "wrong", "privacy", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REVIEW_TOPICS = ["equipment", "condition", "cleanliness", "access", "crowd"] as const;
export const STAR_VALUES = [1, 2, 3, 4, 5] as const;

export type SpotReview = {
  id: string;
  rating: number;
  body: string;
  photos: string[];
  createdAt: string;
  updatedAt: string;
  edited: boolean;
  authorName: string;
  isMine: boolean;
};

/** The signed-in person's own review, whatever its status. */
export type MyReview = { id: string; rating: number; body: string; photos: string[]; status: "published" | "hidden" };

/** A photo path this app can have written: `<user id>/<random name>.jpg`. */
export function isOwnPhotoPath(path: string, userId: string): boolean {
  return /^[0-9a-f-]{36}\/[0-9a-z-]{8,64}\.jpg$/.test(path) && path.startsWith(`${userId}/`);
}

/** Adds « Propreté : » on its own line at the end of the comment, once. */
export function addTopic(body: string, topic: string): string {
  const prompt = `${topic} : `;
  if (body.includes(prompt.trimEnd())) return body;
  const start = body.trimEnd();
  const next = start ? `${start}\n${prompt}` : prompt;
  return next.length > REVIEW_BODY_MAX ? body : next;
}

/** A comment without the prompts that were added and left empty. */
export function cleanBody(body: string, topics: readonly string[]): string {
  return body
    .split("\n")
    .filter((line) => !topics.some((topic) => line.trim() === `${topic} :`))
    .join("\n")
    .trim();
}

/** How many reviews gave each number of stars, from 5 down to 1. */
export function starCounts(reviews: readonly { rating: number }[]): { stars: number; total: number }[] {
  return [5, 4, 3, 2, 1].map((stars) => ({ stars, total: reviews.filter((review) => review.rating === stars).length }));
}

/** Share of a star that is filled for a rating, 0 to 1 (star 1 to 5). */
export function starFill(rating: number, star: number): number {
  return Math.max(0, Math.min(1, rating - (star - 1)));
}

export type SpotRating = { average: number; total: number };

/** A row of `spot_ratings` as the app uses it; null when nobody has written a review. */
export function toRating(row: { average: number | null; total: number | null } | null | undefined): SpotRating | null {
  return row?.total && row.average != null ? { average: row.average, total: row.total } : null;
}
