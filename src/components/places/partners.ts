import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** What a partner place shows on top of a plain listing. Every field can be missing. */
export type PartnerExtra = {
  /** One to three letters drawn as the partner's monogram (venues.brand_initials). */
  initials: string | null;
  /** Short offer written by the partner or the back office (venues.partner_offer). */
  offer: string | null;
  hours: string | null;
};

/**
 * Monogram, offer and opening hours of the published partner places, by venue id.
 * Lists only carry what a card needs; this adds what makes a partner card different.
 * A place that is not a partner is simply absent.
 */
export const listPartnerExtras = cache(async (): Promise<Record<string, PartnerExtra>> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("venues").select("id, brand_initials, partner_offer, opening_hours").eq("is_published", true).eq("partner_status", "partner");
  if (error) throw new Error(`listPartnerExtras: ${error.message}`);
  const extras: Record<string, PartnerExtra> = {};
  for (const row of data) extras[row.id] = { initials: row.brand_initials, offer: row.partner_offer, hours: row.opening_hours };
  return extras;
});
