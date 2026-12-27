import test from "node:test";
import assert from "node:assert/strict";
import { startSite, scenario } from "./platform-test-fixtures.mjs";
import { loginDestination, safeDashboardPath } from "../js/platform-model.js";
import { forecast, forecastDefaults } from "../js/cloud-forecast-model.js";

const base = "/dashboard/cloud-profitability/";
const endpoint = "/api/v1/platform/cloud-profitability";
const founder = { platformRole: "admin", admin: true, enrolled: true, verified: true, cloudProfitabilityVersion: 1 };

test("Scenario preserves pricing, progressive brackets, minimums, request cost and distinct annual cash", () => {
  const run = changes => forecast({ ...forecastDefaults, ...changes });
  const base = run({});
  assert.deepEqual([base.managerUsd, base.hostUsd, base.payIls, base.requests], [1900, 263, 500, 86400000]);
  assert.deepEqual([base.revenue, base.fees, base.redis, base.shared, base.ceiling, base.managerRemaining, base.remaining]
    .map(n => n.toFixed(2)), ["2305.86", "99.36", "35.28", "25.89", "691.76", "435.36", "531.23"]);
  assert.equal(base.profit, null);
  assert.equal(base.grossMargin, null);
  assert.equal(run({ extra: 0 }).profit, base.revenue - base.modeledCost);
  assert.equal(run({ extra: 100 }).profit.toFixed(2), "2045.33");
  assert.equal(run({ extra: 9999 }).grossMargin < 0, true);
  assert.deepEqual([0, 1, 14, 15, 49, 50, 500].map(host => run({ host }).hostUsd), [6, 6, 84, 89, 259, 263, 2063]);
  const minimum = run({ manager: 0, host: 0, pay: 0, fx: 4 });
  assert.deepEqual([minimum.revenue, minimum.payIls, minimum.requests], [12.8, 19.6, 0]);
  assert.equal(minimum.remaining < 0, true);
  const duo = run({ dual: 100 });
  assert.equal(duo.fees, 2 * base.fees);
  assert.equal(duo.revenue, base.revenue);
  assert.equal(run({ plan: "monthly" }).managerUsd, 2490);
  const annual = run({ plan: "annual" });
  assert.equal(annual.prepaid, 24000);
  assert.equal(annual.managerUsd, 2000);
  assert.equal(annual.revenue, base.revenue + 100);
  for (const invalid of [{ plan: "unknown" }, { manager: 1.5 }, { host: 501 }, { pay: -1 }, { fx: 0 },
    { extra: NaN }, { extra: -1 }, { plan: "annual", annual: 0 }, { plan: "monthly", monthly: 1.005 }]) {
    assert.equal(run(invalid), null);
  }
});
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
  assert.equal(await tile.locator("strong").innerText(), "ענן ורווחיות");
  assert.equal(await tile.evaluate(node => node.closest(".founder-topic").dataset.topic), "management");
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

