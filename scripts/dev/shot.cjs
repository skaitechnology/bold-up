// Headless screenshots for visual review while developing (not part of the app, not a test).
//
//   node scripts/dev/shot.cjs <url> <out.png> [width=390] [height=844] ['<steps json>']
//
// Steps run in order after the page has loaded:
//   {"loginAs":"customer"|"coach"|"admin"|"pending"}  sign in with the LOCAL demo account, then return to <url>
//   {"click":"css"} {"text":"visible text"} {"fill":["css","value"]} {"wait":800} {"scroll":600}
//   {"goto":"url"} {"shot":"other-name.png"} {"eval":"js expression"}   (eval prints its JSON result)
// Env: FULL=1 full-page capture, DSF=2 retina, SETTLE=ms before the steps (default 1800), REDUCED=1 reduced motion.
// Width under 600 emulates a phone (touch, mobile viewport). Console errors are printed at the end.
// Then look at the PNG (the Read tool shows images). Several PNGs side by side: scripts/dev/sheet.cjs.
const path = require("path");
const fs = require("fs");
const { chromium } = require(path.join(__dirname, "../../node_modules/playwright"));
const ACCOUNTS = { coach: "alexandre@boldup.test", customer: "camille@boldup.test", admin: "admin@boldup.test", pending: "yanis@boldup.test" };

(async () => {
  const [url, out, w = "390", h = "844", stepsJson = "[]"] = process.argv.slice(2);
  if (!url || !out) { console.error("usage: node scripts/dev/shot.cjs <url> <out.png> [width] [height] [steps]"); process.exit(1); }
  const mobile = Number(w) < 600;
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: Number(process.env.DSF || 1), isMobile: mobile, hasTouch: mobile,
    locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: process.env.REDUCED ? "reduce" : "no-preference",
  });
  // the splash has played already, so captures show the page itself
  await context.addInitScript(() => { try { sessionStorage.setItem("bu.splash", "1"); } catch {} });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message.slice(0, 300)));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text().slice(0, 300)); });
  const settle = async () => {
    if (await page.locator('[data-testid="map"]').count()) await page.waitForSelector('[data-testid="map"][data-ready="true"]', { timeout: 45000 }).catch(() => errors.push("map not ready"));
    await page.waitForTimeout(Number(process.env.SETTLE || 1800));
  };
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  await settle();
  const dir = path.dirname(out);
  for (const step of JSON.parse(stepsJson)) {
    try {
      if (step.loginAs) {
        const creds = JSON.parse(fs.readFileSync(path.join(__dirname, "../../.demo-credentials.json"), "utf8"))["127.0.0.1:54321"];
        const origin = new URL(url).origin;
        await page.goto(origin + "/connexion", { waitUntil: "domcontentloaded" });
        await page.locator('input[type="email"]').first().fill(ACCOUNTS[step.loginAs]);
        await page.locator('input[type="password"]').first().fill(creds[step.loginAs]);
        await page.getByTestId("login-submit").click();
        await page.waitForURL((u) => !u.pathname.startsWith("/connexion"), { timeout: 20000 });
        await page.goto(url, { waitUntil: "domcontentloaded" });
        await settle();
      }
      if (step.click) await page.locator(step.click).first().click({ timeout: 8000 });
      if (step.text) await page.getByText(step.text, { exact: !!step.exact }).first().click({ timeout: 8000 });
      if (step.fill) await page.locator(step.fill[0]).first().fill(step.fill[1]);
      if (step.scroll != null) await page.evaluate((y) => window.scrollTo(0, y), step.scroll);
      if (step.goto) { await page.goto(step.goto, { waitUntil: "domcontentloaded" }); await settle(); }
      if (step.wait) await page.waitForTimeout(step.wait);
      if (step.eval) console.log("eval:", JSON.stringify(await page.evaluate(step.eval)));
      if (step.shot) await page.screenshot({ path: path.join(dir, step.shot), fullPage: !!step.full });
    } catch (e) { errors.push("step " + JSON.stringify(step).slice(0, 90) + ": " + e.message.split("\n")[0]); }
  }
  await page.screenshot({ path: out, fullPage: process.env.FULL === "1" });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log("saved", out, "| horizontal overflow:", overflow, "px", errors.length ? "\nERRORS:\n" + [...new Set(errors)].slice(0, 10).join("\n") : "| no console errors");
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
