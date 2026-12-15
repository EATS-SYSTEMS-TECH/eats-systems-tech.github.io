import test from "node:test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

const hold = () => { let release; const promise = new Promise(resolve => { release = resolve; }); return { promise, release }; };
const profile = { role: "user", personalRole: "user", account: { id: "fixture-account" }, organizations: [] };

function sampleSweep(art, phases, resume = true) {
  return art.evaluate(async (node, { phases, resume }) => {
    const runner = node.querySelector(".manager-loading__signal-runner");
    const gate = node.querySelector(".manager-loading__gate-leaf");
    const barrier = node.querySelector(".manager-loading__barrier-arm");
    const stations = [...node.querySelectorAll(".manager-loading__stations svg")];
    const animations = node.getAnimations({ subtree: true });
    const center = element => {
      const bounds = element.getBoundingClientRect();
      return bounds.x + bounds.width / 2;
    };
    for (const animation of animations) animation.pause();
    await Promise.all(animations.map(animation => animation.ready));
    const samples = phases.map(phase => {
      for (const animation of animations) animation.currentTime = phase * animation.effect.getTiming().duration;
      return {
        signal: center(runner.querySelector("circle")),
        stations: stations.map(center),
        gate: new DOMMatrixReadOnly(getComputedStyle(gate).transform).a,
        barrier: new DOMMatrixReadOnly(getComputedStyle(barrier).transform).b,
        building: new DOMMatrixReadOnly(getComputedStyle(stations[2]).transform).f,
        display: new DOMMatrixReadOnly(getComputedStyle(stations[3]).transform).f,
        screenLines: new DOMMatrixReadOnly(getComputedStyle(node.querySelector(".manager-loading__screen-lines")).transform).a,
        windows: Number(getComputedStyle(node.querySelector(".manager-loading__windows")).opacity),
        screen: Number(getComputedStyle(node.querySelector(".manager-loading__screen-light")).fillOpacity),
      };
    });
    if (resume) for (const animation of animations) animation.play();
    return samples;
  }, { phases, resume });
}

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
    assert.equal(await progress.getAttribute("value"), "1");
    const art = loader.locator(".manager-loading__art");
    const [atGate, afterGate, atBarrier, afterBarrier, atBuilding, afterBuilding, atScreen, afterScreen] =
      await sampleSweep(art, [.125, .28, .375, .55, .625, .74, .875, .94]);
    assert.ok(Math.abs(atGate.signal - atGate.stations[0]) < 1, "the signal reaches the gate at its opening cue");
    assert.ok(Math.abs(atBarrier.signal - atBarrier.stations[1]) < 1, "the signal reaches the barrier at its opening cue");
    assert.ok(Math.abs(atBuilding.signal - atBuilding.stations[2]) < 1, "the signal reaches the building at its lift cue");
    assert.ok(Math.abs(atScreen.signal - atScreen.stations[3]) < 1, "the signal reaches the monitor at its lift cue");
    assert.equal(atGate.gate, 1);
    assert.ok(afterGate.gate < .4);
    assert.ok(Math.abs(atBarrier.barrier) < .001);
    assert.ok(afterBarrier.barrier < -.6);
    assert.ok(Math.abs(atBuilding.building) < .001);
    assert.ok(afterBuilding.building <= -3.5);
    assert.equal(atBuilding.windows, .55);
    assert.equal(afterBuilding.windows, 1);
    assert.ok(Math.abs(atScreen.display) < .001);
    assert.ok(afterScreen.display <= -3.5);
    assert.ok(Math.abs(atScreen.screenLines - 1) < .001);
    assert.ok(afterScreen.screenLines < .9);
    assert.ok(atScreen.screen < .001);
    assert.equal(afterScreen.screen, 1);
    assert.equal(await progress.getAttribute("value"), "1", "the four reactions work without advancing data progress");
    bundle.release();
    await reachedIdentity.promise;
    assert.equal(await loader.isVisible(), true);
    assert.equal(await progress.getAttribute("value"), "2");
    assert.equal(await art.evaluate(node => getComputedStyle(node).getPropertyValue("--stage-width").trim()), "50%");
    identity.release();
    await reachedInventory.promise;
    assert.equal(await page.locator(".manager-shell").count(), 1, "workspace construction has started");
    assert.equal(await shell.isVisible(), false, "a half-built workspace is never exposed");
    if (process.env.MANAGER_LOADING_SCREENSHOTS) {
      await mkdir(process.env.MANAGER_LOADING_SCREENSHOTS, { recursive: true });
      await sampleSweep(art, [.48], false);
      await page.screenshot({ path: `${process.env.MANAGER_LOADING_SCREENSHOTS}/loading-${language}-${width}.png` });
      if (language === "he" && width === 1440) {
        await sampleSweep(art, [.74], false);
        await page.screenshot({ path: `${process.env.MANAGER_LOADING_SCREENSHOTS}/loading-building-he.png` });
        await sampleSweep(art, [.94], false);
        await page.screenshot({ path: `${process.env.MANAGER_LOADING_SCREENSHOTS}/loading-display-he.png` });
      }
    }
    await art.evaluate(node => { for (const animation of node.getAnimations({ subtree: true })) animation.finish(); });
    inventory.release();
    await page.waitForFunction(() => document.querySelector("#manager-loading-progress").value === 4);
    assert.equal(await art.locator(".manager-loading__signal-runner").evaluate(node => node.getAnimations()[0].playState), "running");
    await loader.waitFor({ state: "hidden" });
    assert.ok(await page.evaluate(() => performance.now()) >= 7000, "a successful initial load is visible for at least seven seconds");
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

test("Manager's seven-second startup deadline does not restart after sign-in", async t => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, { manager: "active" });
  const bundle = hold();
  t.after(() => { bundle.release(); return context.close(); });
  await context.route("**/js/platform-dashboard.bundle.js?*", async route => { await bundle.promise; await route.continue(); });
  await page.goto(origin + "/dashboard/manager/?lang=he", { waitUntil: "commit" });
  const loader = page.locator("#manager-loading");
  await loader.waitFor({ state: "visible" });
  await page.evaluate(() => window.wifigateManagerLoading.whenStyled());
  await page.waitForFunction(() => performance.now() >= 4000);
  await page.evaluate(() => {
    const loading = window.wifigateManagerLoading;
    window.revealTime = loading.finish(loading.begin()).then(() => performance.now());
  });
  const art = loader.locator(".manager-loading__art");
  const [atScreen, afterScreen] = await sampleSweep(art, [.875, .94]);
  assert.ok(Math.abs(atScreen.signal - atScreen.stations[3]) < 1);
  assert.ok(atScreen.screen < .001);
  assert.equal(afterScreen.screen, 1);
  assert.equal(await loader.isVisible(), true);
  assert.equal(await page.locator(".platform-shell").evaluate(node => node.inert), true);
  await loader.waitFor({ state: "hidden", timeout: 6000 });
  assert.ok(await page.evaluate(() => window.revealTime) >= 7000);
  assert.equal(await loader.isVisible(), false);
  assert.equal(await page.locator(".platform-shell").evaluate(node => node.inert), false);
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
  const art = page.locator(".manager-loading__art");
  assert.equal(await art.evaluate(node => node.getAnimations({ subtree: true }).length), 0);
  assert.equal(await page.locator("#manager-loading-progress").isVisible(), true);
  await page.evaluate(() => document.documentElement.classList.add("a11y-reduced-motion"));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.equal(await art.evaluate(node => node.getAnimations({ subtree: true }).length), 0);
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
