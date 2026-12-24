// One-off visual QA helper: screenshots a live URL so Claude can look at the
// real rendered page instead of relying on the user's own screenshots.
// Usage: node scripts/screenshot.mjs <url> [outputPath] [--full]
import { chromium } from "playwright";
import path from "node:path";

const [, , url, outputPathArg, ...flags] = process.argv;
if (!url) {
  console.error("Usage: node scripts/screenshot.mjs <url> [outputPath] [--full]");
  process.exit(1);
}

const fullPage = flags.includes("--full");
const outputPath = outputPathArg && !outputPathArg.startsWith("--")
  ? path.resolve(outputPathArg)
  : path.resolve(`screenshot-${Date.now()}.png`);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
await page.screenshot({ path: outputPath, fullPage });
await browser.close();
console.log(outputPath);
