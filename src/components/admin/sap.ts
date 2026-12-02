import type { DocumentStatus } from "@/lib/domain";

/** Where a coach's SAP request stands, from the documents they sent. */
export type SapState = "none" | "checking" | "waiting" | "approved" | "info" | "refused" | "expired";
export const SAP_FILTERS = ["waiting", "approved", "refused"] as const;
export type SapFilter = (typeof SAP_FILTERS)[number];

type Doc = { type_code: string; status: DocumentStatus; created_at: string; expires_on: string | null };

/**
 * An approved document that is still valid wins: the badge is public whatever was sent since
 * (the rule of `sap_approved_coach_ids` in SQL). Otherwise the latest document decides.
 */
export function sapState(documents: readonly Doc[], today: string): SapState {
  const sap = documents.filter((document) => document.type_code === "sap").sort((a, b) => b.created_at.localeCompare(a.created_at));
  const latest = sap[0];
  if (!latest) return "none";
  if (sap.some((document) => document.status === "approved" && (!document.expires_on || document.expires_on >= today))) return "approved";
  if (latest.status === "awaiting_review") return "waiting";
  if (latest.status === "info_requested") return "info";
  if (latest.status === "rejected" || latest.status === "needs_attention") return "refused";
  if (latest.status === "expired" || latest.status === "approved") return "expired";
  return "checking";
}

/** A SAP document waits for a decision, even when an older one is already approved. */
export function sapWaiting(documents: readonly Doc[]): boolean {
  return documents.some((document) => document.type_code === "sap" && document.status === "awaiting_review");
}

export function matchesSapFilter(documents: readonly Doc[], filter: SapFilter, today: string): boolean {
  if (filter === "waiting") return sapWaiting(documents);
  const state = sapState(documents, today);
  return filter === "approved" ? state === "approved" : state === "refused" || state === "info" || state === "expired";
}
