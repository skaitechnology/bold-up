import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { demoPdf } from "../../scripts/lib/demo-pdf";
import { SUPABASE_URL, anonClient, deleteUsersByEmail, demoPassword, root, serviceClient, signIn, signOut, userClient } from "./helpers";

/**
 * The core story of BoldUP, played end to end against the real database:
 * a coach signs up, completes their profile, uploads documents, an admin approves them,
 * a customer discovers the coach and requests a session, the coach accepts, they chat.
 * Every step asserts persisted state, not just what the screen says.
 */
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36);
const coach = { name: "Léa Fontaine", email: `e2e-coach-${run}@boldup.test`, password: "E2e-coach-2026!", slug: "lea-fontaine", headline: `Coach boxe test ${run}` };
const customer = { name: "Nina Perrot", email: `e2e-client-${run}@boldup.test`, password: "E2e-client-2026!" };
const tmp = path.join(root, "test-results", "fixtures");
const pdfPath = path.join(tmp, "carte-professionnelle.pdf");
const photoPath = path.join(root, "scripts/data/media/yoga.jpg");

const state: { coachId: string; slug: string; documentPath: string; documentId: string; bookingStartsAt: string; serviceId: string } = {
  coachId: "",
  slug: "",
  documentPath: "",
  documentId: "",
  bookingStartsAt: "",
  serviceId: "",
};

test.beforeAll(() => {
  mkdirSync(tmp, { recursive: true });
  writeFileSync(pdfPath, demoPdf("Carte professionnelle", coach.name));
});

test.afterAll(async () => {
  await deleteUsersByEmail([coach.email, customer.email]);
});

const toast = (page: Page, text: string | RegExp) => expect(page.getByText(text).first()).toBeVisible();

test("journey 1 — a coach signs up in three actions and the account persists", async ({ page }) => {
  await page.goto("/inscription");
  await page.getByTestId("role-coach").click(); // action 1
  await page.locator('input[name="fullName"]').fill(coach.name); // action 2: three fields
  await page.locator('input[name="email"]').fill(coach.email);
  await page.locator('input[name="password"]').fill(coach.password);
  await page.getByTestId("signup-submit").click(); // action 3

  // a new coach starts in the onboarding, and the rest of BoldUP Pro stays closed until they are verified
  await page.waitForURL("**/pro/bienvenue?etape=profil");
  await expect(page.getByTestId("onboarding-status")).toHaveAttribute("data-status", "incomplete");
  for (const path of ["/pro", "/pro/agenda", "/pro/profil", "/pro/clients", "/pro/bienvenue?etape=documents"]) {
    await page.goto(path);
    await expect(page, `${path} is closed before verification`).toHaveURL(/\/pro\/bienvenue\?etape=profil$/);
  }

  // the role was assigned by the database, not by the browser
  const db = serviceClient();
  const { data: profile } = await db.from("profiles").select("id, role").eq("email", coach.email).single();
  expect(profile?.role).toBe("coach");
  state.coachId = profile!.id;
  const { data: row } = await db.from("coach_profiles").select("slug, verification_status, is_published").eq("id", state.coachId).single();
  expect(row).toMatchObject({ verification_status: "draft", is_published: false });

  // log out, log back in: same account, same role, same place
  await signOut(page);
  await page.goto("/pro");
  await expect(page).toHaveURL(/\/connexion/);
  await signIn(page, coach.email, coach.password);
  await expect(page).toHaveURL(/\/pro\/bienvenue/);
});

