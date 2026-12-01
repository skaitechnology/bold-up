// Puts several screenshots side by side in one image, to review a set of screens at a glance.
//   node scripts/dev/sheet.cjs <out.png> <img1.png> <img2.png> ...     (env W=width of each, default 300; COLS=columns)
const path = require("path");
const fs = require("fs");
const { chromium } = require(path.join(__dirname, "../../node_modules/playwright"));
(async () => {
  const [out, ...imgs] = process.argv.slice(2);
  const cols = Number(process.env.COLS || imgs.length);
  const w = Number(process.env.W || 300);
  const html = `<body style="margin:0;background:#333;display:grid;grid-template-columns:repeat(${cols},${w}px);gap:6px;padding:6px">` +
    imgs.map((p) => `<img src="data:image/png;base64,${fs.readFileSync(p).toString("base64")}" style="width:${w}px;display:block">`).join("") + "</body>";
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: cols * (w + 6) + 6, height: 600 } });
  await page.setContent(html);
  await page.waitForTimeout(300);
  await page.screenshot({ path: out, fullPage: true });
  await browser.close();
  console.log("sheet", out);
})();
