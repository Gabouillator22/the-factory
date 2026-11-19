import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

const baseURL = process.env.LYFE_TEST_URL || "http://localhost:3001";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const reviewPhase = process.env.LYFE_REVIEW_PHASE || "phase1-nav";
const routes = ["/today", "/plan", "/map", "/body", "/shop", "/history", "/character", "/campaigns"];
const widths = [375, 390, 768, 820, 1280, 1440];

async function main() {
  await mkdir("review/lot31", { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    page.setDefaultNavigationTimeout(60000);
    page.on("pageerror", (error) => { throw error; });
    for (const route of routes) for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(`${baseURL}${route}`, { waitUntil: "domcontentloaded" });
      assert.ok(response && response.status() < 400, `${route} at ${width}px must load (got ${response?.status()})`);
      await page.locator("[data-lyfe-shell]").waitFor();
      if (route === "/today") await page.locator(".lyfe-score-card").waitFor({ timeout: 45000 });
      if (route === "/plan") await page.locator(".lyfe-plan-steps").waitFor({ timeout: 45000 });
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
      if (width === 390 || width === 1440) await page.screenshot({ path: `review/lot31/${reviewPhase}-${route.slice(1)}-${width}.png`, fullPage: true });
      if (route === "/plan" && width === 390) {
        await page.getByRole("button", { name: "Choose the hard one" }).click();
        await page.getByRole("heading", { name: "Which one is the hard one?" }).waitFor();
        await page.getByRole("button", { name: "Set up your body", exact: true }).click();
        await page.getByRole("heading", { name: "Make the morning easy." }).waitFor();
        await page.getByRole("button", { name: "Back", exact: true }).click();
        await page.getByRole("heading", { name: "Which one is the hard one?" }).waitFor();
      }
    }
    for (const width of [390, 820, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const target of ["/tasks", "/history", "/shop", "/settings"]) {
        await page.goto(`${baseURL}/today`, { waitUntil: "domcontentloaded" });
        await page.locator("[data-lyfe-shell]").waitFor();
        if (width < 768 && target !== "/shop") {
          await page.locator(".lyfe-tab").filter({ hasText: "Me" }).click();
          const label = target === "/tasks" ? "Work · Business" : target === "/history" ? "History" : "Settings";
          await page.locator(".lyfe-me-nav").getByRole("link", { name: label, exact: true }).click();
        } else {
          const label = target === "/tasks" ? "Business OS" : target.slice(1).replace(/^./, (letter) => letter.toUpperCase());
          await page.locator(target === "/shop" && width < 768 ? ".lyfe-tabbar" : "#primary-navigation").getByRole("link", { name: label, exact: true }).click();
        }
        await page.waitForURL((url) => url.pathname === target);
      }
      if (width === 1280) {
        await page.goto(`${baseURL}/today`, { waitUntil: "domcontentloaded" });
        await page.locator("#primary-navigation").waitFor({ state: "visible" });
      }
    }
    console.log(`LYFE layout OK: ${routes.length} routes × ${widths.length} widths.`);
  } finally { await browser.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