test("journey 2 — the coach fills in the first step, reloads, and nothing is lost", async ({ page }) => {
  await signIn(page, coach.email, coach.password);
  await page.waitForURL("**/pro/bienvenue?etape=profil");
  const saved = page.getByTestId("onboarding-save-state");

  // a reload in the middle of typing keeps what was typed
  await page.getByTestId("onboarding-bio").fill("Séances de boxe individuelles pour débutants et confirmés, avec un vrai suivi technique et physique.");
  await page.reload();
  await expect(page.getByTestId("onboarding-bio")).toHaveValue(/Séances de boxe individuelles/);

  // an incomplete profile cannot go further
  await page.getByTestId("onboarding-continue").click();
  await expect(page.getByTestId("field-missing").first()).toBeVisible();
  await expect(page).toHaveURL(/etape=profil$/);

  await page.getByTestId("onboarding-headline").fill(coach.headline);
  await page.getByTestId("onboarding-birth-date").fill("1992-05-06");
  await page.getByTestId("onboarding-phone").fill("06 12 34 56 78");
  await page.getByTestId("onboarding-address").fill("1 rue de Test");
  await page.getByTestId("onboarding-postal-code").fill("94000");
  await page.getByTestId("onboarding-address-city").fill("Créteil");
  await page.getByTestId("onboarding-sport-boxe").click();
  await page.getByTestId("onboarding-years").fill("7");
  await page.getByTestId("onboarding-diploma").fill("BPJEPS Boxe");
  // location: a town, never an address
  await page.locator("#onboarding-city").fill("Créteil");
  await page.getByRole("option", { name: /Créteil/ }).first().click();
  await page.getByTestId("format-gym").click();
  await page.getByTestId("dept-94").click();
  await page.getByTestId("onboarding-hours-mornings").click();
  await page.getByTestId("onboarding-hours-weekend").click();
  await page.getByTestId("onboarding-price-session").fill("50");
  // photo: uploaded from the browser to the coach's own storage folder
  await page.getByTestId("photo-input").setInputFiles(photoPath);
  await expect(page.getByTestId("photo-preview")).toHaveAttribute("data-has-photo", "true", { timeout: 20_000 });
  await expect(saved).toHaveAttribute("data-state", "saved", { timeout: 15_000 });
  await expect.poll(async () => (await serviceClient().from("coach_services").select("price_cents").eq("coach_id", state.coachId)).data?.map((row) => row.price_cents)).toEqual([5000]);

  // refresh: everything is still there
  await page.reload();
  await expect(page.getByTestId("onboarding-headline")).toHaveValue(coach.headline);
  await expect(page.getByTestId("onboarding-years")).toHaveValue("7");
  await page.getByTestId("onboarding-continue").click();
  await page.waitForURL("**/pro/bienvenue?etape=documents");
  await expect(page.getByTestId("onboarding-status")).toHaveAttribute("data-status", "documents");

  const db = serviceClient();
  const { data: row } = await db.from("coach_profiles").select("slug, headline, photo_path, lat, lng").eq("id", state.coachId).single();
  expect(row?.headline).toBe(coach.headline);
  expect(row?.photo_path).toContain(state.coachId);
  expect(row?.lat).toBeGreaterThan(48.7);
  state.slug = row!.slug;
  const { count } = await db.from("availability_rules").select("id", { count: "exact", head: true }).eq("coach_id", state.coachId);
  expect(count).toBe(7);
  const { data: qualifications } = await db.from("coach_qualifications").select("title, status").eq("coach_id", state.coachId);
  expect(qualifications).toEqual([{ title: "BPJEPS Boxe", status: "declared" }]);

  // not public yet: a draft never appears in the marketplace
  const { data: visible } = await anonClient().from("coach_profiles").select("id").eq("id", state.coachId);
  expect(visible).toEqual([]);
});

