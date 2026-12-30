import test from "node:test";
import assert from "node:assert/strict";
import { startSite, scenario } from "./platform-test-fixtures.mjs";
import { loginDestination, safeDashboardPath } from "../js/platform-model.js";
import { forecast, forecastDefaults } from "../js/cloud-forecast-model.js";

const base = "/dashboard/cloud-profitability/";
const endpoint = "/api/v1/platform/cloud-profitability";
const founder = { platformRole: "admin", admin: true, enrolled: true, verified: true, cloudProfitabilityVersion: 1 };

test("Scenario preserves pricing, progressive brackets, minimums, request cost and distinct annual cash", () => {
  const run = changes => forecast({ ...forecastDefaults, feePercent: 0, feeFixed: 0, ...changes });
  const base = run({});
  assert.deepEqual([base.managerUsd, base.hostUsd, base.payIls, base.requests], [2490, 263, 500, 86400000]);
  assert.deepEqual([base.revenue, base.fees, base.redis, base.shared, base.ceiling, base.managerRemaining, base.remaining]
    .map(n => n.toFixed(2)), ["2895.86", "99.36", "35.28", "25.89", "868.76", "612.36", "708.23"]);
  assert.equal(base.salesUsd, 0);
  assert.equal(base.profit.toFixed(2), "2735.33");
  assert.equal(base.grossMargin.toFixed(2), "94.46");
  assert.equal(run({ extra: 0 }).profit, base.profit);
  assert.equal(run({ extra: 100 }).profit.toFixed(2), "2635.33");
  assert.equal(run({ extra: 9999 }).grossMargin < 0, true);
  assert.deepEqual([0, 1, 14, 15, 49, 50, 500].map(host => run({ host }).hostUsd), [6, 6, 84, 89, 259, 263, 2063]);
  const minimum = run({ manager: 0, host: 0, pay: 0, fx: 4 });
  assert.deepEqual([minimum.revenue, minimum.payIls, minimum.requests], [13.39, 19.6, 0]);
  assert.equal(minimum.remaining < 0, true);
  const duo = run({ dual: 100 });
  assert.equal(duo.fees, 2 * base.fees);
  assert.equal(duo.managerUsd, 4980);
  assert.equal(duo.charged, 2000);
  assert.equal(duo.revenue, base.revenue + base.managerUsd);
  assert.equal(minimum.charged, 1);
  assert.equal(run({ manager: 1, dual: 100 }).managerUsd, 4.98);
  assert.equal(run({ manager: 10, dual: 30 }).managerUsd.toFixed(2), "32.37");
  assert.equal(run({ manager: 10, dual: 30, plan: "monthly", monthly: 3 }).managerUsd, 39);
  const pairs = run({ manager: 10, dual: 30, plan: "annual", annual: 24 });
  assert.equal(pairs.prepaid, 312);
  assert.equal(pairs.managerUsd, 26);
  assert.equal(pairs.physical, 13);
  assert.equal(pairs.hostUsd, base.hostUsd);
  assert.equal(pairs.payIls, base.payIls);
  assert.equal(run({ plan: "monthly" }).managerUsd, 2490);
  const annual = run({ plan: "annual" });
  assert.equal(annual.prepaid, 24000);
  assert.equal(annual.managerUsd, 2000);
  assert.equal((base.revenue - annual.revenue).toFixed(2), "490.00");
  for (const invalid of [{ plan: "unknown" }, { manager: 1.5 }, { host: 500.5 }, { pay: -1 }, { fx: 0 },
    { extra: NaN }, { extra: -1 }, { plan: "annual", annual: 0 }, { plan: "monthly", monthly: 1.005 }]) {
    assert.equal(run(invalid), null);
  }
});

