// One-off visual QA helper: navigate, click two text matches in sequence, screenshot.
// Usage: node scripts/double-click-screenshot.mjs <url> <click1Text> <click2Text> <outputPath>
import { chromium } from "playwright";

const [, , url, click1, click2, outputPath] = process.argv;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
await page.getByText(click1, { exact: true }).first().click();
await page.waitForTimeout(400);
await page.getByText(click2, { exact: true }).first().click();
await page.waitForTimeout(500);
await page.screenshot({ path: outputPath, fullPage: false });
await browser.close();
console.log(outputPath);