test("journey 3 — documents are stored privately, pre-checked, and reach the review queue", async ({ page, request }) => {
  await signIn(page, coach.email, coach.password);
  await page.goto("/pro/documents");

  for (const type of ["carte_pro", "insurance"]) {
    await page.getByTestId(`upload-${type}`).click();
    // each document has its own upload sheet (the previous one may still be sliding away)
    const sheet = page.getByTestId(`doc-type-${type}`);
    await sheet.getByTestId("document-file").setInputFiles(pdfPath);
    await sheet.getByTestId("document-submit").click();
    // the three visible states: received -> pre-check in progress -> done, awaiting validation
    await expect(sheet.getByTestId("document-progress")).toHaveAttribute("data-stage", "done", { timeout: 30_000 });
    await expect(sheet.getByTestId("document-progress")).toContainText("Pré-vérification terminée — en attente de validation");
    await expect(sheet.getByTestId("document-progress")).toContainText("Pré-vérification IA simulée");
    await sheet.getByTestId("document-close").click();
    await expect(page.locator(`[data-testid="doc-type-${type}"] [data-testid="document-row"]`)).toHaveAttribute("data-status", "awaiting_review");
  }

  const db = serviceClient();
  const { data: documents } = await db.from("coach_documents").select("id, type_code, status, storage_path, precheck").eq("coach_id", state.coachId);
  expect(documents).toHaveLength(2);
  for (const document of documents!) {
    expect(document.status).toBe("awaiting_review");
    expect(document.precheck).toMatchObject({ simulated: true, passed: true });
  }
  state.documentId = documents![0]!.id;
  state.documentPath = documents![0]!.storage_path;

  // the full state machine was recorded: uploaded -> precheck_pending -> precheck_completed -> awaiting_review
  const { data: events } = await db.from("verification_events").select("to_status").eq("document_id", state.documentId).order("id");
  expect(events?.map((event) => event.to_status)).toEqual(["uploaded", "precheck_pending", "precheck_completed", "awaiting_review"]);

  // private storage: no public URL, and the app route refuses anonymous visitors
  const publicUrl = await request.get(`${SUPABASE_URL}/storage/v1/object/public/coach-documents/${state.documentPath}`);
  expect(publicUrl.ok()).toBe(false);
  const anonymous = await request.get(`/api/documents/${state.documentId}`, { maxRedirects: 0, headers: { cookie: "" } });
  expect(anonymous.status()).toBe(401);

  // the owner gets a short-lived signed link
  const own = await page.request.get(`/api/documents/${state.documentId}`, { maxRedirects: 0 });
  expect(own.status()).toBe(307);
  expect(own.headers().location).toContain("token=");

  // submit for human review
  await page.getByTestId("submit-profile").click();
  await toast(page, "Profil soumis");
  await page.goto("/pro");
  await expect(page.getByTestId("onboarding-status")).toHaveAttribute("data-status", "pending");

  const { data: row } = await db.from("coach_profiles").select("verification_status, is_published").eq("id", state.coachId).single();
  expect(row).toMatchObject({ verification_status: "awaiting_review", is_published: false });
});

