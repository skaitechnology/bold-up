import { describe, expect, it } from "vitest";
import { matchesSapFilter, sapState, sapWaiting } from "@/components/admin/sap";
import { addTopic, cleanBody, isOwnPhotoPath, REVIEW_BODY_MAX, starCounts, starFill } from "@/components/reviews/model";
import { getDictionary } from "@/lib/i18n";

const doc = (over: Partial<Parameters<typeof sapState>[0][number]> = {}) => ({ type_code: "sap", status: "awaiting_review" as const, created_at: "2026-11-01", expires_on: null, ...over });
const TODAY = "2026-12-02";

describe("review model", () => {
  it("adds a suggested topic once, on its own line, within the limit", () => {
    expect(addTopic("", "Propreté")).toBe("Propreté : ");
    expect(addTopic("Bien", "Propreté")).toBe("Bien\nPropreté : ");
    expect(addTopic("Propreté : ok", "Propreté")).toBe("Propreté : ok");
    const full = "x".repeat(REVIEW_BODY_MAX);
    expect(addTopic(full, "Propreté")).toBe(full);
  });
  it("drops the topics left empty", () => {
    expect(cleanBody("Propreté : \nAccessibilité : facile", ["Propreté", "Accessibilité"])).toBe("Accessibilité : facile");
    expect(cleanBody("Propreté : ", ["Propreté"])).toBe("");
  });
  it("fills stars by fraction", () => {
    expect([1, 2, 3, 4, 5].map((star) => starFill(3.5, star))).toEqual([1, 1, 1, 0.5, 0]);
  });
  it("counts reviews per star, highest first", () => {
    expect(starCounts([{ rating: 5 }, { rating: 5 }, { rating: 2 }]).map((row) => row.total)).toEqual([2, 0, 0, 1, 0]);
  });
  it("accepts photos of the person's own folder only", () => {
    const me = "00000000-0000-4000-8000-000000000001";
    expect(isOwnPhotoPath(`${me}/3f2c9a10-aaaa.jpg`, me)).toBe(true);
    expect(isOwnPhotoPath(`00000000-0000-4000-8000-000000000002/3f2c9a10.jpg`, me)).toBe(false);
    expect(isOwnPhotoPath(`${me}/../x/3f2c9a10.jpg`, me)).toBe(false);
  });
});

describe("SAP status", () => {
  it("never shows a badge without a valid approval", () => {
    expect(sapState([], TODAY)).toBe("none");
    expect(sapState([doc()], TODAY)).toBe("waiting");
    expect(sapState([doc({ status: "rejected" })], TODAY)).toBe("refused");
    expect(sapState([doc({ status: "approved", expires_on: "2026-12-01" })], TODAY)).toBe("expired");
    expect(sapState([doc({ status: "approved", expires_on: "2026-12-02" })], TODAY)).toBe("approved");
    expect(sapState([doc({ type_code: "insurance", status: "approved" })], TODAY)).toBe("none");
  });
  it("keeps the badge while a newer document waits, and still lists it to review", () => {
    const both = [doc({ status: "approved" }), doc({ created_at: "2026-12-01" })];
    expect(sapState(both, TODAY)).toBe("approved");
    expect(sapWaiting(both)).toBe(true);
    expect(matchesSapFilter(both, "waiting", TODAY)).toBe(true);
    expect(matchesSapFilter(both, "approved", TODAY)).toBe(true);
  });
  it("is explained without promising a tax cut", () => {
    for (const locale of ["fr", "en"] as const) {
      const { badges } = getDictionary(locale).reviews;
      expect(`${badges.sapText} ${badges.sapLimit}`).not.toMatch(/50\s?%/);
      expect(badges.sapLimit).toMatch(/éligibilité|eligibility/);
    }
  });
});