test("Forecast volumes have no plan ceiling and keep the published pricing bands", () => {
  const run = changes => forecast({ ...forecastDefaults, feePercent: 0, feeFixed: 0, ...changes });
  assert.deepEqual([501, 1000, 10000, 1000000].map(host => run({ host }).hostUsd),
    [2067, 4063, 40063, 4000063]);
  assert.equal(run({ manager: 1000001 }).managerUsd.toFixed(2), "2490002.49");
  assert.equal(run({ pay: 10000001 }).payIls, 5000000.50);
  for (const name of ["host", "pay", "manager"]) {
    for (const invalid of [-1, 1.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1]) {
      assert.equal(run({ [name]: invalid }), null);
    }
  }
});

test("Hardware and service contributions cover each direct and shared expense exactly once", () => {
  const run = changes => forecast({ ...forecastDefaults, feePercent: 0, feeFixed: 0, ...changes });
  const costs = { sales: 2, price: 149, unitCost: 50.25, managerCost: 33, payCost: 11, hostCost: 7, extra: 19 };
  const result = run(costs);
  assert.deepEqual([result.salesUsd, result.revenue, result.totalCost, result.profit, result.grossMargin]
    .map(n => n.toFixed(2)), ["298.00", "3193.86", "331.03", "2862.83", "89.64"]);
  const { sales, manager, pay, host } = result.contributions;
  assert.deepEqual([sales, manager, pay, host].map(n => n.toFixed(2)), ["197.50", "2322.36", "131.86", "256.00"]);
  assert.ok(Math.abs(sales + manager + pay + host - result.shared - costs.extra - result.profit) < 1e-9);
  assert.equal(run({ ...costs, fx: 4 }).contributions.pay, 114);
  assert.equal(run({ sales: 1, unitCost: 0 }).contributions.sales, 149);
  assert.equal(run({ sales: 3, price: 50, unitCost: 75 }).contributions.sales, -75);
  for (const invalid of [{ sales: 1, unitCost: null }, { sales: 1.5 }, { unitCost: -1 }, { price: -1 },
    { managerCost: -1 }, { payCost: Infinity }, { hostCost: NaN }]) {
    assert.equal(run({ ...costs, ...invalid }), null);
  }
});

