import test from "node:test";
import assert from "node:assert/strict";
import { startSite, scenario } from "./platform-test-fixtures.mjs";
import { loginDestination, safeDashboardPath } from "../js/platform-model.js";

const base = "/dashboard/cloud-profitability/";
const endpoint = "/api/v1/platform/cloud-profitability";
const founder = { platformRole: "admin", admin: true, enrolled: true, verified: true, cloudProfitabilityVersion: 1 };
const row = (product, metrics = {}) => ({
  product, requests: null, serverErrors: null, peakHourlyRequests: null, costUsd: null, costBasis: "unavailable",
  revenueUsd: null, projectedMonthlyRevenueUsd: null, grossProfitUsd: null, grossMarginPct: null, ...metrics,
});
const sample = month => ({
  currency: "USD", month, partial: true, observedAt: month + "-03T01:05:00Z",
  from: month + "-01T00:00:00Z", through: month + "-03T00:00:00Z", attributionFrom: month + "-02T01:00:00Z",
  products: [
    row("manager", { requests: 6234, serverErrors: 0, peakHourlyRequests: 1345, costUsd: 42.2, costBasis: "estimate",
      projectedMonthlyRevenueUsd: 65, grossProfitUsd: 22.8, grossMarginPct: 35 }),
    row("host", { requests: 0, serverErrors: 0, peakHourlyRequests: 0, costUsd: 10.5, costBasis: "actual",
      revenueUsd: 42, grossProfitUsd: 31.5, grossMarginPct: 75 }),
    row("pay", { requests: 4, serverErrors: 1, peakHourlyRequests: 3, costUsd: 8, costBasis: "actual",
      revenueUsd: 0, grossProfitUsd: -8, grossMarginPct: 100 }),
    row("shared", { requests: 333, costUsd: 2, costBasis: "estimate" }),
    row("core"), row("factory"), row("ota"), row("shop"),
  ],
});

async function setup(t, options = {}) {
  const { origin, browser } = await startSite(t);
  const view = await scenario(browser, { ...founder, ...options });
  const { page, context } = view;
  t.after(() => context.close());
  page.setDefaultTimeout(12000);
  const requests = [];
  let answer = month => ({ json: sample(month) });
  await context.route("**/api/v1/shop/availability", route => route.fulfill({ json: { reviewsVersion: 1 } }));
  await context.route("**" + endpoint + "**", route => {
    const request = route.request();
    const month = new URL(request.url()).searchParams.get("month");
    const headers = request.headers();
    requests.push({ month, method: request.method(), auth: headers.authorization, appCheck: headers["x-firebase-appcheck"] });
    return route.fulfill(answer(month));
  });
  return { ...view, requests, node: product => page.locator('.cloud-content tr[data-product="' + product + '"]'),
    respond(response) { answer = response; },
    open: (path = base, lang = "en") => page.goto(origin + path + "?lang=" + lang),
  };
}

test("Cloud links return only founders to the scoped workspace after sign-in", () => {
  assert.equal(loginDestination(founder, base, "he"), base);
  assert.equal(loginDestination({ ...founder, platformRole: null, products: {} }, base), "/dashboard/");
  assert.equal(safeDashboardPath(base + "../"), null);
});