test("journey 4 — the administrator reviews the documents and approves the coach", async ({ page }) => {
  await signIn(page, "admin@boldup.test", demoPassword("admin"));
  await expect(page).toHaveURL(/\/admin$/);

  const queued = page.getByTestId("queue-item").filter({ hasText: coach.name });
  await expect(queued).toBeVisible();
  await queued.getByTestId("queue-review").click();
  await page.waitForURL(`**/admin/coachs/${state.coachId}`);
  await expect(page.getByTestId("coach-status")).toHaveText("En cours de validation");

  // approval is impossible while documents are not approved
  await expect(page.getByTestId("coach-approve")).toBeDisabled();
  await expect(page.getByTestId("approve-blockers")).toBeVisible();

  // the admin opens the file through a signed, expiring link
  const opened = await page.request.get(`/api/documents/${state.documentId}`, { maxRedirects: 0 });
  expect(opened.status()).toBe(307);

  // review each document, recording the external check on the first one
  const pending = page.locator('[data-testid="admin-document"][data-status="awaiting_review"]');
  await expect(pending).toHaveCount(2);
  await pending.first().locator('textarea[name="externalCheck"]').fill("Carte contrôlée sur le registre public (test automatisé).");
  await pending.first().getByTestId("document-approve").click();
  await expect(pending).toHaveCount(1);
  await pending.first().getByTestId("document-approve").click();
  await expect(pending).toHaveCount(0);

  await expect(page.getByTestId("coach-approve")).toBeEnabled();
  await page.getByTestId("coach-approve").click();
  await expect(page.getByTestId("coach-status")).toHaveText("Vérifié");

  const db = serviceClient();
  const { data: row } = await db.from("coach_profiles").select("verification_status, is_published, verified_by, verified_at").eq("id", state.coachId).single();
  expect(row?.verification_status).toBe("approved");
  expect(row?.is_published).toBe(true);
  expect(row?.verified_by).toBeTruthy();
  expect(row?.verified_at).toBeTruthy();

  // who decided, and when, is in the audit log; the external check is kept as an internal note
  const { data: audit } = await db.from("audit_logs").select("action, actor_id").eq("entity_id", state.coachId);
  expect(audit?.some((entry) => entry.action === "coach.approve" && entry.actor_id === row?.verified_by)).toBe(true);
  const { data: internal } = await db.from("verification_events").select("note").eq("coach_id", state.coachId).eq("is_internal", true);
  expect(internal?.[0]?.note).toContain("registre public");
});

test("journey 4b — the coach sees the decision, and BoldUP Pro opens", async ({ page }) => {
  await signIn(page, coach.email, coach.password);
  await expect(page.getByTestId("pro-greeting")).toContainText("Léa");
  await page.goto("/pro/profil");
  await expect(page.getByTestId("status-card")).toHaveAttribute("data-status", "approved");
  await expect(page.getByTestId("status-card")).toContainText("Votre profil est publié.");
  await expect(page.getByTestId("public-url")).toContainText(`/coach/${state.slug}`);
  await page.goto("/notifications");
  await expect(page.getByTestId("notification").filter({ hasText: "Votre profil est validé et publié" })).toBeVisible();
});

test("journey 5 — a visitor finds boxing coaches near Créteil on the list and the map", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Où es-tu");
  // a town typed in the one field leads to the coaches around it
  await page.getByTestId("home-search-input").fill("Créteil");
  await page.getByTestId("home-search").click();
  await page.waitForURL(/\/recherche\?.*type=coachs/);
  // every discipline is in sight at once, under its category
  await page.getByTestId("filters-open").click();
  await expect(page.getByRole("dialog").getByTestId("category-combat").getByTestId("sport-boxe")).toBeVisible();
  await page.getByRole("dialog").getByTestId("sport-boxe").click();
  await page.getByTestId("filters-apply").click();
  await expect(page).toHaveURL(/sport=boxe/);

  // every result is a boxing coach; the newly approved one is among them
  const cards = page.locator('[data-testid="coach-card"]:visible');
  await expect(cards.filter({ hasText: coach.name })).toHaveCount(1);
  await expect(cards.filter({ hasText: "Alexandre Moreau" })).toHaveCount(1);
  await expect(cards.filter({ hasText: "Sarah Lemoine" })).toHaveCount(0); // yoga: filtered out
  await expect(page.getByTestId("result-count")).toContainText("3 coachs");

  // distance uses real coordinates
  await page.getByTestId("filters-open").click();
  await page.getByTestId("filter-radius-2").click();
  await page.getByTestId("filters-apply").click();
  await expect(page.getByTestId("result-count")).toContainText("2 coachs");

  // by name, without accents or capitals
  await page.goto("/recherche");
  await page.getByTestId("search-input").fill("moreau alex");
  await expect(cards).toHaveCount(1);
  await page.getByTestId("search-input").fill("boxing club");
  await expect(page.getByTestId("place-result").filter({ hasText: "Boxing Club du Lac" })).toHaveCount(1);
  await page.getByTestId("search-input").fill("");
  await page.goto(`/recherche?type=coachs&q=${encodeURIComponent(coach.name)}`);

  await cards.filter({ hasText: coach.name }).click();
  await page.waitForURL(`**/coach/${state.slug}`);
  await expect(page.getByTestId("coach-name")).toHaveText(coach.name);
  await expect(page.getByText("Profil vérifié par BoldUP")).toBeVisible();
});

