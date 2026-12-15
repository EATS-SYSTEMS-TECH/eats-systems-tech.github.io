import test from "node:test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

const hold = () => { let release; const promise = new Promise(resolve => { release = resolve; }); return { promise, release }; };
const profile = { role: "user", personalRole: "user", account: { id: "fixture-account" }, organizations: [] };

test("the first connection popup waits for cold styles instead of opening unstyled above the page loader", async t => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { manager: "active" });
  const css = hold(), requested = hold(), bundle = hold();
  t.after(() => { css.release(); bundle.release(); return context.close(); });
  await context.route("**/js/platform-dashboard.bundle.js?*", async route => { await bundle.promise; await route.continue(); });
  await context.route("**/css/manager-dashboard.css?*", async route => { requested.release(); await css.promise; await route.continue(); });
  await page.goto(origin + "/dashboard/manager/?lang=he", { waitUntil: "commit" });
  await requested.promise;
  await page.locator("#manager-loading").waitFor({ state: "visible" });
  await page.evaluate(async () => {
    const { createManagerConnectionDialog } = await import("/js/manager-connection-dialog.js");
    window.earlyPopup = createManagerConnectionDialog({ language: "he" });
    window.earlyPopup.open({ systemName: "Fixture gate", gate: "synthetic" });
  });
  const popup = page.locator(".manager-connection-dialog");
  assert.equal(await popup.isVisible(), false, "no first-use unstyled modal above the progress bar");
  assert.equal(await popup.evaluate(node => node.matches(":modal")), false);
  assert.equal(await page.locator("#manager-loading").isVisible(), true);
  css.release();
  await popup.waitFor({ state: "visible" });
  assert.equal(await popup.evaluate(node => node.matches(":modal")), true);
  assert.equal(await page.evaluate(() => document.fonts.status), "loaded");
  assert.notEqual(await popup.evaluate(node => getComputedStyle(node).borderRadius), "0px");
  await page.evaluate(() => window.earlyPopup.close());
});

test("Manager stays behind a first-paint progress bar until its bundle, identity and initial data are ready", async t => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"]) for (const width of [390, 1440]) await t.test(`${language} ${width}px`, async t => {
    const { page, context, errors } = await scenario(browser, { manager: "active", enrolled: true, verified: true, viewport: { width, height: 900 } });
    t.after(() => context.close());
    const bundle = hold(), identity = hold(), inventory = hold(), reachedIdentity = hold(), reachedInventory = hold();
    t.after(() => { bundle.release(); identity.release(); inventory.release(); });
    await context.route("**/js/platform-dashboard.bundle.js?*", async route => { await bundle.promise; await route.continue(); });
    await context.route("**/api/v1/manager/**", async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/me")) { reachedIdentity.release(); await identity.promise; return route.fulfill({ json: profile }); }
      if (path.includes("/systems")) { reachedInventory.release(); await inventory.promise; }
      return route.fulfill({ json: { items: [], nextCursor: null } });
    });
    await page.goto(`${origin}/dashboard/manager/?lang=${language}`, { waitUntil: "commit" });
    const loader = page.locator("#manager-loading"), shell = page.locator(".platform-shell"), progress = page.locator("#manager-loading-progress");
    await loader.waitFor({ state: "visible" });
    assert.equal(await shell.isVisible(), false, "HTML alone conceals the incomplete shell");
    assert.equal(await shell.evaluate(node => node.inert), true);
    assert.equal(await page.locator("html").getAttribute("dir"), language === "he" ? "rtl" : "ltr");
    const bar = await progress.boundingBox();
    assert.ok(bar && bar.width >= (width < 500 ? 300 : 560) && bar.height >= 18);
    assert.ok(bar.x >= 0 && bar.x + bar.width <= width);
    assert.equal(await progress.evaluate(node => getComputedStyle(node).direction), language === "he" ? "rtl" : "ltr");
    bundle.release();
    await reachedIdentity.promise;
    assert.equal(await loader.isVisible(), true);
    assert.equal(await progress.getAttribute("value"), "2");
    const signalLane = loader.locator(".manager-loading__signal-lane");
    const lane = await signalLane.boundingBox();
    assert.ok(lane && Math.abs(lane.width - bar.width / 2) < 1);
    assert.equal(Math.round(lane.x), Math.round(language === "he" ? bar.x + bar.width / 2 : bar.x));
    const runner = signalLane.locator(".manager-loading__signal-runner");
    const moving = await runner.evaluate(async (node) => {
      const animation = node.getAnimations()[0];
      if (!animation) return null;
      animation.pause();
      await animation.ready;
      animation.currentTime = 450;
      const first = node.getBoundingClientRect().x;
      animation.currentTime = 1050;
      const second = node.getBoundingClientRect().x;
      animation.play();
      return { first, second };
    });
    assert.ok(moving && (language === "he" ? moving.first > moving.second : moving.first < moving.second));
    assert.equal(await progress.getAttribute("value"), "2", "decoration cannot advance the loading stage");
    identity.release();
    await reachedInventory.promise;
    assert.equal(await page.locator(".manager-shell").count(), 1, "workspace construction has started");
    assert.equal(await shell.isVisible(), false, "a half-built workspace is never exposed");
    if (process.env.MANAGER_LOADING_SCREENSHOTS) {
      await mkdir(process.env.MANAGER_LOADING_SCREENSHOTS, { recursive: true });
      await page.screenshot({ path: `${process.env.MANAGER_LOADING_SCREENSHOTS}/loading-${language}-${width}.png` });
    }
    inventory.release();
    await loader.waitFor({ state: "hidden" });
    assert.equal(await shell.isVisible(), true);
    assert.equal(await shell.evaluate(node => node.inert), false);
    assert.equal(await shell.getAttribute("aria-busy"), "false");
    assert.equal(await progress.getAttribute("value"), "4");
    assert.equal(await page.evaluate(() => document.fonts.status), "loaded");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    if (process.env.MANAGER_LOADING_SCREENSHOTS)
      await page.screenshot({ path: `${process.env.MANAGER_LOADING_SCREENSHOTS}/ready-${language}-${width}.png` });
  });
});

