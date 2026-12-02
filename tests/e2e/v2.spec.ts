import { expect, test } from "@playwright/test";
import { demoPassword, signIn } from "./helpers";

/**
 * V2 — what the client asked for after the first demo: the live map, the home search,
 * clubs, street workout spots, sports events and the three calendar views.
 * Everything here reads the seeded demo scenario (10 clubs, 10 spots, 13 events).
 */

const mapReady = async (page: import("@playwright/test").Page) => {
  await expect(page.getByTestId("map").first()).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
};

test("home — one question, one magnifier, coaches then events", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("À la recherche de mon coach…");
  expect(
    await page.evaluate(() => {
      const at = (selector: string) => document.querySelector(selector)!;
      const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return follows(at("h1"), at('[data-testid="home-coaches"]')) && follows(at('[data-testid="home-coaches"]'), at('[data-testid="home-events"]'));
    }),
  ).toBe(true);
  await expect(page.getByTestId("home-events").getByTestId("event-card")).toHaveCount(4);
  await expect(page.locator('[data-testid^="sport-"]')).toHaveCount(0);
  await expect(page.getByTestId("home-places")).toHaveCount(0);
});

test("theme and results layout are remembered", async ({ page }) => {
  await page.goto("/recherche?type=coachs");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByTestId("theme-toggle").first().click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByTestId("view-list").click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByTestId("view-list")).toHaveAttribute("aria-pressed", "true");
});

test("budget sliders filter live and travel in the address", async ({ page }) => {
  await page.goto("/recherche?type=coachs");
  await page.getByTestId("filters-open").click();
  const slider = page.getByTestId("filter-session-price").getByRole("slider").last();
  await slider.focus();
  for (let i = 0; i < 34; i++) await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("filter-session-price")).toContainText("30");
  await page.getByTestId("filters-apply").click();
  await expect(page).toHaveURL(/prix=30/);
});

test("« Bientôt » opens nothing", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-soon").first().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Bientôt disponible.")).toBeVisible();
  await page.goto("/activite");
  await expect(page).toHaveURL(/\/$/);
});

test("map — towns first, then one town's places, the tilted view and back", async ({ page }) => {
  await page.goto("/carte");
  await mapReady(page);
  // places only, partners first; five filters
  await expect(page.locator('[data-testid^="map-filter-"]')).toHaveCount(5);
  await expect(page.getByTestId("map-filter-partners")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.bu-pin[data-kind="coach"], .bu-pin[data-kind="event"]')).toHaveCount(0);

  // from afar: towns, never a place
  const town = page.locator('[data-testid="town-marker"][data-town="Créteil"]');
  await expect(town).toBeVisible();
  await expect(page.locator(".bu-pin")).toHaveCount(0);

  // a town opens: its places, and no other town
  await town.click();
  await expect(page.getByTestId("town-chip")).toContainText("Créteil");
  await expect(page.locator(".bu-pin").first()).toBeVisible();
  await expect(page.getByTestId("town-marker")).toHaveCount(0);

  // a place: its sheet, a tilted camera, and the way back to flat
  await page.locator(".bu-pin").first().click();
  await expect(page.getByTestId("map-preview")).toBeVisible();
  await page.getByTestId("map-2d").click();
  await expect(page.getByTestId("map-2d")).toHaveCount(0);

  // back to the towns
  await page.keyboard.press("Escape");
  await page.getByTestId("town-chip").click();
  await expect(page.getByTestId("town-marker").first()).toBeVisible();
});

test("V2 places — clubs and street workout spots have their own filters and pages", async ({ page }) => {
  await page.goto("/clubs");
  await expect(page.getByTestId("place-count")).toContainText("10 clubs");
  await page.getByTestId("club-sport-boxe").click();
  await expect(page.getByTestId("place-count")).toContainText("2 clubs");
  await page.getByTestId("place-card").filter({ hasText: "Boxing Club du Lac" }).first().click();
  await page.waitForURL("**/club/boxing-club-du-lac");
  await expect(page.getByTestId("place-name")).toHaveText("Boxing Club du Lac");
  await mapReady(page);

  await page.goto("/street-workout");
  await expect(page.getByTestId("place-count")).toContainText("10 spots");
  await page.getByTestId("spot-always-open").click();
  await expect(page.getByTestId("place-count")).toContainText("4 spots");

  // each kind of place keeps to its own pages: gyms under /salles, the others redirect
  await page.goto("/salle/spot-du-port-de-bonneuil");
  await page.waitForURL("**/street-workout/spot-du-port-de-bonneuil");
  await page.goto("/salles");
  await expect(page.getByTestId("venue-card").filter({ hasText: "Boxing Club du Lac" })).toHaveCount(0);
});

test("V2 events — upcoming dates, filters, a detail page and a calendar file", async ({ page, request }) => {
  await page.goto("/evenements");
  await expect(page.getByTestId("event-count")).toContainText("13");
  await page.getByTestId("event-type-trail").click();
  await expect(page.getByTestId("event-count")).toContainText("2");
  await page.getByTestId("event-card").filter({ hasText: "Trail du Bois de Vincennes" }).first().click();
  await page.waitForURL("**/evenement/trail-du-bois-de-vincennes");
  await expect(page.getByTestId("event-name")).toHaveText("Trail du Bois de Vincennes");
  // seeded events are fictional and say so
  await expect(page.getByTestId("event-demo-notice")).toBeVisible();
  await mapReady(page);

  const ics = await request.get("/api/events/trail-du-bois-de-vincennes/ics");
  expect(ics.status()).toBe(200);
  expect(await ics.text()).toContain("BEGIN:VEVENT");
  expect((await request.get("/api/events/does-not-exist/ics")).status()).toBe(404);
});

test("V2 calendar — week first, day and month one tap away, for booking and for one's sessions", async ({ page }) => {
  await page.goto("/coach/alexandre-moreau");
  const panel = page.getByTestId("booking-panel").first();
  await expect(panel.getByTestId("calendar-view-week")).toHaveAttribute("aria-selected", "true");
  await expect(panel.getByTestId("day-available").first()).toBeVisible();

  await panel.getByTestId("calendar-view-month").click();
  await expect(panel.getByTestId("calendar-view-month")).toHaveAttribute("aria-selected", "true");
  await panel.getByTestId("calendar-view-day").click();
  await expect(panel.getByTestId("calendar-view-day")).toHaveAttribute("aria-selected", "true");
  await panel.getByTestId("slot").first().click();
  await expect(panel.locator('[data-testid="slot"][aria-pressed="true"]')).toHaveCount(1);
  await expect(panel.getByTestId("booking-submit")).toBeEnabled();

  // the customer's own sessions on a calendar, week first
  await signIn(page, "camille@boldup.test", demoPassword("customer"));
  await page.goto("/reservations");
  const calendar = page.getByTestId("bookings-calendar");
  await expect(calendar).toBeVisible();
  await expect(calendar.getByTestId("calendar-view-week")).toHaveAttribute("aria-selected", "true");
  await calendar.getByTestId("calendar-view-month").click();
  await expect(calendar.getByTestId("calendar-view-month")).toHaveAttribute("aria-selected", "true");
});