test("journey 6 — a new customer requests a session on a free slot", async ({ page }) => {
  await page.goto(`/coach/${state.slug}`);
  const panel = page.getByTestId("booking-panel").first();
  await panel.getByTestId("day-available").first().click();
  await panel.getByTestId("slot").first().click();
  await panel.getByTestId("booking-submit").click();

  // booking needs an account: sign up, then land back on the profile with the choice kept
  await page.waitForURL(/\/connexion\?next=/);
  await page.getByRole("link", { name: "Créer un compte" }).click();
  await page.waitForURL(/\/inscription\?next=/);
  await page.getByTestId("role-customer").click();
  await page.locator('input[name="fullName"]').fill(customer.name);
  await page.locator('input[name="email"]').fill(customer.email);
  await page.locator('input[name="password"]').fill(customer.password);
  await page.getByTestId("signup-submit").click();
  await page.waitForURL(`**/coach/${state.slug}?reserver=1`);

  const back = page.getByTestId("booking-panel").first();
  const submit = back.getByTestId("booking-submit");
  if (await submit.isDisabled()) {
    await back.getByTestId("day-available").first().click();
    await back.getByTestId("slot").first().click();
  }
  await expect(back.locator('[data-testid="slot"][aria-pressed="true"]')).toHaveCount(1);
  await back.locator('textarea[name="message"]').fill("Bonjour, je débute la boxe.");
  await submit.click();
  await expect(page.getByTestId("booking-sent")).toContainText("Votre demande a été envoyée.");

  const db = serviceClient();
  const { data: profile } = await db.from("profiles").select("id, role").eq("email", customer.email).single();
  expect(profile?.role).toBe("customer");
  const { data: bookings } = await db.from("bookings").select("status, starts_at, service_id, service_name, price_cents, message").eq("customer_id", profile!.id);
  expect(bookings).toHaveLength(1);
  expect(bookings![0]).toMatchObject({ status: "requested", service_name: "Séance individuelle", price_cents: 5000, message: "Bonjour, je débute la boxe." });
  state.bookingStartsAt = bookings![0]!.starts_at;
  state.serviceId = bookings![0]!.service_id!;

  await page.goto("/reservations");
  await expect(page.getByTestId("booking-card")).toHaveAttribute("data-status", "requested");
  await expect(page.getByTestId("booking-card")).toContainText("En attente de réponse");
});

test("journey 7 — the coach accepts; both sides see it and the slot is gone", async ({ page }) => {
  await signIn(page, coach.email, coach.password);
  await page.goto("/pro/demandes");
  const request = page.getByTestId("booking-card").filter({ hasText: customer.name });
  await expect(request).toContainText("Bonjour, je débute la boxe.");
  await request.getByTestId("booking-accept").click();
  await toast(page, "Séance confirmée.");

  const db = serviceClient();
  await expect.poll(async () => (await db.from("bookings").select("status").eq("coach_id", state.coachId).single()).data?.status).toBe("accepted");

  await page.goto("/pro/demandes?vue=confirmees");
  await expect(page.getByTestId("booking-card").filter({ hasText: customer.name })).toHaveAttribute("data-status", "accepted");
  await page.goto("/pro/agenda");
  await expect(page.getByTestId("agenda-session").filter({ hasText: customer.name }).first()).toBeVisible();

  // the customer sees the confirmation
  await signOut(page);
  await signIn(page, customer.email, customer.password);
  await page.goto("/reservations");
  await expect(page.getByTestId("booking-card")).toHaveAttribute("data-status", "accepted");
  await expect(page.getByTestId("booking-card")).toContainText("Confirmée");

  // the slot is no longer offered…
  const day = state.bookingStartsAt.slice(0, 10);
  const { data: slots } = await anonClient().rpc("open_slots", { p_coach_id: state.coachId, p_duration_min: 60, p_from: day, p_to: day });
  const taken = new Date(state.bookingStartsAt).getTime();
  expect((slots ?? []).some((slot) => new Date(slot.starts_at).getTime() === taken)).toBe(false);

  // …and the database refuses a second booking on it, whatever the client sends
  const camille = await userClient("camille@boldup.test", demoPassword("customer"));
  const second = await camille.rpc("request_booking", { p_service_id: state.serviceId, p_starts_at: state.bookingStartsAt });
  expect(second.error?.message).toContain("slot_unavailable");
});

