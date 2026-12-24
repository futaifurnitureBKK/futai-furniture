// One-off visual QA helper: navigate, click a text match, screenshot.
// Usage: node scripts/click-screenshot.mjs <url> <clickText> <outputPath>
import { chromium } from "playwright";

const [, , url, clickText, outputPath] = process.argv;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
await page.getByText(clickText, { exact: true }).first().click();
await page.waitForTimeout(600);
await page.screenshot({ path: outputPath, fullPage: false });
await browser.close();
console.log(outputPath);
