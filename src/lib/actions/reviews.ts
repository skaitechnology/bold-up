"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isOwnPhotoPath, REPORT_REASONS, REVIEW_BODY_MAX, REVIEW_NOTE_MAX, REVIEW_PHOTOS_MAX, type MyReview, type SpotRating, type SpotReview } from "@/components/reviews/model";
import { getSessionUser } from "@/lib/auth/session";
import { getMySpotReview, getSpotReviews } from "@/lib/data/reviews";
import { fail, ok, toErrorCode, type ActionResult } from "@/lib/errors";
import { allow } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

// Every write goes through a SQL function with the person's own session: the database checks
// who they are, what they own and what the limits are. Photos are uploaded by the browser to
// the person's own folder of `review-media`; those a review no longer uses are removed here.

function refreshSpots() {
  revalidatePath("/street-workout");
  revalidatePath("/street-workout/[slug]", "page");
  revalidatePath("/carte");
  revalidatePath("/admin/avis");
}

/** What the sheet of a spot shows in Explorer: the average, the two latest reviews, and the visitor's own. Reads only. */
export async function spotReviewsPreviewAction(venueId: string): Promise<{ signedIn: boolean; rating: SpotRating | null; latest: SpotReview[]; mine: MyReview | null; userId: string | null } | null> {
  if (!z.uuid().safeParse(venueId).success) return null;
  const user = await getSessionUser();
  const [{ rating, reviews }, mine] = await Promise.all([getSpotReviews(venueId), user ? getMySpotReview(venueId, user.id) : null]);
  return { signedIn: Boolean(user), userId: user?.id ?? null, rating, latest: reviews.slice(0, 2), mine };
}

const saveSchema = z.object({
  venueId: z.uuid(),
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().max(REVIEW_BODY_MAX),
  photos: z.array(z.string().max(120)).max(REVIEW_PHOTOS_MAX),
});

/** Publishes the signed-in person's review of a spot, or replaces the one they wrote. */
export async function saveReviewAction(input: z.input<typeof saveSchema>): Promise<ActionResult> {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const user = await getSessionUser();
  if (!user) return fail("not_authenticated");
  const { venueId, rating, body } = parsed.data;
  const photos = [...new Set(parsed.data.photos)];
  if (photos.some((path) => !isOwnPhotoPath(path, user.id))) return fail("forbidden");
  if (!(await allow(`review:${user.id}`, 20, 3600))) return fail("rate_limited");

  const supabase = await createClient();
  const { data: before } = await supabase.from("spot_reviews").select("photos").eq("venue_id", venueId).eq("author_id", user.id).maybeSingle();
  const { error } = await supabase.rpc("save_spot_review", { p_venue_id: venueId, p_rating: rating, p_body: body, p_photos: photos });
  if (error) return fail(toErrorCode(error));
  const unused = (before?.photos ?? []).filter((path) => !photos.includes(path));
  if (unused.length) await supabase.storage.from("review-media").remove(unused);
  refreshSpots();
  return ok();
}

/** Deletes the person's own review and its photos. */
export async function deleteReviewAction(reviewId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(reviewId).success) return fail("invalid_input");
  const supabase = await createClient();
  const { data: photos, error } = await supabase.rpc("delete_spot_review", { p_review_id: reviewId });
  if (error) return fail(toErrorCode(error));
  if (photos?.length) await supabase.storage.from("review-media").remove(photos);
  refreshSpots();
  return ok();
}

const reportSchema = z.object({ reviewId: z.uuid(), reason: z.enum(REPORT_REASONS), note: z.string().trim().max(REVIEW_NOTE_MAX) });

/** Reports someone else's review to the administrators. */
export async function reportReviewAction(input: z.input<typeof reportSchema>): Promise<ActionResult> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const user = await getSessionUser();
  if (!user) return fail("not_authenticated");
  if (!(await allow(`review-report:${user.id}`, 10, 3600))) return fail("rate_limited");
  const supabase = await createClient();
  const { error } = await supabase.rpc("report_spot_review", { p_review_id: parsed.data.reviewId, p_reason: parsed.data.reason, p_note: parsed.data.note || undefined });
  if (error) return fail(toErrorCode(error));
  revalidatePath("/admin", "layout");
  return ok();
}
