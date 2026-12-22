import test from "node:test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

test("the dashboard uses the Manager illustrations in the shared blue palette and waits at least seven seconds", async t => {
  const { origin, browser } = await startSite(t);
  const { context, page, errors } = await scenario(browser, { admin: true, enrolled: true, verified: true, manager: "active", viewport: { width: 390, height: 844 } });
  t.after(() => context.close());
  await page.addInitScript(() => {
    let firstPaint;
    const observer = new MutationObserver(() => {
      if (document.getElementById("dashboard-loading-retry") && firstPaint === undefined) firstPaint = performance.now();
      if (firstPaint !== undefined && !document.documentElement.hasAttribute("data-dashboard-loading")) {
        window.loaderDuration = performance.now() - firstPaint;
        observer.disconnect();
      }
    });
    observer.observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-dashboard-loading"] });
  });
  await page.goto(origin + "/dashboard/?lang=he", { waitUntil: "commit" });
  const loader = page.locator("#dashboard-loading"), shell = page.locator(".platform-shell");
  await loader.waitFor({ state: "visible" });
  await page.waitForFunction(() => document.getElementById("dashboard-loading-progress")?.value === 4);
  assert.equal(await shell.evaluate(node => node.inert), true);
  assert.equal(await page.locator(".platform-admin-tools").isVisible(), false);
  assert.equal(await loader.locator("strong").textContent(), "לוח הבקרה");
  const panorama = await loader.locator(".dashboard-loading__panel").evaluate(panel => {
    const art = getComputedStyle(panel, "::after");
    return {
      logo: getComputedStyle(panel, "::before").backgroundImage,
      image: art.backgroundImage,
      filter: art.filter,
      overflow: panel.scrollWidth > panel.clientWidth,
    };
  });
  assert.match(panorama.logo, /wifigate-horizontal-logo\.webp/);
  assert.match(panorama.image, /dashboard\/welcome\.svg"/);
  assert.equal(panorama.filter, "none");
  assert.equal(panorama.overflow, false);

  const animation = await loader.locator(".dashboard-loading__art").evaluate(async art => {
    const stations = art.querySelectorAll(".dashboard-loading__stations svg");
    const signal = art.querySelector(".dashboard-loading__signal circle");
    const gate = art.querySelector(".dashboard-loading__gate-leaf");
    const barrier = art.querySelector(".dashboard-loading__barrier-arm");
    const animations = art.getAnimations({ subtree: true });
    for (const item of animations) item.pause();
    await Promise.all(animations.map(item => item.ready));
    const center = element => {
      const { x, width } = element.getBoundingClientRect();
      return x + width / 2;
    };
    const sample = fraction => {
      for (const item of animations) item.currentTime = fraction * item.effect.getTiming().duration;
      return {
        signal: center(signal),
        gate: new DOMMatrixReadOnly(getComputedStyle(gate).transform).a,
        barrier: new DOMMatrixReadOnly(getComputedStyle(barrier).transform).b,
      };
    };
    const atGate = sample(.125), atBarrier = sample(.375), open = sample(.48);
    return {
      atGate, atBarrier, open,
      gateCenter: center(stations[0]),
      barrierCenter: center(stations[1]),
      track: getComputedStyle(document.getElementById("dashboard-loading-progress")).backgroundColor,
      fill: getComputedStyle(document.getElementById("dashboard-loading-progress")).accentColor,
      stationColor: getComputedStyle(stations[0]).color,
    };
  });
  assert.equal(animation.track, "rgb(232, 239, 249)");
  assert.equal(animation.fill, "rgb(20, 107, 255)");
  assert.equal(animation.stationColor, "rgb(238, 246, 255)");
  assert.ok(Math.abs(animation.atGate.signal - animation.gateCenter) < 1);
  assert.ok(Math.abs(animation.atBarrier.signal - animation.barrierCenter) < 1);
  assert.equal(animation.atGate.gate, 1);
  assert.ok(Math.abs(animation.atBarrier.barrier) < .001);
  assert.ok(animation.open.gate < .4);
  assert.ok(animation.open.barrier < -.5);
  if (process.env.DASHBOARD_LOADING_SCREENSHOTS) {
    await mkdir(process.env.DASHBOARD_LOADING_SCREENSHOTS, { recursive: true });
    await page.screenshot({ path: `${process.env.DASHBOARD_LOADING_SCREENSHOTS}/dashboard-loading-he.png` });
  }

  await loader.waitFor({ state: "hidden", timeout: 12_000 });
  assert.ok(await page.evaluate(() => window.loaderDuration) >= 7000);
  assert.equal(await shell.isVisible(), true);
  assert.equal(await shell.evaluate(node => node.inert), false);
  assert.equal(await page.evaluate(() => document.fonts.status), "loaded");
  assert.deepEqual(errors, []);
});

test("the dashboard remains hidden after seven seconds if account access is still loading", async t => {
  const { origin, browser } = await startSite(t);
  const { context, page } = await scenario(browser, { manager: "active" });
  let release;
  const holdIdentity = new Promise(resolve => { release = resolve; });
  t.after(() => { release(); return context.close(); });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await context.route("**/api/v1/platform/me", async route => { await holdIdentity; await route.fallback(); });
  await page.goto(origin + "/dashboard/?lang=ar", { waitUntil: "commit" });
  const loader = page.locator("#dashboard-loading"), shell = page.locator(".platform-shell");
  await loader.waitFor({ state: "visible" });
  const afterDeadline = await page.evaluate(() => performance.now() + 7050);
  await page.waitForFunction(deadline => performance.now() >= deadline, afterDeadline);
  assert.equal(await loader.isVisible(), true);
  assert.equal(await shell.evaluate(node => node.inert), true);
  assert.equal(await loader.locator(".dashboard-loading__art").evaluate(node => node.getAnimations({ subtree: true }).length), 0);
  const still = await loader.locator(".dashboard-loading__panel").evaluate(panel => getComputedStyle(panel, "::after").backgroundImage);
  assert.match(still, /welcome\.svg\?motion=off#still/);
  release();
  await loader.waitFor({ state: "hidden" });
  assert.equal(await shell.isVisible(), true);
});

test("dashboard access failures and signed-out redirects stay actionable during startup", async t => {
  const { origin, browser } = await startSite(t);
  const retry = await scenario(browser, { manager: "active", unavailable: true });
  t.after(() => retry.context.close());
  await retry.page.goto(origin + "/dashboard/?lang=he");
  await retry.page.locator("#platform-retry").waitFor({ timeout: 6500 });
  assert.equal(await retry.page.locator("#dashboard-loading").isVisible(), false);
  retry.state.unavailable = false;
  await retry.page.locator("#platform-retry").click();
  await retry.page.locator(".product-tile").first().waitFor({ timeout: 6500 });

  const signedOut = await scenario(browser, { signedIn: false });
  t.after(() => signedOut.context.close());
  await signedOut.page.goto(origin + "/dashboard/?lang=ar", { waitUntil: "commit" });
  await signedOut.page.waitForURL(url => url.pathname === "/ar/login/", { timeout: 6500 });
  assert.equal(new URL(signedOut.page.url()).searchParams.get("next"), "/dashboard/?lang=ar");
});