test("Manager renders an actionable access error and can retry without exposing an intermediate shell", async t => {
  const { origin, browser } = await startSite(t);
  const { page, context, state } = await scenario(browser, { manager: "active", unavailable: true });
  t.after(() => context.close());
  await page.goto(origin + "/dashboard/manager/?lang=he");
  await page.locator("#manager-loading").waitFor({ state: "hidden" });
  assert.equal(await page.locator('#platform-status[data-state="error"]').isVisible(), true);
  assert.equal(await page.locator("#platform-retry").isVisible(), true);
  assert.notEqual(await page.locator("#manager-loading-progress").getAttribute("value"), "4");
  state.unavailable = false;
  await context.route("**/api/v1/manager/**", route => route.fulfill({ json: new URL(route.request().url()).pathname.endsWith("/me") ? profile : { items: [], nextCursor: null } }));
  await page.locator("#platform-retry").click();
  await page.locator(".manager-shell").waitFor({ state: "visible" });
  assert.equal(await page.locator("#manager-loading").isVisible(), false);
});

test("the decorative signal respects system and site motion preferences", async t => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { manager: "active" });
  const bundle = hold();
  t.after(() => { bundle.release(); return context.close(); });
  await context.route("**/js/platform-dashboard.bundle.js?*", async route => {
    await bundle.promise;
    await route.continue();
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin + "/dashboard/manager/?lang=he", { waitUntil: "commit" });
  const runner = page.locator(".manager-loading__signal-runner");
  assert.equal(await runner.evaluate(node => node.getAnimations().length), 0);
  assert.equal(await page.locator("#manager-loading-progress").isVisible(), true);
  await page.evaluate(() => document.documentElement.classList.add("a11y-reduced-motion"));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.equal(await runner.evaluate(node => node.getAnimations().length), 0);
});

test("a failed dashboard stylesheet keeps the unfinished Manager hidden and offers reload", async t => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { manager: "active" });
  t.after(() => context.close());
  await context.route("**/css/manager-dashboard.css?*", route => route.abort("failed"));
  await page.goto(origin + "/dashboard/manager/?lang=he");
  await page.getByText("לא ניתן להשלים את טעינת התצוגה. נסו לטעון מחדש.", { exact: true }).waitFor();
  assert.equal(await page.locator(".platform-shell").isVisible(), false);
  assert.equal(await page.locator("#manager-loading a").isVisible(), true);
});

test("Manager waits for its fonts before revealing the styled workspace", async t => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { manager: "active" });
  t.after(() => context.close());
  const font = hold(), requested = hold();
  t.after(() => font.release());
  await context.route("**/assets/fonts/*.woff2", async route => { requested.release(); await font.promise; await route.continue(); });
  await context.route("**/api/v1/manager/**", route => route.fulfill({ json: new URL(route.request().url()).pathname.endsWith("/me") ? profile : { items: [], nextCursor: null } }));
  await page.goto(origin + "/dashboard/manager/?lang=he", { waitUntil: "domcontentloaded" });
  await requested.promise;
  await page.waitForFunction(() => document.querySelector('#manager-loading-progress').value === 3);
  assert.equal(await page.locator(".platform-shell").isVisible(), false);
  assert.equal(await page.locator("#manager-loading").isVisible(), true);
  font.release();
  await page.locator("#manager-loading").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.fonts.status), "loaded");
  assert.equal(await page.locator(".platform-shell").isVisible(), true);
});

test("the inline progress surface paints even while the dashboard stylesheet is still downloading", async t => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { manager: "active" });
  t.after(() => context.close());
  const css = hold(), requested = hold();
  t.after(() => css.release());
  await context.route("**/css/manager-dashboard.css?*", async route => { requested.release(); await css.promise; await route.continue(); });
  await context.route("**/api/v1/manager/**", route => route.fulfill({ json: new URL(route.request().url()).pathname.endsWith("/me") ? profile : { items: [], nextCursor: null } }));
  await page.goto(origin + "/dashboard/manager/?lang=he", { waitUntil: "commit" });
  await requested.promise;
  await page.locator("#manager-loading").waitFor({ state: "visible" });
  assert.equal(await page.locator(".platform-shell").isVisible(), false);
  assert.equal(await page.locator("#manager-loading-progress").isVisible(), true);
  assert.equal(await page.locator('link[data-manager-style][href*="manager-dashboard.css"]').getAttribute("media"), "print");
  if (process.env.MANAGER_LOADING_SCREENSHOTS)
    await page.screenshot({ path: `${process.env.MANAGER_LOADING_SCREENSHOTS}/waiting-for-css-he.png` });
  css.release();
  await page.locator("#manager-loading").waitFor({ state: "hidden" });
  assert.equal(await page.locator('link[data-manager-style][href*="manager-dashboard.css"]').getAttribute("media"), "all");
  assert.equal(await page.locator(".platform-shell").isVisible(), true);
});
