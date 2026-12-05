import { expect, test } from "@playwright/test";
import { demoPassword, resetLoginLimit, signIn } from "./helpers";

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

test("« Nouveautés » says an update is coming, and opens nothing", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-soon").first().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText("Nouvelle mise à jour en cours")).toBeVisible();
  await page.goto("/activite");
  await expect(page).toHaveURL(/\/$/);
});

test("navigation — Explorer, one search, no Pro button nor events at the top; the footer keeps Pro", async ({ page }) => {
  await page.goto("/");
  const header = page.locator("header").first();
  await expect(header.getByRole("link", { name: "Explorer" })).toBeVisible();
  await expect(header.getByRole("link", { name: "Carte" })).toHaveCount(0);
  await expect(header.getByRole("link", { name: /Évènements/ })).toHaveCount(0);
  await expect(header.getByText("BoldUP Pro")).toHaveCount(0);
  await expect(page.getByText("Coachs vérifiés par notre équipe")).toHaveCount(0);
  const footer = page.locator("footer");
  await expect(footer.getByTestId("footer-pro")).toBeVisible();
  await expect(footer.getByTestId("footer-verified")).toHaveText("Coachs vérifiés");
  await expect(footer.getByRole("link", { name: "Connexion" })).toHaveCount(0);
  await expect(footer.getByText("Lancement à Créteil")).toHaveCount(0);
  // events still have their page, reached from the home page
  await page.getByRole("link", { name: "Tous les évènements" }).click();
  await page.waitForURL("**/evenements**");
});

test("Explorer — Île-de-France, a département, a town, a category, and back at each level", async ({ page }) => {
  await page.goto("/carte");
  await mapReady(page);
  // level 1: the eight départements, nothing else
  await expect(page.getByTestId("explore")).toHaveAttribute("data-level", "region");
  await expect(page.getByTestId("area-marker")).toHaveCount(8);
  for (const code of ["75", "77", "78", "91", "92", "93", "94", "95"]) await expect(page.getByTestId(`department-${code}`)).toBeVisible();
  await expect(page.locator(".bu-pin, .bu-cluster")).toHaveCount(0);
  await expect(page.locator('[data-testid^="map-filter-"]')).toHaveCount(0);

  // level 2: a département and its towns, still no place
  await page.locator('[data-testid="area-marker"][data-area="94"]').click();
  await expect(page.getByTestId("explore")).toHaveAttribute("data-level", "department");
  await expect(page.getByTestId("crumb-department")).toContainText("94");
  await page.getByTestId("town-filter").fill("creteil");
  await expect(page.getByTestId("town-option")).toHaveCount(1);
  await expect(page.locator(".bu-pin")).toHaveCount(0);

  // level 3: a town, its categories, no place yet; partners are not a category
  await page.getByTestId("town-option").click();
  await expect(page.getByTestId("explore")).toHaveAttribute("data-level", "town");
  await expect(page.getByTestId("crumb-town")).toHaveText("Créteil");
  await expect(page.getByTestId("map-filter-partners")).toHaveCount(0);
  for (const key of ["venues", "clubs", "spots", "shops"]) await expect(page.getByTestId(`map-filter-${key}`)).toBeVisible();
  await expect(page.locator(".bu-pin")).toHaveCount(0);
  await expect(page).toHaveURL(/ville=Cr%C3%A9teil/);

  // level 4: one category, only its places; another category replaces them
  await page.getByTestId("map-filter-spots").click();
  await expect(page.getByTestId("explore")).toHaveAttribute("data-level", "category");
  await expect(page.locator(".bu-pin").first()).toBeVisible();
  const kinds = await page.locator(".bu-pin").evaluateAll((pins) => [...new Set(pins.map((pin) => pin.getAttribute("data-kind")))]);
  expect(kinds).toEqual(["street_workout"]);
  await page.getByTestId("map-filter-clubs").click();
  await expect(page.getByTestId("map-filter-clubs")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('.bu-pin[data-kind="street_workout"]')).toHaveCount(0);

  // a place: its sheet, a tilted camera, and the way back to flat
  await page.locator(".bu-pin").first().click();
  await expect(page.getByTestId("map-preview")).toBeVisible();
  await page.getByTestId("map-2d").click();
  await expect(page.getByTestId("map-2d")).toHaveCount(0);
  await page.keyboard.press("Escape");

  // back, one level at a time, without reloading
  await page.evaluate(() => ((window as unknown as { __stay: boolean }).__stay = true));
  await page.getByTestId("crumb-town").click();
  await expect(page.getByTestId("explore")).toHaveAttribute("data-level", "town");
  await page.getByTestId("explore-back").click();
  await expect(page.getByTestId("explore")).toHaveAttribute("data-level", "department");
  await page.getByTestId("crumb-region").click();
  await expect(page.getByTestId("explore")).toHaveAttribute("data-level", "region");
  expect(await page.evaluate(() => (window as unknown as { __stay?: boolean }).__stay)).toBe(true);
});

