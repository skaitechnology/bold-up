// DEMONSTRATION DATA AND RULES of BoldUP Pro.
//
// Nothing in this file is read from the database for the signed-in coach, and nothing here
// talks to a payment provider: none is connected. Every screen that shows something from
// this file carries a visible « Démo » marker. Kept apart on purpose, so that live data
// (bookings, documents, the coach's own policy) can never be confused with it.

import { addDaysToKey } from "@/lib/format";

// ---------------------------------------------------------------- card imprint (« empreinte bancaire »)

/** The prototype's three states of a client's card imprint. */
export const IMPRINT_STATES = ["none", "sent", "received"] as const;
export type ImprintState = (typeof IMPRINT_STATES)[number];
export type ImprintAction = "send" | "remind" | "cancel" | "receive" | "reset";

/** Where the demonstration keeps its state: this browser only, never the server. */
export const IMPRINT_STORAGE_KEY = "bu.pro.demo.imprints.v1";

export type ImprintMap = Record<string, ImprintState>;

/** Reads what the browser stored. Anything unexpected is ignored. */
export function readImprints(raw: string | null | undefined): ImprintMap {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const result: ImprintMap = {};
    for (const [clientId, state] of Object.entries(parsed)) {
      if ((IMPRINT_STATES as readonly unknown[]).includes(state) && state !== "none") result[clientId] = state as ImprintState;
    }
    return result;
  } catch {
    return {};
  }
}

/**
 * The flow of the prototype: the coach decides, client by client. « Envoyer » and
 * « Relancer » lead to "sent", « Annuler » back to "none". "received" is what the athlete
 * would trigger by registering a card: here it can only be simulated.
 */
export function nextImprintState(current: ImprintState, action: ImprintAction): ImprintState {
  if (action === "send") return current === "none" ? "sent" : current;
  if (action === "remind") return current === "sent" ? "sent" : current;
  if (action === "cancel") return current === "sent" ? "none" : current;
  if (action === "receive") return current === "sent" ? "received" : current;
  return "none";
}

export function applyImprintAction(map: ImprintMap, clientId: string, action: ImprintAction): ImprintMap {
  const next = nextImprintState(map[clientId] ?? "none", action);
  const { [clientId]: _removed, ...rest } = map;
  void _removed;
  return next === "none" ? rest : { ...rest, [clientId]: next };
}

// ---------------------------------------------------------------- next payout (« Prochain virement »)

export type DemoPayout = { amountCents: number; sessions: number; dateKey: string };

/**
 * A payout as it could look once online payment exists. Sessions are paid to the coach
 * directly today, so BoldUP transfers nothing: the amount shown is simply the total of the
 * coach's own sessions carried out in the last 14 days, and the date is the next 14th or
 * 28th of the month. Shown with a « Démo » marker.
 */
export function demoPayout(sessions: readonly { price_cents: number; ends_at: string }[], todayKey: string, now: Date = new Date()): DemoPayout {
  const since = now.getTime() - 14 * 24 * 3_600_000;
  const recent = sessions.filter((session) => {
    const end = new Date(session.ends_at).getTime();
    return end > since && end <= now.getTime();
  });
  const day = Number(todayKey.slice(8));
  const month = todayKey.slice(0, 8);
  const dateKey = day < 14 ? `${month}14` : day < 28 ? `${month}28` : `${addDaysToKey(`${month}28`, 7).slice(0, 8)}14`;
  return { amountCents: recent.reduce((sum, session) => sum + session.price_cents, 0), sessions: recent.length, dateKey };
}

// ---------------------------------------------------------------- subscription billing

/** Billing of the BoldUP Pro plan is not connected: nothing is charged, there is no invoice. */
export const DEMO_BILLING = { active: false } as const;