test("A founder compares client-only monthly and annual prices and resets inputs without changing the report", async t => {
  const { page, open, node, requests, errors, state } = await setup(t);
  await open();
  await node("manager").waitFor();
  const price = key => page.locator('[data-forecast="' + key + '"]').innerText();
  const input = name => page.locator('.cloud-forecast input[name="' + name + '"]');
  const show = page.getByRole("button", { name: "Profitability calculator" });
  await show.click();
  assert.equal(await price("manager"), "$1,900.00");
  assert.equal(await price("total"), "$2,305.86");
  assert.equal(await price("total-left"), "$531.23");
  assert.match(await page.locator(".forecast-summary").innerText(), /remaining costs/);
  await input("extra").fill("100");
  assert.match(await page.locator(".forecast-summary").innerText(), /\$2,045\.33 · 88\.7%/);
  await page.getByRole("radio", { name: "Monthly scenario" }).check();
  assert.equal(await price("manager"), "$2,490.00");
  await input("monthly").fill("3.00");
  assert.equal(await price("manager"), "$3,000.00");
  await page.getByRole("radio", { name: "Annual prepayment scenario" }).check();
  assert.equal(await price("prepaid"), "$24,000.00");
  assert.equal(await price("manager"), "$2,000.00");
  await input("annual").fill("18");
  assert.equal(await price("prepaid"), "$18,000.00");
  assert.equal(await price("total"), "$1,905.86");
  assert.match(await page.locator(".forecast-comparison").innerText(), /-\$400\.00/);
  await input("fx").fill("0");
  assert.equal(await page.locator(".forecast-numbers").isVisible(), false);
  assert.equal(await input("fx").getAttribute("aria-invalid"), "true");
  await input("fx").fill("4");
  await page.getByRole("button", { name: "Monthly report" }).click();
  assert.match(await node("manager").innerText(), /\$65\.00/);
  await show.click();
  assert.equal(await price("total"), "$1,888.00");
  await page.getByRole("button", { name: "Reset scenario" }).click();
  assert.equal(await input("extra").inputValue(), "");
  assert.equal(await price("manager"), "$1,900.00");
  assert.equal(await page.locator(".forecast-prepaid").isVisible(), false);
  assert.equal(requests.length, 1);
  Object.assign(state, { platformRole: null, admin: false });
  await page.evaluate(() => window.fixtureChangeUser("other-member"));
  await page.locator(".cloud-forecast").waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
});

test("Provisional ILS costs are separate from USD estimates, revenue and gross profit on RTL mobile", async t => {
  const { page, open, respond, node, errors } = await setup(t);
  respond(month => ({ json: {
    ...sample(month), billing: { source: "google-cloud", currency: "ILS", partial: true, netCost: 3.555, asOf: month + "-02T01:00:00Z" },
    products: [
      row("manager", { costBasis: "estimate", costUsd: 0.0013, billedCloudCost: 4, revenueUsd: 32, grossProfitUsd: 31.9987 }),
      row("shared", { billedCloudCost: -0.445 }),
    ],
  } }));
  await open(base, "he");
  await node("manager").waitFor();
  assert.match(await page.locator(".cloud-billing").innerText(), /₪3\.555 ILS/);
  assert.match(await node("manager").innerText(), /\$0\.0013/);
  assert.match(await node("manager").innerText(), /\$32\.00/);
  assert.match(await node("manager").innerText(), /₪4\.00/);
  assert.equal(await node("manager").locator(".cloud-none").count(), 3);
  assert.match(await node("shared").innerText(), /-₪0\.445/);
  const fits = async () => {
    for (const width of [1366, 820, 390, 320]) {
      await page.setViewportSize({ width, height: 850 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, String(width));
    }
  };
  await fits();
  const refresh = page.locator(".cloud-picker button");
  respond(month => ({ json: {
    ...sample(month), billing: { source: "google-cloud", currency: "USD", partial: true, netCost: 0, asOf: month + "-02T01:00:00Z" },
    products: [row("shop", { billedCloudCost: 0 })],
  } }));
  await refresh.click();
  await node("shop").waitFor();
  assert.match(await page.locator(".cloud-billing").innerText(), /\$0\.00 USD/);
  assert.equal(await node("shop").locator(".cloud-none").count(), 5);
  respond(month => ({ json: {
    ...sample(month), billing: { source: "google-cloud", currency: "invalid", partial: true, netCost: 2, asOf: month + "-02T01:00:00Z" },
  } }));
  await refresh.click();
  await node("manager").waitFor();
  assert.equal(await page.locator(".cloud-billing").count(), 0);
  await page.getByRole("button", { name: "מחשבון רווחיות צפויה" }).click();
  await page.locator(".forecast-method summary").click();
  assert.equal(await page.locator(".cloud-forecast").evaluate(el => getComputedStyle(el).direction), "rtl");
  assert.equal(await page.locator('[data-forecast="total"]').innerText(), "$2,305.86");
  await fits();
  assert.deepEqual(errors, []);
});
