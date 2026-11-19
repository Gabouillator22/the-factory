import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const baseURL = process.env.LYFE_TEST_URL || "http://localhost:3001";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const routes = ["/today", "/plan", "/map", "/body", "/shop", "/history", "/character"];
const widths = [375, 390, 768, 1280, 1440];

async function main() {
  await mkdir("review/lot30", { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    page.on("pageerror", (error) => { throw error; });
    for (const route of routes) for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(`${baseURL}${route}`, { waitUntil: "domcontentloaded" });
      assert.ok(response && response.status() < 400, `${route} at ${width}px must load (got ${response?.status()})`);
      await page.locator("[data-lyfe-shell]").waitFor();
      if (route === "/today") await page.locator(".lyfe-score-card").waitFor({ timeout: 15000 });
      if (route === "/plan") await page.locator(".lyfe-plan-steps").waitFor({ timeout: 15000 });
      const result = await page.evaluate(() => {
        const root = document.documentElement;
        const tab = document.querySelector<HTMLElement>(".lyfe-tabbar");
        const content = document.querySelector<HTMLElement>(".lyfe-scroll-content");
        const mobile = innerWidth < 1100;
        return { scrollWidth: root.scrollWidth, innerWidth, tabVisible: !!tab && getComputedStyle(tab).display !== "none", tabTop: tab?.getBoundingClientRect().top ?? 0, contentBottom: content?.getBoundingClientRect().bottom ?? 0, mobile };
      });
      assert.ok(result.scrollWidth <= result.innerWidth, `${route} overflows at ${width}px: ${result.scrollWidth}px`);
      assert.equal(result.tabVisible, result.mobile, `${route} tab bar visibility is wrong at ${width}px`);
      if (result.mobile) assert.ok(result.contentBottom <= result.tabTop + 1, `${route} content overlaps tab bar at ${width}px`);
      if (route === "/today" && (width === 390 || width === 1440)) {
        const closeSetup = page.locator(".lyfe-setup").locator("xpath=ancestor::section[@role='dialog']").getByRole("button", { name: "Close" });
        if (await closeSetup.count()) await closeSetup.click();
      }
      if (width === 390 || width === 1440) await page.screenshot({ path: `review/lot30/${route.slice(1)}-${width}.png`, fullPage: true });
      if (route === "/plan" && width === 390) {
        await page.getByRole("button", { name: "Choose the hard one" }).click();
        await page.getByRole("heading", { name: "Which one is the hard one?" }).waitFor();
        await page.getByRole("button", { name: "Set up your body", exact: true }).click();
        await page.getByRole("heading", { name: "Make the morning easy." }).waitFor();
        await page.getByRole("button", { name: "Back", exact: true }).click();
        await page.getByRole("heading", { name: "Which one is the hard one?" }).waitFor();
      }
    }
    console.log(`LYFE layout OK: ${routes.length} routes × ${widths.length} widths.`);
  } finally { await browser.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
