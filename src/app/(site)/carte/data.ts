import "server-only";
import { cache } from "react";
import type { CoachExtras, MapCoach, MapPlace, PlaceExtras } from "@/components/map/markers";
import { getSessionUser } from "@/lib/auth/session";
import { getFavoriteCoachIds } from "@/lib/data/coaches";
import type { CoachCard, VenueCard } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";

/**
 * What the map shows beyond the shared cards: a partner's monogram, offer and opening
 * hours, a place's phone and description, and whether a coach accepts requests.
 * Read here with the visitor's own client (row level security applies), so the shared
 * listing queries stay as they are. A failure only costs the extras: the map still opens.
 * Coaches come from `coach_profiles_public`: the database has already blanked what a
 * coach hides (the table itself no longer gives `bio` or the price switches to a visitor).
 */
const loadExtras = cache(async () => {
  const supabase = await createClient();
  const [venues, coaches] = await Promise.all([
    supabase.from("venues").select("id, description, phone, website, opening_hours, partner_offer, brand_initials").eq("is_published", true),
    supabase.from("coach_profiles_public").select("id, bio, accepting_bookings, prices_hidden").eq("is_published", true).eq("verification_status", "approved"),
  ]);
  const places = new Map<string, PlaceExtras>();
  for (const row of venues.data ?? []) {
    places.set(row.id, {
      description: row.description || null,
      phone: row.phone,
      website: row.website,
      openingHours: row.opening_hours,
      partnerOffer: row.partner_offer,
      brandInitials: row.brand_initials,
    });
  }
  const people = new Map<string, CoachExtras>();
  for (const row of coaches.data ?? []) {
    people.set(row.id, {
      acceptingBookings: row.accepting_bookings,
      // a bio the coach hides from the public profile comes back empty from the view
      bio: row.bio || null,
      // anything but a clear "shown" counts as hidden
      pricesHidden: row.prices_hidden !== false,
    });
  }
  return { places, people };
});

/** Adds the map's own fields to the public cards. */
export async function withMapExtras(input: { coaches: CoachCard[]; venues: VenueCard[] }): Promise<{ coaches: MapCoach[]; venues: MapPlace[] }> {
  const { places, people } = await loadExtras();
  return {
    venues: input.venues.map((venue) => ({ ...venue, ...places.get(venue.id) })),
    coaches: input.coaches.map((coach) => {
      const extras = people.get(coach.id);
      if (!extras) return coach;
      // the card's photo and price are already those of the public view
      return { ...coach, ...extras, minPriceCents: extras.pricesHidden ? null : coach.minPriceCents };
    }),
  };
}

/** The signed-in visitor's favourite coaches (the heart on a coach's sheet), or null for a visitor. */
export async function getMapFavorites(): Promise<string[] | null> {
  const user = await getSessionUser();
  if (!user) return null;
  return getFavoriteCoachIds(user.id);
}
