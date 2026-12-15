import assert from "node:assert/strict";
import test from "node:test";
import { scenario, startSite, waitForDashboardStartup } from "./platform-test-fixtures.mjs";

const visibleProductIds = (page) => page.locator("#product-switcher [data-product-option]")
  .evaluateAll((options) => options.map((option) => option.dataset.productOption));

test("a pending-only Host account can use the profile link in an empty product menu", async (t) => {
  const { browser, origin } = await startSite(t);
  const { page, context, errors } = await scenario(browser, {
    host: "pending",
    hostRole: null,
    invited: true,
    manager: "no-plan",
    pay: "no-plan",
    mobile: true,
  });
  t.after(() => context.close());
  await page.goto(origin + "/dashboard/host/?lang=he");
  await waitForDashboardStartup(page);
  await page.locator(".join-card").waitFor();

  const switcher = page.locator("#product-switcher-button");
  await switcher.press("ArrowDown");
  assert.equal(await switcher.getAttribute("aria-expanded"), "true");
  assert.deepEqual(await visibleProductIds(page), []);
  const profile = page.locator("#product-switcher .product-switcher__all");
  assert.equal(await profile.getAttribute("href"), "/dashboard/?lang=he");
  assert.equal(await profile.evaluate((link) => link === document.activeElement), true);
  await page.keyboard.press("Escape");
  assert.equal(await switcher.getAttribute("aria-expanded"), "false");
  assert.equal(await switcher.evaluate((button) => button === document.activeElement), true);
  assert.deepEqual(errors, []);
});

test("the Host product menu reflects fresh access without opening an unavailable Pay workspace", async (t) => {
  const { browser, origin } = await startSite(t);
  const { page, context, errors, state } = await scenario(browser, {
    host: "active",
    hostRole: "user",
    manager: "no-plan",
    pay: "no-plan",
    enrolled: true,
    verified: true,
  });
  t.after(() => context.close());
  await page.goto(origin + "/dashboard/host/");
  await waitForDashboardStartup(page);

  const switcher = page.locator("#product-switcher-button");
  await switcher.click();
  assert.deepEqual(await visibleProductIds(page), ["host"]);
  assert.equal(await page.locator('[data-product-option="host"]').getAttribute("aria-selected"), "true");
  const [access] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === "/api/v1/platform/me"),
    page.evaluate(() => window.dispatchEvent(new Event("focus"))),
  ]);
  await access.finished();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await switcher.getAttribute("aria-expanded"), "true");
  assert.equal(await page.locator("#product-switcher-list").evaluate(list => list === document.activeElement), true);
  await page.keyboard.press("Escape");

  state.manager = "active";
  state.pay = "active";
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  const manager = page.locator('[data-product-option="manager"]');
  await manager.waitFor({ state: "attached" });
  await switcher.click();
  assert.deepEqual(await visibleProductIds(page), ["manager", "pay", "host"]);

  const pay = page.locator('[data-product-option="pay"]');
  assert.equal(await pay.getAttribute("aria-disabled"), "true");
  assert.equal(await pay.getAttribute("data-product-state"), "unavailable");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.locator("#product-switcher-list").getAttribute("aria-activedescendant"), "product-option-pay");
  await page.keyboard.press("Enter");
  assert.equal(await switcher.getAttribute("aria-expanded"), "true");
  assert.equal(new URL(page.url()).pathname, "/dashboard/host/");

  state.manager = "blocked";
  state.pay = "no-plan";
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await manager.waitFor({ state: "detached" });
  assert.equal(await switcher.getAttribute("aria-expanded"), "false");
  await switcher.click();
  assert.deepEqual(await visibleProductIds(page), ["host"]);
  assert.deepEqual(errors, []);
});
