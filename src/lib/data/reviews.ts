import "server-only";
import { createClient } from "@/lib/supabase/server";
import { toRating, type MyReview, type SpotRating, type SpotReview } from "@/components/reviews/model";

/** How many reviews a spot page loads: the latest ones. The average counts every review. */
const PAGE_LIMIT = 200;

/** Published reviews of a spot, latest first, with the average of all of them. Never throws: a spot page works without reviews. */
export async function getSpotReviews(venueId: string): Promise<{ rating: SpotRating | null; reviews: SpotReview[] }> {
  const supabase = await createClient();
  const [rating, reviews] = await Promise.all([
    supabase.from("spot_ratings").select("average, total").eq("venue_id", venueId).maybeSingle(),
    supabase.from("spot_reviews_public").select("id, rating, body, photos, created_at, updated_at, edited, author_name, is_mine").eq("venue_id", venueId).order("created_at", { ascending: false }).limit(PAGE_LIMIT),
  ]);
  return {
    rating: toRating(rating.data),
    reviews: (reviews.data ?? []).map((row) => ({
      id: row.id,
      rating: row.rating,
      body: row.body,
      photos: row.photos,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      edited: Boolean(row.edited),
      authorName: row.author_name ?? "—",
      isMine: Boolean(row.is_mine),
    })),
  };
}

/** The signed-in person's own review of a spot, hidden or not. */
export async function getMySpotReview(venueId: string, userId: string): Promise<MyReview | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("spot_reviews").select("id, rating, body, photos, status").eq("venue_id", venueId).eq("author_id", userId).maybeSingle();
  return data ? { ...data, status: data.status === "hidden" ? "hidden" : "published" } : null;
}
