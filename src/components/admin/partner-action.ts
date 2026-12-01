"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/lib/actions/pro";
import { toErrorCode } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const nullable = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

const partnerSchema = z.object({
  id: z.uuid(),
  // one to three letters, drawn as the partner's monogram
  brand_initials: z
    .string()
    .trim()
    .max(3)
    .regex(/^[\p{L}\p{N}&]*$/u)
    .transform((value) => value.toUpperCase() || null),
  partner_offer: nullable(60),
  opening_hours: nullable(200),
});

/**
 * What a partner place shows on top of a plain listing: its monogram, its offer and its
 * opening hours (the three columns added by the Noir / Volt places migration).
 * Written with the signed-in person's own client: row level security lets only an
 * administrator update a venue, so anyone else changes nothing and gets "forbidden".
 */
export async function savePartnerDetailsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = partnerSchema.safeParse({
    id: formData.get("id"),
    brand_initials: formData.get("brand_initials") ?? "",
    partner_offer: formData.get("partner_offer") ?? "",
    opening_hours: formData.get("opening_hours") ?? "",
  });
  if (!parsed.success) return { error: "invalid_input" };
  const { id, ...fields } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.from("venues").update(fields).eq("id", id).select("id").maybeSingle();
  if (error) return { error: toErrorCode(error) };
  if (!data) return { error: "forbidden" };
  for (const path of ["/admin/salles", "/salles", "/clubs", "/street-workout", "/carte", "/"]) revalidatePath(path);
  return { ok: true };
}
