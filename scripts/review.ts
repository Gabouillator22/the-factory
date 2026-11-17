import dotenv from "dotenv";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";
import { createSessionToken } from "../lib/auth/session";

const base = (process.env.REVIEW_URL || "http://localhost:3001").replace(/\/$/, "");
const browserPath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const output = path.join(process.cwd(), "design-reference", "screenshots", `review-${new Date().toISOString().slice(0, 10)}`);
const routes = ["/today", "/map", "/character", "/alfred", "/missions"];
const widths = [390, 430, 1024, 1440];
dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ quiet: true });

async function main() {
  if (!process.env.SESSION_SECRET && !process.env.NEXTAUTH_SECRET) throw new Error("SESSION_SECRET is required to create a review-only authenticated browser session.");
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });
  const errors: string[] = [];
  try {
    await mkdir(output, { recursive: true });
    for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 1000 }, deviceScaleFactor: 1, isMobile: width < 500, hasTouch: width < 500 });
      await context.addCookies([{ name: "factory_session", value: createSessionToken(), url: base, httpOnly: true, sameSite: "Lax", secure: base.startsWith("https:") }]);
      for (const route of routes) {
        const page = await context.newPage();
        page.on("pageerror", (error) => errors.push(`${route}@${width}: ${error.message}`));
        const response = await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 45_000 });
        if (!response || response.status() >= 400) errors.push(`${route}@${width}: HTTP ${response?.status() ?? "no response"}`);
        await page.screenshot({ path: path.join(output, `${route.slice(1) || "home"}-${width}.png`), fullPage: true, animations: "disabled", timeout: 30_000 }).catch((error) => errors.push(`${route}@${width}: screenshot failed (${error instanceof Error ? error.message : "unknown"})`));
        console.log(`${response && response.status() < 400 ? "PASS" : "FAIL"} ${route} ${width}px ${response?.status() ?? "no response"}`);
        await page.close();
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  console.log(`Screenshots: ${path.relative(process.cwd(), output)}`);
  if (errors.length) {
    for (const error of errors) console.error(`ISSUE ${error}`);
    process.exitCode = 1;
  }
}

main().catch((error) => { console.error(error instanceof Error ? error.message : "Review failed"); process.exitCode = 1; });
