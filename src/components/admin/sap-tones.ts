import type { BadgeTone } from "@/components/ui/badge";
import type { SapState } from "./sap";

/** Badge look of each SAP state: white for the badge that is public, volt for what waits for a decision. */
export const SAP_TONES: Record<SapState, BadgeTone> = {
  none: "outline",
  checking: "neutral",
  waiting: "gold",
  approved: "ink",
  info: "warn",
  refused: "danger",
  expired: "danger",
};