test("journey 7b — the coach sends a reminder and moves the session", async ({ page }) => {
  await signIn(page, coach.email, coach.password);
  const db = serviceClient();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(state.bookingStartsAt));
  await page.goto(`/pro/agenda?cal=jour&date=${day}`);
  await page.getByTestId("agenda-session").filter({ hasText: customer.name }).first().click();
  await page.getByTestId("send-reminder").click();
  await expect(page.getByTestId("reminder-text")).toHaveValue(/^Bonjour Nina, petit rappel : votre séance avec Léa est prévue /);
  await page.getByTestId("reminder-send").click();
  await expect(page.getByTestId("reminder-sent")).toBeVisible();
  const { data: reminders } = await db.from("booking_reminders").select("kind, status").eq("coach_id", state.coachId);
  expect(reminders).toEqual([{ kind: "manual", status: "sent" }]);

  await page.getByTestId("reminder-sent").getByRole("button").click();
  await page.getByTestId("booking-move").click();
  await page.getByTestId("slot").first().click();
  await page.getByTestId("move-confirm").click();
  await toast(page, "Séance déplacée.");
  const { data: moved } = await db.from("bookings").select("starts_at, status").eq("coach_id", state.coachId).single();
  expect(moved?.status).toBe("accepted");
  expect(moved?.starts_at).not.toBe(state.bookingStartsAt);
  state.bookingStartsAt = moved!.starts_at;

  // the client reads both
  await signOut(page);
  await signIn(page, customer.email, customer.password);
  await page.goto("/notifications");
  await expect(page.getByTestId("notification").filter({ hasText: "Bonjour Nina, petit rappel" })).toBeVisible();
  await expect(page.getByTestId("notification").filter({ hasText: "a déplacé votre séance" })).toBeVisible();
});

test("journey 8 — coach and customer exchange messages that persist", async ({ page }) => {
  await signIn(page, customer.email, customer.password);
  await page.goto("/reservations");
  await page.getByRole("button", { name: "Écrire au coach" }).click();
  await page.waitForURL(/\/messages\/[0-9a-f-]{36}/);
  await expect(page.getByTestId("thread-with")).toHaveText(coach.name);
  await page.getByTestId("message-input").fill("Faut-il apporter des gants ?");
  await page.getByTestId("message-send").click();
  await expect(page.getByTestId("message-mine").filter({ hasText: "Faut-il apporter des gants ?" })).toBeVisible();

  // the coach receives it, reads it and replies
  await signOut(page);
  await signIn(page, coach.email, coach.password);
  await page.goto("/pro/messages");
  const conversation = page.getByTestId("conversation").filter({ hasText: customer.name });
  await expect(conversation).toContainText("Faut-il apporter des gants ?");
  await conversation.click();
  await expect(page.getByTestId("message-theirs").filter({ hasText: "Faut-il apporter des gants ?" })).toBeVisible();
  await page.getByTestId("message-input").fill("Non, je fournis tout le matériel.");
  await page.getByTestId("message-send").click();
  await expect(page.getByTestId("message-mine").filter({ hasText: "Non, je fournis tout le matériel." })).toBeVisible();

  // the customer sees the answer after a full reload
  await signOut(page);
  await signIn(page, customer.email, customer.password);
  await page.goto("/messages");
  await page.getByTestId("conversation").filter({ hasText: coach.name }).click();
  await expect(page.getByTestId("message-theirs").filter({ hasText: "Non, je fournis tout le matériel." })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("message-theirs").filter({ hasText: "Non, je fournis tout le matériel." })).toBeVisible();

  // real rows, no automatic replies: exactly the two messages that were typed
  const db = serviceClient();
  const { data: messages } = await db.from("messages").select("body, conversations!inner(coach_id)").eq("conversations.coach_id", state.coachId).order("id");
  expect(messages?.map((message) => message.body)).toEqual(["Faut-il apporter des gants ?", "Non, je fournis tout le matériel."]);
});