test("Card processing is charged once per unit sold and once per paying customer, never on Pay", () => {
  const run = changes => forecast({ ...forecastDefaults, ...changes });
  const free = run({ feePercent: 0, feeFixed: 0 });
  assert.equal(free.processing, 0);
  // 3% of 2,753.00 in subscriptions plus 200 charges of $0.35.
  const base = run({});
  assert.equal(base.processing.toFixed(2), "152.59");
  assert.equal(base.profit.toFixed(2), "2582.74");
  assert.ok(Math.abs(free.profit - base.profit - base.processing) < 1e-9);
  assert.equal(base.contributions.pay, free.contributions.pay);
  assert.equal(run({ pay: 50000 }).processing, base.processing);
  // Selling two units at $149 adds two charges and 3% of $298.
  const sold = run({ sales: 2, unitCost: 0 });
  assert.equal((sold.processing - base.processing).toFixed(2), "9.64");
  assert.equal(sold.contributions.sales.toFixed(2), "288.36");
  assert.equal((run({ customers: 300 }).processing - base.processing).toFixed(2), "35.00");
  const { sales, manager, pay, host } = sold.contributions;
  assert.ok(Math.abs(sales + manager + pay + host - sold.shared - sold.profit) < 1e-9);
  for (const invalid of [{ customers: 0 }, { customers: 1.5 }, { feePercent: -1 }, { feePercent: 21 },
    { feePercent: 1.005 }, { feeFixed: -0.01 }, { feeFixed: NaN }]) assert.equal(run(invalid), null);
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

async function checkColumns(page, direction) {
  await page.setViewportSize({ width: 1366, height: 850 });
  const products = page.locator(".forecast-product[data-stream]");
  assert.deepEqual(await products.evaluateAll(nodes => nodes.map(node => node.dataset.stream)),
    ["sales", "manager", "pay", "host"]);
  const images = products.locator(".forecast-art img");
  assert.equal(await images.count(), 4);
  await images.evaluateAll(nodes => Promise.all(nodes.map(image => image.decode())));
  const columns = await images.evaluateAll(nodes => nodes.map(image => {
    const { x, y, width, height } = image.getBoundingClientRect();
    return { x, y, width, height, local: new URL(image.currentSrc).origin === location.origin };
  }));
  for (const [i, column] of columns.entries()) {
    assert.ok(column.local && column.width > 0 && column.height > 0);
    assert.ok(Math.abs(columns[0].y - column.y) < column.height, "Four artwork panels share one desktop row");
    if (i) {
      const delta = column.x - columns[i - 1].x;
      assert.ok(direction === "rtl" ? delta < 0 : delta > 0, "Column order follows " + direction);
    }
  }
  for (const width of [1366, 1024, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), direction + " " + width);
  }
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
  await page.locator(".cloud-forecast").waitFor();
  assert.equal(await page.getByRole("button", { name: "מחשבון רווחיות צפויה" }).getAttribute("aria-pressed"), "true");
  assert.equal(requests.length, 0);
  await page.getByRole("button", { name: "דוח חודשי" }).click();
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
  await page.getByRole("button", { name: "Monthly report" }).click();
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
  await page.locator(".cloud-forecast").waitFor();
  const price = key => page.locator('[data-forecast="' + key + '"]').innerText();
  const input = name => page.locator('.cloud-forecast input[name="' + name + '"]');
  const show = page.getByRole("button", { name: "Profitability calculator" });
  const report = page.getByRole("button", { name: "Monthly report" });
  const plan = page.locator('.cloud-forecast select[name="plan"]');
  assert.equal(await show.getAttribute("aria-pressed"), "true");
  assert.equal(await report.getAttribute("aria-pressed"), "false");
  assert.equal(requests.length, 0);
  await checkColumns(page, "ltr");
  await page.setViewportSize({ width: 1366, height: 850 });
  assert.equal(await price("manager"), "$2,490.00");
  assert.equal(await price("total"), "$2,895.86");
  assert.equal(await price("total-left"), "$555.64");
  assert.equal(await price("profit"), "$2,582.74");
  await input("dual").fill("100");
  assert.equal(await price("manager-units"), "2,000");
  assert.equal(await price("manager"), "$4,980.00");
  await input("dual").fill("0");
  assert.equal(await price("manager-units"), "1,000");
  assert.equal(await price("processing"), "$152.59");
  await input("customers").fill("400");
  assert.equal(await price("processing"), "$222.59");
  assert.equal(await price("profit"), "$2,512.74");
  await input("feePercent").fill("0");
  await input("feeFixed").fill("0");
  assert.equal(await price("processing"), "$0.00");
  assert.equal(await price("profit"), "$2,735.33");
  for (const [name, value] of [["customers", "200"], ["feePercent", "3"], ["feeFixed", "0.35"]]) await input(name).fill(value);
  await input("extra").fill("100");
  assert.equal(await price("profit"), "$2,482.74");
  assert.match(await price("gross-margin"), /85\.7(?:0)?%/);
  await plan.selectOption("monthly");
  assert.equal(await price("manager"), "$2,490.00");
  await input("monthly").fill("3.00");
  assert.equal(await price("manager"), "$3,000.00");
  await plan.selectOption("annual");
  assert.equal(await price("prepaid"), "$24,000.00");
  assert.equal(await price("manager"), "$2,000.00");
  await input("annual").fill("18");
  assert.equal(await price("prepaid"), "$18,000.00");
  assert.equal(await price("total"), "$1,905.86");
  assert.match(await page.locator(".forecast-comparison").innerText(), /-\$990\.00/);
  await input("fx").fill("0");
  assert.equal(await price("profit"), "—");
  assert.equal(await input("fx").getAttribute("aria-invalid"), "true");
  await input("fx").fill("4");
  assert.equal(requests.length, 0);
  await report.click();
  assert.match(await node("manager").innerText(), /\$65\.00/);
  await show.click();
  assert.equal(await price("total"), "$1,888.00");
  assert.equal(await plan.inputValue(), "annual");
  await report.click();
  await node("manager").waitFor();
  await show.click();
  await page.getByRole("button", { name: "Reset scenario" }).click();
  assert.equal(await input("extra").inputValue(), "");
  assert.equal(await plan.inputValue(), "current");
  assert.equal(await price("manager"), "$2,490.00");
  assert.equal(await page.locator(".forecast-prepaid").isVisible(), false);
  assert.equal(requests.length, 1);
  Object.assign(state, { platformRole: null, admin: false });
  await page.evaluate(() => window.fixtureChangeUser("other-member"));
  await page.locator(".cloud-forecast").waitFor({ state: "detached" });
  assert.deepEqual(errors, []);
});

