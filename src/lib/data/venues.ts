import "server-only";
import { cache } from "react";
import { toRating } from "@/components/reviews/model";
import { createClient } from "@/lib/supabase/server";
import type { VenueCard } from "@/lib/search";

/** Every published place (gyms and studios, clubs, street workout spots), as cards for lists and the map. */
export const listPublicVenues = cache(async (): Promise<VenueCard[]> => {
  const supabase = await createClient();
  const [{ data, error }, ratings] = await Promise.all([
    supabase
      .from("venues")
      .select("id, slug, name, category, address, postal_code, city, lat, lng, partner_status, claim_status, is_demo, source, photo_path, sports, facilities, is_free, always_open, partner_offer, brand_initials, opening_hours, phone, website, description")
      .eq("is_published", true)
      .order("name"),
    supabase.from("spot_ratings").select("venue_id, average, total"),
  ]);
  if (error) throw new Error(`listPublicVenues: ${error.message}`);
  // the rating is a bonus: without it the list still works
  const ratingOf = new Map((ratings.data ?? []).map((row) => [row.venue_id, row]));
  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    address: row.address,
    postalCode: row.postal_code,
    city: row.city,
    lat: row.lat,
    lng: row.lng,
    partner: row.partner_status === "partner",
    claimed: row.claim_status === "claimed",
    isDemo: row.is_demo,
    source: row.source,
    photoPath: row.photo_path,
    sports: row.sports,
    facilities: row.facilities,
    isFree: row.is_free,
    alwaysOpen: row.always_open,
    partnerOffer: row.partner_offer,
    brandInitials: row.brand_initials,
    openingHours: row.opening_hours,
    phone: row.phone,
    website: row.website,
    description: row.description || null,
    rating: toRating(ratingOf.get(row.id)),
    distanceKm: null,
  }));
});

export const getVenueBySlug = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("venues").select("*").eq("slug", slug).maybeSingle();
  if (error) throw new Error(`getVenueBySlug: ${error.message}`);
  return data;
});
