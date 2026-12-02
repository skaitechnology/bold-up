import { describe, expect, it } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { notificationText } from "@/lib/notifications";
import { REMINDER_MAX_OFFSETS, cleanOffsets, offsetLabel, parseOffset, reminderMessage, reminderWhen, shownStatus } from "@/lib/reminders";

const fr = getDictionary("fr").pro.reminders;
const en = getDictionary("en").pro.reminders;
const now = new Date("2026-12-02T09:00:00Z"); // 10:00 in Paris
const people = { client: "Camille Roux", coach: "Alexandre Moreau" };

describe("the reminder message", () => {
  it("says today, with first names and Paris time", () => {
    expect(reminderMessage(fr, { ...people, startsAt: "2026-12-02T17:00:00Z" }, now, "fr")).toBe(
      "Bonjour Camille, petit rappel : votre séance avec Alexandre est prévue aujourd'hui à 18h00. À très bientôt !",
    );
  });
  it("says tomorrow, or the date", () => {
    expect(reminderWhen(fr, "2026-12-03T08:30:00Z", now, "fr")).toBe("demain à 09h30");
    expect(reminderWhen(fr, "2026-12-04T17:00:00Z", now, "fr")).toBe("le vendredi 4 décembre à 18h00");
    expect(reminderWhen(en, "2026-12-03T17:00:00Z", now, "en")).toBe("tomorrow at 18:00");
  });
  it("follows the calendar of Paris, not the one of the server", () => {
    // 23:30 UTC on 2 December is already the 3rd in Paris
    expect(reminderWhen(fr, "2026-12-02T23:30:00Z", now, "fr")).toBe("demain à 00h30");
    // at 23:10 UTC it is 00:10 on the 3rd: the same session is today
    expect(reminderWhen(fr, "2026-12-02T23:30:00Z", new Date("2026-12-02T23:10:00Z"), "fr")).toBe("aujourd'hui à 00h30");
    // the night the clocks change, 28 to 29 March 2026
    expect(reminderWhen(fr, "2026-03-29T08:00:00Z", new Date("2026-03-28T20:00:00Z"), "fr")).toBe("demain à 10h00");
  });
});

describe("reminder delays", () => {
  it("keeps valid delays, once each, earliest first, six at most", () => {
    expect(cleanOffsets([15, 1440, 15, 4, 10081, 60.5, "30", null])).toEqual([1440, 15]);
    expect(cleanOffsets([5, 10, 15, 20, 25, 30, 35, 40])).toHaveLength(REMINDER_MAX_OFFSETS);
    expect(cleanOffsets(null)).toEqual([]);
  });
  it("reads a delay typed by hand, between 5 minutes and 7 days", () => {
    expect(parseOffset("45", "min")).toBe(45);
    expect(parseOffset("7", "d")).toBe(10080);
    for (const [text, unit] of [["4", "min"], ["8", "d"], ["", "h"], ["1,5", "h"], ["-3", "h"]] as const) expect(parseOffset(text, unit), text).toBeNull();
  });
  it("names them", () => {
    expect([15, 60, 90, 1440, 2880, 10080].map((minutes) => offsetLabel(minutes, "fr"))).toEqual(["15 min", "1 h", "1 h 30", "24 h", "2 j", "7 j"]);
  });
  it("never calls planned a reminder whose session has started", () => {
    expect(shownStatus({ status: "pending", session_at: "2026-12-02T10:00:00Z" }, now)).toBe("pending");
    expect(shownStatus({ status: "pending", session_at: "2026-12-02T08:00:00Z" }, now)).toBe("missed");
    expect(shownStatus({ status: "sent", session_at: "2026-12-02T08:00:00Z" }, now)).toBe("sent");
  });
});

describe("what people read in their notifications", () => {
  const t = getDictionary("fr");
  const name = (code: string) => code;
  it("shows the coach's own words, or a plain reminder", () => {
    const data = { by: "Alexandre Moreau", service: "Boxe", starts_at: "2026-12-04T17:00:00+00:00" };
    expect(notificationText({ kind: "booking_reminder", data: { ...data, message: "À demain !" } }, t, name)).toBe("À demain !");
    expect(notificationText({ kind: "booking_reminder", data }, t, name)).toBe("Rappel : Boxe avec Alexandre Moreau, vendredi 4 décembre à 18:00.");
    expect(notificationText({ kind: "booking_moved", data }, t, name)).toBe("Alexandre Moreau a déplacé votre séance (Boxe) au vendredi 4 décembre à 18:00.");
    expect(notificationText({ kind: "booking_reminder", data: {} }, t, name)).not.toContain("undefined");
  });
});