test("Planning volumes above the old limits work in both directions without calling the billing API", async t => {
  const { page, open, requests, errors } = await setup(t);
  const price = key => page.locator('[data-forecast="' + key + '"]').innerText();
  const quantity = name => page.locator('.cloud-forecast input[name="' + name + '"]');
  for (const [lang, label] of [["en", "Billable controllers"], ["he", "בקרים לחיוב"]]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(base, lang);
    await page.getByRole("spinbutton", { name: label, exact: true }).waitFor({ timeout: 8000 });
    for (const name of ["host", "manager", "pay"]) {
      assert.equal(await quantity(name).getAttribute("max"), null);
      await quantity(name).fill("9007199254740992");
      assert.equal(await quantity(name).getAttribute("aria-invalid"), "true");
      assert.equal(await price("profit"), "—");
      await quantity(name).fill("10000001");
      assert.equal(await quantity(name).getAttribute("aria-invalid"), "false");
    }
    assert.equal(await price("host"), "$40,000,067.00");
    assert.equal(await price("manager"), "$24,900,002.49");
    assert.equal(await price("pay-usd"), "$1,428,571.57");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await quantity("host").fill("501");
    assert.equal(await price("host"), "$2,067.00");
  }
  assert.equal(requests.length, 0);
  assert.deepEqual(errors, []);
});

test("All four streams adjust the local forecast and incomplete hardware costs clear totals", async t => {
  const { page, open, requests, errors } = await setup(t);
  await open();
  const price = key => page.locator('[data-forecast="' + key + '"]').innerText();
  const input = name => page.locator('.cloud-forecast input[name="' + name + '"]');
  await input("sales").fill("2");
  assert.equal(await input("unitCost").getAttribute("aria-invalid"), "true");
  for (const key of ["profit", "total-cost", "total", "gross-margin"]) assert.equal(await price(key), "—");
  await input("unitCost").fill("0");
  assert.equal(await price("sales-profit"), "$288.36");
  for (const [name, value] of Object.entries({ unitCost: "50.25", managerCost: "33", payCost: "11", hostCost: "7", extra: "19" })) {
    await input(name).fill(value);
  }
  for (const [key, amount] of Object.entries({
    sales: "$298.00", "sales-profit": "$187.86", "manager-profit": "$2,184.35", "pay-profit": "$131.86",
    "host-profit": "$241.42", total: "$3,193.86", "total-cost": "$493.26", profit: "$2,700.60",
  })) assert.equal(await price(key), amount, key);
  await input("extra").fill("2949");
  assert.equal(await price("profit"), "-$229.40");
  await input("extra").fill("");
  assert.equal(await price("profit"), "$2,719.60");
  await input("unitCost").fill("");
  assert.equal(await price("profit"), "—");
  await page.getByRole("button", { name: "Reset scenario" }).click();
  for (const name of ["managerCost", "payCost", "hostCost", "unitCost", "extra"]) {
    assert.equal(await input(name).inputValue(), "");
  }
  assert.equal(await input("sales").inputValue(), "0");
  assert.equal(await price("profit"), "$2,582.74");
  assert.equal(requests.length, 0);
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
  await page.getByRole("button", { name: "דוח חודשי" }).click();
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
  assert.equal(await page.locator('[data-forecast="total"]').innerText(), "$2,895.86");
  await checkColumns(page, "rtl");
  assert.deepEqual(errors, []);
});