test("A verified founder can open the Hebrew tile and inspect financials and load without treating estimates as profit", async t => {
  const { open, page, node, requests, state, errors } = await setup(t);
  await open("/dashboard/", "he");
  const tile = page.locator("#home-founders #founder-tile-cloud-profitability");
  await tile.waitFor();
  assert.equal(await tile.innerText(), "ענן ורווחיות");
  assert.equal(requests.length, 0);
  await tile.click();
  await node("manager").waitFor();
  assert.equal(await page.locator(".founder-nav [aria-current]").textContent(), "ענן ורווחיות");
  assert.equal(await page.locator("#platform-title").innerText(), "ענן ורווחיות");
  assert.equal(await page.locator(".cloud-content tbody tr").count(), 8);
  assert.equal(await page.locator(".cloud-period option").count(), 12);
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0], { month: await page.locator(".cloud-period select").inputValue(), method: "GET",
    auth: "Bearer isolated-token", appCheck: "browser-app-check" });
  assert.match(await node("manager").innerText(), /אומדן חלקי/);
  assert.match(await node("manager").innerText(), /\$65\.00/);
  assert.equal(await node("manager").locator(".cloud-none").count(), 3);
  assert.equal(await node("host").locator(".cloud-positive").last().textContent(), "75%");
  assert.equal(await node("pay").locator(".cloud-negative").innerText(), "-$8.00");
  assert.equal(await node("pay").locator(".cloud-none").count(), 2);
  assert.equal(await page.locator(".cloud-stamp bdi").textContent(), "UTC");
  for (const width of [1366, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, String(width));
  }
  await page.locator(".cloud-modes button").last().click();
  assert.equal(await node("manager").locator("meter").getAttribute("value"), "6234");
  assert.equal(await node("host").locator(".cloud-value").first().textContent(), "0");
  assert.equal(await node("core").locator(".cloud-none").count(), 3);
  assert.equal(requests.length, 1);
  Object.assign(state, { platformRole: null, admin: false });
  await page.evaluate(() => window.fixtureChangeUser("other-member"));
  await page.locator(".cloud-content").waitFor({ state: "detached" });
  assert.equal(await page.locator(".founder-nav").count(), 0);
  assert.deepEqual(errors, []);
});

test("Selecting a UTC month, empty reports, failed refresh and unavailable service clear all prior values", async t => {
  const { open, page, requests, respond, node, errors } = await setup(t);
  await open();
  await node("manager").waitFor();
  const current = requests[0].month;
  assert.equal(await page.locator("#platform-title").innerText(), "Cloud & Profitability");
  respond(month => ({ json: { ...sample(month), products: [row("pay")], observedAt: null, through: null } }));
  await page.locator(".cloud-period select").selectOption({ index: 11 });
  await page.getByText("No data for this month yet.").waitFor();
  assert.notEqual(current, requests[1].month);
  assert.equal(await page.locator(".cloud-content table").count(), 0);
  const refresh = page.locator(".cloud-picker button");
  respond(month => ({ json: { ...sample(month), attributionFrom: null } }));
  await refresh.click();
  await page.getByText(/No shared-service breakdown/).waitFor();
  assert.equal(requests[2].month, requests[1].month);
  respond(() => ({ status: 503, json: { error: { code: "UNAVAILABLE" } } }));
  await refresh.click();
  await page.getByText(/The report is unavailable/).waitFor();
  assert.equal(await page.locator(".cloud-content table").count(), 0);
  respond(() => ({ status: 403, json: { error: { code: "ACCESS_DENIED" } } }));
  await refresh.click();
  await page.getByText(/Cloud data access denied/).waitFor();
  assert.equal(await page.locator(".cloud-content table").count(), 0);
  assert.deepEqual(errors, []);
});

test("An old API hides links and a direct URL cannot fetch without MFA, role and capability", async t => {
  const { open, page, state, requests } = await setup(t, { cloudProfitabilityVersion: undefined });
  await open("/dashboard/");
  await page.locator("#founder-tile-platform").waitFor();
  assert.equal(await page.locator("#founder-tile-cloud-profitability").count(), 0);
  await open("/dashboard/reviews/");
  await page.locator(".founder-nav").waitFor();
  assert.equal(await page.locator('[data-founder-nav="cloud-profitability"]').count(), 0);
  await open();
  await page.getByText("Cloud reporting is not available yet.").waitFor();
  Object.assign(state, { verified: false, cloudProfitabilityVersion: 1 });
  await open();
  await page.locator("#platform-security").waitFor();
  Object.assign(state, { verified: true, admin: false, platformRole: null });
  await open();
  await page.getByText("This page is for WIFIGATE Founders only.").waitFor();
  assert.equal(await page.locator(".cloud-admin,.founder-nav").count(), 0);
  assert.deepEqual(requests, []);
});
