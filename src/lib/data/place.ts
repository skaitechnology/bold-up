import "server-only";
import { cache } from "react";
import { findCommune } from "@/lib/geo";
import { DEFAULT_SEARCH_PLACE, type SearchPlace } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/session";

/**
 * Where the signed-in person is, from the address of their own profile (readable by them
 * only). Null for a visitor, or when no address or known town was given.
 */
export const getOwnPlace = cache(async (): Promise<SearchPlace | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("city, lat, lng").eq("id", user.id).maybeSingle();
  if (data?.lat != null && data.lng != null) return { name: data.city || DEFAULT_SEARCH_PLACE.name, lat: data.lat, lng: data.lng };
  const town = findCommune(data?.city);
  return town ? { name: town.name, lat: town.lat, lng: town.lng } : null;
});
