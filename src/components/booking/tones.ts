import type { BadgeTone } from "@/components/ui/badge";
import type { BookingStatus } from "@/lib/domain";

/**
 * Badge colour of each booking status. In a plain module (not a "use client" file) so that
 * Server Components can read it too.
 */
export const BOOKING_TONES: Record<BookingStatus, BadgeTone> = {
  requested: "warn",
  accepted: "success",
  declined: "neutral",
  cancelled: "neutral",
  completed: "outline",
};
