// « Statut BoldUP » — the loyalty programme of the athlete profile.
//
// The status is computed from the person's REAL sessions (rows of `bookings`), never
// from a stored or invented number. Tiers and wording follow the client's prototype
// (docs/noir-volt/prototype-athlete.md, 3.5 and 6): a status by number of sessions,
// Argent then Or, « 8 séances de plus pour le statut Or » at 27 sessions (so Or starts
// at 35) and « remises jusqu'à -25 % ». The prototype does not say where Argent starts
// nor what comes before it: Bronze from the first day and Argent at 10 are this file's
// choice, as are the two lower discount ceilings (inside the prototype's −10 % to −25 %
// range of partner discounts).
//
// The discounts are the programme's RULES. Nothing here computes or claims an amount
// saved: there is no payment on the platform to compute it from.
//
// Pure functions: no I/O, and the clock is passed in.

export const LOYALTY_TIERS = [
  { key: "bronze", minSessions: 0, discountPct: 10 },
  { key: "argent", minSessions: 10, discountPct: 15 },
  { key: "or", minSessions: 35, discountPct: 25 },
] as const;

export type LoyaltyTier = (typeof LOYALTY_TIERS)[number];
export type LoyaltyTierKey = LoyaltyTier["key"];

/** The part of a booking this file needs (see `BookingView`). */
export type SessionLike = {
  status: string;
  starts_at: string;
  ends_at: string;
  duration_min?: number;
  coach?: { id: string };
};

/**
 * A session that took place: marked completed, or accepted by the coach and already over.
 * A request the coach has not answered, a declined or a cancelled one never counts.
 */
export function isSessionDone(session: SessionLike, now: Date = new Date()): boolean {
  if (session.status === "completed") return true;
  return session.status === "accepted" && new Date(session.ends_at).getTime() <= now.getTime();
}

/** Confirmed by the coach and still ahead (it will count once it has taken place). */
export function isSessionConfirmedAhead(session: SessionLike, now: Date = new Date()): boolean {
  return session.status === "accepted" && new Date(session.ends_at).getTime() > now.getTime();
}

export type SessionTally = {
  /** Sessions that took place: the number the status is built on. */
  done: number;
  /** Confirmed sessions still to come. */
  confirmedAhead: number;
  /** Requests waiting for the coach's answer, still in the future. */
  pending: number;
  /** Minutes spent in sessions that took place. */
  minutes: number;
  /** Different coaches the person has trained with. */
  coaches: number;
};

export function tallySessions(sessions: readonly SessionLike[], now: Date = new Date()): SessionTally {
  const done = sessions.filter((session) => isSessionDone(session, now));
  return {
    done: done.length,
    confirmedAhead: sessions.filter((session) => isSessionConfirmedAhead(session, now)).length,
    pending: sessions.filter((session) => session.status === "requested" && new Date(session.ends_at).getTime() > now.getTime()).length,
    minutes: done.reduce((total, session) => total + (session.duration_min ?? 0), 0),
    coaches: new Set(done.map((session) => session.coach?.id).filter(Boolean)).size,
  };
}

export function tierFor(sessions: number): LoyaltyTier {
  const count = Number.isFinite(sessions) ? sessions : 0;
  let current: LoyaltyTier = LOYALTY_TIERS[0];
  for (const tier of LOYALTY_TIERS) if (count >= tier.minSessions) current = tier;
  return current;
}

export type LoyaltyStatus = {
  sessions: number;
  tier: LoyaltyTier;
  /** The tier above, or null at the top. */
  next: LoyaltyTier | null;
  /** Sessions still needed to reach `next` (0 at the top). */
  remaining: number;
  /** Progress from the current tier's threshold to the next one, 0 to 1 (1 at the top). */
  progress: number;
};

export function loyaltyStatus(sessions: number): LoyaltyStatus {
  const count = Math.max(0, Math.floor(Number.isFinite(sessions) ? sessions : 0));
  const tier = tierFor(count);
  const next = LOYALTY_TIERS[LOYALTY_TIERS.indexOf(tier) + 1] ?? null;
  if (!next) return { sessions: count, tier, next: null, remaining: 0, progress: 1 };
  return {
    sessions: count,
    tier,
    next,
    remaining: next.minSessions - count,
    progress: (count - tier.minSessions) / (next.minSessions - tier.minSessions),
  };
}
