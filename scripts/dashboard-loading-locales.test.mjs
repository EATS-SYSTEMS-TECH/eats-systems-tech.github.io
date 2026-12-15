import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { RTL_LANGUAGES, SITE_LANGUAGES } from "../js/site-languages.js";
import { startSite } from "./platform-test-fixtures.mjs";

const readJson = async (relativePath) =>
  JSON.parse(await readFile(new URL(relativePath, import.meta.url), "utf8"));

const builtIn = {
  en: ["Dashboard", "Loading…", "Try again"],
  he: ["לוח הבקרה", "טוענים…", "נסו שוב"],
};

test("the dashboard's first-paint loader and failure state use all published languages", async (t) => {
  const statuses = await readJson("./lib/dashboard-loading-copy.json");
  assert.deepEqual(Object.keys(statuses).sort(), SITE_LANGUAGES.map(({ code }) => code).sort());

  const { browser, origin } = await startSite(t);
  const context = await browser.newContext({ reducedMotion: "reduce" });
  t.after(() => context.close());
  await context.route("**/*", async (route) => {
    const { origin: requestOrigin, pathname } = new URL(route.request().url());
    if (requestOrigin === origin && ["/dashboard/", "/js/manager-loading.js"].includes(pathname)) {
      return route.continue();
    }
    // Keep the document on its first-paint screen without waiting for auth or readiness.
    if (route.request().resourceType() === "script") {
      return route.fulfill({ contentType: "application/javascript", body: "" });
    }
    if (route.request().resourceType() === "stylesheet") {
      return route.fulfill({ contentType: "text/css", body: "" });
    }
    return route.fulfill({ status: 204 });
  });

  const page = await context.newPage();
  for (const { code } of SITE_LANGUAGES) {
    await t.test(code, async () => {
      let strings = builtIn[code];
      if (!strings) {
        const workspace = await readJson(`../assets/i18n/workspace/${code.toLowerCase()}.json`);
        strings = [workspace.Dashboard, workspace["Loading…"], workspace["Try again"]];
      }
      assert.ok(strings.every((text) => typeof text === "string" && text.trim()));
      const errors = statuses[code];
      assert.equal(errors.length, 2);
      assert.ok(errors.every((text) => typeof text === "string" && text.trim()));
      const [title, loading, retry] = strings;
      const [failed] = errors;
      const query = new URLSearchParams({ lang: code }).toString();
      await page.goto(`${origin}/dashboard/?${query}`, { waitUntil: "domcontentloaded" });
      assert.equal(await page.locator("html").getAttribute("lang"), code);
      assert.equal(await page.locator("html").getAttribute("dir"), RTL_LANGUAGES.has(code) ? "rtl" : "ltr");
      assert.equal(await page.locator("#dashboard-loading").isVisible(), true);
      assert.equal(await page.locator(".platform-shell").isVisible(), false);
      assert.equal(await page.locator("#dashboard-loading-title").textContent(), title);
      assert.equal(await page.locator("#dashboard-loading-label").textContent(), loading);
      assert.equal(await page.locator("#dashboard-loading-retry").textContent(), retry);
      assert.equal(await page.getByRole("progressbar", { name: loading, exact: true }).count(), 1);

      await page.evaluate(() => window.wifigateDashboardLoading.fail());
      assert.equal(await page.locator("#dashboard-loading-label").textContent(), failed);
      assert.equal(await page.locator("#dashboard-loading-retry").textContent(), retry);
    });
  }
});

test("generated platform, reservations and factory pages omit the profile loader", async () => {
  for (const route of ["platform", "reservations", "factory"]) {
    const html = await readFile(new URL(`../dashboard/${route}/index.html`, import.meta.url), "utf8");
    assert.doesNotMatch(html, /\bdashboard-loading\b|\bdata-dashboard-style\b/, route);
  }
});
