// Captures the five flow screens to docs/screens/. Run with the dev server up.
// Usage: npx tsx scripts/screenshot.ts
import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const BASE = "http://localhost:3000";
const OUT = path.join(process.cwd(), "docs", "screens");

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  const shots: [string, string][] = [
    [`${BASE}/background`, "1-background.png"],
    [`${BASE}/people`, "2-people.png"],
    [`${BASE}/profile/hasura`, "3-profile.png"],
    [`${BASE}/email/hasura`, "4-email.png"],
    [`${BASE}/outreach`, "5-outreach.png"],
  ];

  for (const [url, name] of shots) {
    await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, name), fullPage: true });
    console.log("saved", name);
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
