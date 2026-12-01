import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/**
 * The organisers' websites of the published events, by event id. Event cards only carry
 * what a list needs; this adds the one field that turns a card into a way to register
 * (« S'informer et s'inscrire »). An event without a website is simply absent from the map.
 */
export const listEventWebsites = cache(async (): Promise<Record<string, string>> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("events").select("id, website").eq("is_published", true).not("website", "is", null);
  if (error) throw new Error(`listEventWebsites: ${error.message}`);
  const links: Record<string, string> = {};
  // only http(s) links leave the site
  for (const row of data) if (row.website && /^https?:\/\//i.test(row.website)) links[row.id] = row.website;
  return links;
});