test("journey 9 — the coach edits a price and the public profile follows", async ({ page }) => {
  await signIn(page, coach.email, coach.password);
  await page.goto("/pro/profil");
  await page.getByTestId("service-edit").first().click();
  await page.locator('input[name="price"]').fill("62");
  await page.getByTestId("service-save").click();
  await expect(page.getByTestId("service-price")).toHaveText("62 €");

  await signOut(page);
  await page.goto(`/coach/${state.slug}`);
  await expect(page.locator("#prestations")).toContainText("62 €");

  // a qualification added after approval stays "declared" until an admin checks it
  const lea = await userClient(coach.email, coach.password);
  const inserted = await lea.from("coach_qualifications").insert({ coach_id: state.coachId, kind: "cqp", title: "CQP test", status: "verified" }).select("status").single();
  expect(inserted.data?.status).toBe("declared");
});

test("journey 11 — permissions are enforced by the server and the database", async ({ page, browser }) => {
  // unauthenticated: protected areas redirect to sign-in
  for (const path of ["/pro", "/admin", "/reservations", "/messages", "/compte"]) {
    await page.goto(path);
    await expect(page, `${path} requires a session`).toHaveURL(/\/connexion\?next=/);
  }

  // a customer cannot open the admin area (404) nor the coach area
  await signIn(page, customer.email, customer.password);
  expect((await page.goto("/admin"))?.status()).toBe(404);
  expect((await page.goto(`/admin/coachs/${state.coachId}`))?.status()).toBe(404);
  await page.goto("/pro");
  await expect(page).toHaveURL(/\/devenir-coach/);
  expect((await page.request.get(`/api/documents/${state.documentId}`, { maxRedirects: 0 })).status()).toBe(404);

  // a coach cannot open the admin area either
  const coachContext = await browser.newContext();
  const coachPage = await coachContext.newPage();
  await signIn(coachPage, coach.email, coach.password);
  expect((await coachPage.goto("/admin"))?.status()).toBe(404);
  await coachContext.close();

  // ---- straight at the API, bypassing the interface entirely
  const lea = await userClient(coach.email, coach.password);
  const nina = await userClient(customer.email, customer.password);
  const yanis = await userClient("yanis@boldup.test", demoPassword("pending"));
  const admin = await userClient("admin@boldup.test", demoPassword("admin"));
  const anonymous = anonClient();
  const db = serviceClient();

  // a coach cannot approve themselves, by RPC or by writing the column
  expect((await lea.rpc("admin_decide_coach", { p_coach_id: state.coachId, p_decision: "approve" })).error).toBeTruthy();
  expect((await yanis.rpc("admin_decide_coach", { p_coach_id: (await yanis.auth.getUser()).data.user!.id, p_decision: "approve" })).error?.message).toContain("forbidden");
  expect((await yanis.from("coach_profiles").update({ verification_status: "approved" }).neq("slug", "")).error?.message).toContain("protected_field");
  expect((await yanis.rpc("admin_review_document", { p_document_id: state.documentId, p_decision: "approve" })).error?.message).toContain("forbidden");
  const { data: stillPending } = await db.from("coach_profiles").select("verification_status").eq("slug", "yanis-bellamy").single();
  expect(stillPending?.verification_status).toBe("awaiting_review");

  // nobody can promote themselves to admin
  expect((await nina.from("profiles").update({ role: "admin" }).neq("email", "")).error?.message).toContain("protected_field");

  // a customer cannot edit a coach profile or its services
  expect((await nina.from("coach_profiles").update({ bio: "piraté" }).eq("id", state.coachId).select("id")).data).toEqual([]);
  expect((await nina.from("coach_services").update({ price_cents: 1 }).eq("coach_id", state.coachId).select("id")).data).toEqual([]);
  expect((await db.from("coach_profiles").select("bio").eq("id", state.coachId).single()).data?.bio).not.toBe("piraté");

  // another coach cannot see this coach's documents, rows or files
  expect((await yanis.from("coach_documents").select("id").eq("coach_id", state.coachId)).data).toEqual([]);
  expect((await yanis.storage.from("coach-documents").download(state.documentPath)).error).toBeTruthy();
  expect((await yanis.storage.from("coach-documents").createSignedUrl(state.documentPath, 60)).error).toBeTruthy();
  expect((await nina.storage.from("coach-documents").download(state.documentPath)).error).toBeTruthy();
  // …while the owner and the admin can
  expect((await lea.storage.from("coach-documents").createSignedUrl(state.documentPath, 60)).data?.signedUrl).toBeTruthy();
  expect((await admin.storage.from("coach-documents").createSignedUrl(state.documentPath, 60)).data?.signedUrl).toBeTruthy();

  // private data stays private: anonymous visitors, other users, and even admins for messages
  expect((await anonymous.from("profiles").select("id")).data ?? []).toEqual([]);
  expect((await anonymous.from("bookings").select("id")).data ?? []).toEqual([]);
  expect((await yanis.from("bookings").select("id").eq("coach_id", state.coachId)).data).toEqual([]);
  expect((await yanis.from("messages").select("id")).data).toEqual([]);
  expect((await admin.from("messages").select("id")).data).toEqual([]);
  expect((await admin.from("conversations").select("id")).data).toEqual([]);
  expect((await nina.from("profiles").select("id")).data).toHaveLength(1);

  // unauthenticated callers cannot perform protected actions
  expect((await anonymous.rpc("request_booking", { p_service_id: state.serviceId, p_starts_at: new Date().toISOString() })).error).toBeTruthy();
  expect((await anonymous.rpc("submit_coach_profile")).error).toBeTruthy();
  // a booking can only be accepted by its coach
  const { data: booking } = await db.from("bookings").select("id").eq("coach_id", state.coachId).single();
  expect((await nina.rpc("respond_booking", { p_booking_id: booking!.id, p_action: "complete" })).error?.message).toContain("invalid_transition");
  expect((await yanis.rpc("respond_booking", { p_booking_id: booking!.id, p_action: "cancel" })).error?.message).toContain("forbidden");
});

test("the interface is available in French and in English", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await page.locator("footer").getByRole("button", { name: "en", exact: true }).click();
  // by role: while the page swaps languages, the outgoing title is briefly still in the document, hidden
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Where are you?");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.goto(`/coach/${state.slug}`);
  await expect(page.getByText("Profile verified by BoldUP")).toBeVisible();
  await expect(page.getByTestId("booking-panel").first()).toContainText("Request a session");
  await page.goto("/connexion");
  await expect(page.locator("h1")).toHaveText("Good to see you again");
  await page.goto("/");
  await page.locator("footer").getByRole("button", { name: "fr", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Où es-tu");
  await page.goto("/connexion");
  await expect(page.locator("h1")).toHaveText("Content de vous revoir");
});
