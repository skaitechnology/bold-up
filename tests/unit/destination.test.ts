import { describe, expect, it } from "vitest";
import { destinationFor, mustOnboard, safeNext } from "@/lib/auth/destination";

describe("where a person lands after signing in", () => {
  it("sends each role to its own home", () => {
    expect(destinationFor("customer")).toBe("/");
    expect(destinationFor("coach", "")).toBe("/pro");
    expect(destinationFor("admin", null)).toBe("/admin");
  });
  it("follows a destination the role may open", () => {
    expect(destinationFor("customer", "/coach/lea?reserver=1")).toBe("/coach/lea?reserver=1");
    expect(destinationFor("coach", "/pro/agenda?cal=jour")).toBe("/pro/agenda?cal=jour");
    expect(destinationFor("coach", "/coachs")).toBe("/coachs");
    expect(destinationFor("admin", "/admin/coachs/1")).toBe("/admin/coachs/1");
    // a longer word is not the area
    expect(destinationFor("customer", "/profil")).toBe("/profil");
  });
  it("never sends an athlete into the coaches' side or the back office", () => {
    for (const next of ["/pro", "/pro?x=1", "/pro/agenda", "/admin", "/admin/coachs", "/x/../pro", "/%70ro", "/%2e%2e/pro", "/.//pro", "/PRO", "/x/..%2fpro"]) {
      expect(destinationFor("customer", next), next).toBe("/");
    }
  });
  it("never sends a coach into the back office, nor an administrator into a coach's dashboard", () => {
    expect(destinationFor("coach", "/admin/utilisateurs")).toBe("/pro");
    expect(destinationFor("admin", "/pro/agenda")).toBe("/admin");
  });
  it("refuses other sites", () => {
    for (const next of ["https://evil.test", "//evil.test", "/\\evil.test", "/\t/evil.test", "javascript:alert(1)"]) {
      expect(safeNext(next), next).toBeNull();
      expect(destinationFor("customer", next), next).toBe("/");
    }
  });
});

describe("who stays in the onboarding", () => {
  it("keeps a coach who was never verified there, whatever the state of the application", () => {
    for (const verification_status of ["draft", "awaiting_review", "changes_requested", "rejected"]) {
      expect(mustOnboard({ verification_status, verified_at: null })).toBe(true);
    }
    expect(mustOnboard(null)).toBe(true);
  });
  it("lets an approved coach through, and one whose document expired later", () => {
    expect(mustOnboard({ verification_status: "approved", verified_at: "2026-11-30T10:00:00Z" })).toBe(false);
    expect(mustOnboard({ verification_status: "approved", verified_at: null })).toBe(false);
    expect(mustOnboard({ verification_status: "changes_requested", verified_at: "2026-11-30T10:00:00Z" })).toBe(false);
  });
});