test("Explorer — every département opens, Paris straight to its town, empty categories say so", async ({ page }) => {
  await page.goto("/carte");
  await mapReady(page);
  for (const code of ["77", "78", "91", "92", "93", "95"]) {
    await page.getByTestId(`department-${code}`).click();
    await expect(page.getByTestId("explore")).toHaveAttribute("data-level", "department");
    await expect(page.getByTestId("town-option").first()).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("crumb-region").click();
  }
  await page.getByTestId("department-75").click();
  await expect(page.getByTestId("explore")).toHaveAttribute("data-level", "town");
  await expect(page.getByTestId("crumb-town")).toHaveText("Paris");
  await page.getByTestId("map-filter-shops").click();
  await expect(page.getByTestId("map-empty").or(page.getByTestId("explore-rail"))).toBeVisible();

  // a direct link to a town (a search) opens it with its département in the trail
  await page.goto("/carte?ville=Cr%C3%A9teil&lat=48.7904&lng=2.4556&couche=street-workout");
  await expect(page.getByTestId("explore")).toHaveAttribute("data-level", "category");
  await expect(page.getByTestId("crumb-department")).toContainText("94");
});

test("Explorer — a street workout spot shows its reviews and « Donner un avis », sign-in first", async ({ page }) => {
  await page.goto("/carte?ville=Cr%C3%A9teil&lat=48.7904&lng=2.4556&couche=street-workout");
  await mapReady(page);
  await page.getByTestId("explore-rail").getByRole("button").first().click();
  const reviews = page.getByTestId("sheet-reviews");
  await expect(reviews).toBeVisible();
  await reviews.getByTestId("sheet-review-sign-in").click();
  await page.waitForURL(/\/connexion\?next=.*avis%3D1/);
  // after signing in, back on the spot with the form open
  await resetLoginLimit();
  await page.locator('input[name="email"]').fill("camille@boldup.test");
  await page.locator('input[name="password"]').fill(demoPassword("customer"));
  await page.getByTestId("login-submit").click();
  await page.waitForURL(/\/carte\?.*avis=1/);
  await expect(page.getByRole("dialog").getByText(/Donner mon avis|Modifier mon avis/).first()).toBeVisible({ timeout: 15_000 });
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

test("client and Pro stay apart — a customer is never moved into BoldUP Pro", async ({ page }) => {
  await signIn(page, "camille@boldup.test", demoPassword("customer"));
  await expect(page).not.toHaveURL(/\/pro/);
  await page.reload();
  await expect(page).not.toHaveURL(/\/pro/);
  // the account menu offers no way into Pro; the header has no Pro button
  await page.getByRole("button", { name: "Mon compte" }).click();
  await expect(page.getByRole("menu")).not.toContainText("BoldUP");
  await page.keyboard.press("Escape");
  // asking for Pro shows the explicit page, which changes nothing by itself
  await page.goto("/pro");
  await page.waitForURL("**/devenir-coach");
  await expect(page.getByText("à chaque connexion, vous arriverez dans BoldUP Pro")).toBeVisible();
  await page.goto("/compte");
  await page.reload();
  await expect(page).toHaveURL(/\/compte/);
  // a coach-flavoured address does not change a signed-in customer's space either
  await page.goto("/inscription?role=coach");
  await expect(page).not.toHaveURL(/\/pro/);
});
