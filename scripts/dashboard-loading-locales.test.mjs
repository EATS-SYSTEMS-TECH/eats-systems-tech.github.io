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

const managerBuiltIn = {
  en: [
    "Checking your account and access",
    "Preparing your workspace",
    "Finishing your workspace",
    "Loading is taking longer than usual. Still waiting; you can also reload.",
    "The workspace could not finish loading. Please reload.",
    "Reload page",
    "Workspace loading progress",
  ],
  he: [
    "בודקים את החשבון וההרשאות",
    "מכינים את סביבת הניהול",
    "משלימים את התצוגה",
    "הטעינה מתארכת. ממשיכים להמתין, ואפשר לנסות לטעון מחדש.",
    "לא ניתן להשלים את טעינת התצוגה. נסו לטעון מחדש.",
    "טעינה מחדש",
    "התקדמות טעינת סביבת הניהול",
  ],
};

async function firstPaintPage(t, pathname) {
  const { browser, origin } = await startSite(t);
  const context = await browser.newContext({ reducedMotion: "reduce" });
  t.after(() => context.close());
  await context.route("**/*", async (route) => {
    const requested = new URL(route.request().url());
    if (requested.origin === origin && [pathname, "/js/manager-loading.js"].includes(requested.pathname)) {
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
  return { page: await context.newPage(), url: origin + pathname };
}

test("the dashboard's first-paint loader and failure state use all published languages", async (t) => {
  const statuses = await readJson("./lib/dashboard-loading-copy.json");
  assert.deepEqual(Object.keys(statuses).sort(), SITE_LANGUAGES.map(({ code }) => code).sort());

  const { page, url } = await firstPaintPage(t, "/dashboard/");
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
      await page.goto(`${url}?${query}`, { waitUntil: "domcontentloaded" });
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

for (const [workspace, title, controller] of [
  ["manager", "WIFIGATE Manager", "wifigateManagerLoading"],
  ["host", "WIFIGATE HOST", "wifigateHostLoading"],
]) test(`${workspace}'s first-paint loader, readiness stages and failure state use all published languages`, async (t) => {
  const statuses = await readJson("./lib/manager-loading-copy.json");
  assert.deepEqual(Object.keys(statuses).sort(), SITE_LANGUAGES.map(({ code }) => code).sort());
  for (const [code, expected] of Object.entries(managerBuiltIn)) {
    assert.deepEqual(statuses[code], expected, code);
  }

  const { page, url } = await firstPaintPage(t, `/dashboard/${workspace}/`);
  await page.clock.install();
  for (const { code } of SITE_LANGUAGES) {
    await t.test(code, async () => {
      const strings = statuses[code];
      assert.ok(Array.isArray(strings) && strings.length === 7);
      assert.ok(strings.every((text) => typeof text === "string" && text.trim()));
      const [checking, preparing, finishing, slow, failed, reload, progress] = strings;
      const query = new URLSearchParams({ lang: code }).toString();
      await page.goto(`${url}?${query}`, { waitUntil: "domcontentloaded" });
      const loader = page.locator(`#${workspace}-loading`);
      const label = loader.locator(`#${workspace}-loading-label`);
      const retry = loader.locator(`#${workspace}-loading-retry`);
      assert.equal(await page.locator("html").getAttribute("lang"), code);
      assert.equal(await page.locator("html").getAttribute("dir"), RTL_LANGUAGES.has(code) ? "rtl" : "ltr");
      assert.equal(await loader.isVisible(), true);
      assert.equal(await page.locator(".platform-shell").isVisible(), false);
      assert.equal(await loader.locator(`#${workspace}-loading-title`).textContent(), title);
      assert.equal(await label.textContent(), checking);
      assert.equal(await retry.textContent(), reload);
      assert.equal(await loader.getByRole("progressbar", { name: progress, exact: true }).count(), 1);
      assert.equal(await label.isVisible(), true);
      assert.equal(await label.evaluate(node => getComputedStyle(node).clipPath), "none");
      assert.equal(await retry.isVisible(), true);

      const ticket = await page.evaluate(name => window[name].begin(), controller);
      for (const [stage, expected] of [[2, preparing], [3, finishing]]) {
        await page.evaluate(({ controller, ticket, stage }) => window[controller].advance(ticket, stage), { controller, ticket, stage });
        assert.equal(await label.textContent(), expected);
        assert.equal(await label.isVisible(), true);
      }
      await page.clock.fastForward(45_000);
      assert.equal(await label.textContent(), slow);
      assert.equal(await label.evaluate(node => getComputedStyle(node).clipPath), "none");
      assert.equal(await retry.isVisible(), true);
      await page.evaluate(name => window[name].fail(), controller);
      assert.equal(await label.textContent(), failed);
      assert.equal(await retry.textContent(), reload);
      assert.equal(await page.locator(".platform-shell").isVisible(), false);
    });
  }
});

test("generated platform, reservations, sales and factory pages omit the profile loader", async () => {
  for (const route of ["platform", "reservations", "sales", "factory"]) {
    const html = await readFile(new URL(`../dashboard/${route}/index.html`, import.meta.url), "utf8");
    assert.doesNotMatch(html, /\bdashboard-loading\b|\bdata-dashboard-style\b/, route);
  }
});
