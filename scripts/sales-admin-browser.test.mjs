import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { founderAreaName } from "../js/founder-areas.js";
import { RTL_LANGUAGES, SITE_LANGUAGES } from "../js/site-languages.js";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

const founder = { platformRole: "admin", admin: true, enrolled: true, verified: true };
const base = "/api/v1/product-reservations/admin/coupons";
const none = { orders: 0, units: 0, salesCents: 0, discountCents: 0, delivered: 0, deliveredCents: 0, cancelled: 0, lastOrderAt: null };
const coupon = (code, partnerName, partnerType, sales = {}, extra = {}) => ({
  code, partnerName, partnerType, discountPercent: 10, active: true, version: 1,
  createdAt: "2026-12-25T08:00:00.000Z", updatedAt: "2026-12-25T08:00:00.000Z", updatedBy: "founder@example.test",
  ...extra, sales: { ...none, ...sales },
});
const sample = () => [
  coupon("OLD", "Former partner", "influencer", {}, { active: false }),
  coupon("DAN", "Dan Seller", "salesperson", { orders: 1, units: 1, salesCents: 14900, lastOrderAt: "2026-12-24T10:00:00.000Z" }, { discountPercent: 0 }),
  coupon("NOA10", "Noa Creator", "influencer", { orders: 12, units: 15, salesCents: 420120, cancelled: 2, lastOrderAt: "2026-12-25T09:00:00.000Z" }),
];
const totals = { ...none, orders: 13, units: 16, salesCents: 435020, cancelled: 2 };

async function openSales(t, site, options = {}, coupons = sample()) {
  const { page, context, errors } = await scenario(site.browser, { ...founder, ...options });
  t.after(() => context.close());
  const requests = [];
  const detailPeriods = [];
  if (options.now) await page.clock.setFixedTime(new Date(options.now));
  await context.route("**" + base + "**", route => {
    const request = route.request(), url = new URL(request.url());
    const code = url.pathname.slice(base.length + 1);
    requests.push([request.method(), code || url.searchParams.get("period"), request.postDataJSON()]);
    if (request.method() === "GET" && !code) {
      return route.fulfill({ json: { ...(options.v2 && { couponPolicyVersion: 2 }),
        period: url.searchParams.get("period"), currency: "USD", totals: coupons.length ? totals : none, coupons, truncated: false } });
    }
    const found = coupons.find(item => item.code === code);
    if (request.method() === "GET") detailPeriods.push(url.searchParams.get("period"));
    if (request.method() === "GET") return route.fulfill({ json: { coupon: found, currency: "USD", truncated: false,
      ...(options.v2 && { period: url.searchParams.get("period"), sales: found.sales }), orders: found.sales.orders ? [
      { id: "S0000000001A", status: "new", createdAt: "2026-12-25T09:00:00.000Z", units: 1, discountPercent: 10, totalCents: 35010,
        ...(options.v2 && { discountCents: 3890 }) },
      { id: "S0000000001B", status: "cancelled", createdAt: "2026-12-24T09:00:00.000Z", units: 1, discountPercent: 10, totalCents: 13410 },
    ] : [] } });
    const body = request.postDataJSON();
    if (request.method() === "POST") {
      if (coupons.some(item => item.code === body.code)) return route.fulfill({ status: 409, json: { error: { code: "COUPON_EXISTS" } } });
      coupons.push(coupon(body.code, body.partnerName, body.partnerType, {}, body));
      return route.fulfill({ status: 201, json: { coupon: coupons.at(-1) } });
    }
    if (body.version !== found.version) return route.fulfill({ status: 409, json: { error: { code: "VERSION_CONFLICT" } } });
    Object.assign(found, body, { version: body.version + 1 });
    return route.fulfill({ json: { coupon: found } });
  });
  await page.goto(site.origin + "/dashboard/sales/" + (options.language ? "?lang=" + options.language : ""));
  return { page, context, errors, requests, coupons, detailPeriods };
}
const ready = page => page.locator('.sales-admin[aria-busy="false"]').waitFor();

test("Founders see each person's sales, filter them and open a code", async t => {
  const site = await startSite(t);
  const { page, errors, requests } = await openSales(t, site);
  await ready(page);
  assert.equal(await page.locator("#platform-title").textContent(), "Coupons, salespeople and influencers");
  assert.deepEqual(await page.locator(".sales-admin .founder-value").allTextContents(), ["13", "$4,350.20", "16", "2"]);
  const rows = page.locator(".reservations-admin-row");
  // Best sellers first, inactive codes last.
  assert.deepEqual(await rows.evaluateAll(nodes => nodes.map(node => node.dataset.code)), ["NOA10", "DAN", "OLD"]);
  assert.deepEqual(await rows.first().locator(".sales-cell bdi").allTextContents(), ["10%", "12", "15", "$4,201.20", "12/25/2026"]);

  await page.locator(".sales-tools [name=partnerType]").selectOption("salesperson");
  assert.deepEqual(await rows.evaluateAll(nodes => nodes.map(node => node.dataset.code)), ["DAN"]);
  assert.deepEqual(await page.locator(".sales-admin .founder-value").allTextContents(), ["1", "$149", "1", "0"]);
  await page.locator(".sales-tools [name=partnerType]").selectOption("all");
  await page.locator(".sales-tools [name=period]").selectOption("30");
  await ready(page);
  assert.deepEqual(requests.map(([method, key]) => [method, key]), [["GET", "all"], ["GET", "30"]]);

  await rows.first().click();
  const drawer = page.locator(".order-drawer");
  await drawer.locator(".sales-orders li").first().waitFor();
  assert.equal(await drawer.locator(".sales-link").textContent(), "https://wifigate.io/shop/?coupon=NOA10");
  assert.deepEqual(await drawer.locator(".sales-amount").allTextContents(), ["$350.10", "$134.10"]);
  assert.equal(await drawer.locator("[name=code]").count(), 0, "A code never changes");
  await drawer.locator("[name=active]").uncheck();
  await drawer.locator("[name=discountPercent]").fill("15");
  await drawer.locator(".order-save").click();
  await drawer.locator('[data-tone="success"]').waitFor();
  assert.deepEqual(requests.find(([method]) => method === "PUT"), ["PUT", "NOA10", {
    version: 1, partnerName: "Noa Creator", partnerType: "influencer", discountPercent: 15, active: false,
  }]);
  await ready(page);
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.activeElement.dataset.code === "NOA10", null, { timeout: 3000 });
  assert.deepEqual(errors, []);
});

test("Creating a code validates it, reports a taken one and keeps newer changes", async t => {
  const site = await startSite(t);
  const { page, requests, coupons, errors } = await openSales(t, site, {}, []);
  await page.getByRole("heading", { name: "No coupon codes yet" }).waitFor();
  await page.locator(".sales-add").click();
  const drawer = page.locator(".order-drawer");
  const field = name => drawer.locator(`[name="${name}"]`);
  const save = drawer.locator(".order-save");
  assert.equal(await drawer.locator("[name=duration],[name=discountType]").count(), 0, "A legacy server cannot save these options");
  await field("code").fill("ab");
  await field("partnerName").fill("Noa Creator");
  await save.click();
  assert.equal(await field("code").evaluate(node => node.validity.customError), true);
  coupons.push(coupon("TAKEN", "Other", "influencer"));
  await field("code").fill("taken");
  await field("discountPercent").fill("10");
  await save.click();
  await drawer.locator('[data-tone="error"]').waitFor();
  assert.match(await drawer.locator('[data-tone="error"]').textContent(), /already exists/);
  await field("code").fill("noa10");
  await save.click();
  await drawer.locator('[data-tone="success"]').waitFor();
  assert.deepEqual(requests.filter(([method]) => method === "POST").at(-1)[2], {
    code: "NOA10", partnerName: "Noa Creator", partnerType: "influencer", discountPercent: 10, active: true,
  });
  assert.equal(await drawer.locator(".sales-orders p").textContent(), "No orders with this code yet.");

  coupons.find(({ code }) => code === "NOA10").version = 5;
  coupons.find(({ code }) => code === "NOA10").partnerName = "Renamed elsewhere";
  await field("discountPercent").fill("20");
  await save.click();
  await drawer.locator('[data-tone="error"]').waitFor();
  assert.equal(await field("partnerName").inputValue(), "Renamed elsewhere");
  assert.deepEqual(errors, []);
});

test("A founder can create a $20 calendar-month code in Hebrew and switch it to percentage", async t => {
  const site = await startSite(t);
  const now = "2027-01-31T08:35:20.123Z";
  const { page, requests, errors, detailPeriods } = await openSales(t, site, {
    language: "he", v2: true, timezoneId: "Asia/Jerusalem", now, viewport: { width: 390, height: 844 },
  }, []);
  await ready(page);
  await page.locator(".sales-add").click();
  const drawer = page.locator(".order-drawer");
  const field = name => drawer.locator(`[name="${name}"]`);
  const save = drawer.locator(".order-save");
  await field("code").fill("launch20");
  await field("partnerName").fill("שותפה לדוגמה");
  await field("discountType").selectOption("fixed");
  await field("discountAmount").fill("20.001");
  await field("duration").selectOption("month");
  assert.equal(await field("endsAt").inputValue(), "2027-02-28T10:35");
  assert.equal(await field("endsAt").evaluate(el => el.readOnly), true);
  await save.click();
  assert.equal(requests.filter(([method]) => method === "POST").length, 0);
  await field("discountAmount").fill("20");
  assert.ok(await drawer.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await save.click();
  await drawer.locator('[data-tone="success"]').waitFor();
  const terms = {
    partnerName: "שותפה לדוגמה", partnerType: "influencer", active: true,
    discountPercent: 0, discountAmountCents: 2000, startsAt: now, endsAt: "2027-02-28T08:35:20.123Z",
  };
  assert.deepEqual(requests.find(([method]) => method === "POST")[2], { code: "LAUNCH20", ...terms });
  assert.equal(await field("discountType").inputValue(), "fixed");
  assert.equal(await field("startsAt").inputValue(), "2027-01-31T10:35");
  assert.equal(await field("duration").inputValue(), "custom");
  assert.equal(await drawer.locator(".sales-link").textContent(), "https://wifigate.io/he/shop/?coupon=LAUNCH20");
  await field("discountType").selectOption("percent");
  await field("discountPercent").fill("15");
  await save.click();
  await drawer.locator('[data-tone="success"]').waitFor();
  assert.deepEqual(requests.find(([method]) => method === "PUT")[2], {
    ...terms, version: 1, discountAmountCents: 0, discountPercent: 15,
  }, "Editing a coupon preserves its original timestamps down to milliseconds");
  assert.deepEqual(detailPeriods, ["all", "all"]);
  await page.keyboard.press("Escape");
  await ready(page);
  assert.equal(await page.locator('[data-code=LAUNCH20] [data-cell=discount] bdi').textContent(), "15%");
  assert.deepEqual(errors, []);
});

test("Coupon states and order breakdown use the selected period, with explicit schedule validation", async t => {
  const site = await startSite(t);
  const now = "2026-12-26T08:00:00.000Z";
  const coupons = [
    coupon("ENDED", "Former", "influencer", {}, { endsAt: now }),
    coupon("SOON", "Next", "influencer", {}, { startsAt: "2026-12-27T08:00:00Z" }),
    coupon("STOP", "Disabled", "salesperson", {}, { active: false }),
    coupon("ACTIVE", "Partner", "salesperson", { orders: 1, cancelled: 1, discountCents: 3890, salesCents: 35010 },
      { discountPercent: 0, discountAmountCents: 2050, startsAt: now }),
  ];
  const { page, errors, requests, detailPeriods } = await openSales(t, site, { v2: true, now, timezoneId: "Asia/Jerusalem" }, coupons);
  await ready(page);
  const rows = page.locator(".reservations-admin-row");
  assert.deepEqual(await rows.locator(".reservation-pill").evaluateAll(nodes => nodes.map(node => node.dataset.state)),
    ["active", "scheduled", "expired", "inactive"]);
  assert.equal(await rows.first().locator('[data-cell=discount] bdi').textContent(), "$20.50");
  await page.locator(".sales-tools [name=period]").selectOption("7");
  await ready(page);
  await rows.first().click();
  const drawer = page.locator(".order-drawer");
  await drawer.locator(".sales-breakdown").waitFor();
  assert.deepEqual(detailPeriods, ["7"]);
  assert.deepEqual(await drawer.locator(".sales-breakdown dd").allTextContents(), ["1", "$350.10", "$38.90", "1"]);
  assert.equal(await drawer.locator(".sales-order-discount bdi").textContent(), "$38.90", "Shows the saved discount, not the current offer");
  const field = name => drawer.locator(`[name="${name}"]`);
  await field("duration").selectOption("custom");
  await field("startsAt").fill("2027-04-20T12:00");
  await field("endsAt").fill("2027-04-20T12:00");
  await drawer.locator(".order-save").click();
  assert.equal(await field("endsAt").evaluate(node => node.validity.customError), true);
  assert.equal(requests.filter(([method]) => method === "PUT").length, 0);
  await field("endsAt").fill("2027-04-25T12:00");
  await drawer.locator(".order-save").click();
  await drawer.locator('[data-tone="success"]').waitFor();
  const edit = requests.find(([method]) => method === "PUT")[2];
  assert.deepEqual([edit.startsAt, edit.endsAt, edit.discountAmountCents], ["2027-04-20T09:00:00.000Z", "2027-04-25T09:00:00.000Z", 2050]);
  assert.deepEqual(errors, []);
});

test("Only a verified Founder reaches the page's data", async t => {
  const site = await startSite(t);
  for (const options of [{ platformRole: "user", admin: false }, { verified: false, enrolled: false }]) {
    const { page, requests } = await openSales(t, site, options);
    // Denied, or asked to verify first.
    await page.waitForFunction(() => /Founders only/.test(document.querySelector("#platform-status").textContent) ||
      !document.querySelector("#platform-security").hidden, null, { timeout: 8000 });
    await page.waitForTimeout(300);
    assert.equal(await page.locator(".sales-admin").count(), 0);
    assert.deepEqual(requests, []);
  }
});

test("The page fits every language and has no missing translation", async t => {
  const site = await startSite(t);
  const source = await readFile(new URL("../js/sales-admin.js", import.meta.url), "utf8");
  const keys = [...source.matchAll(/"[^"\n]*[\u0590-\u05ff][^"\n]*",\s*"([^"\n]+)"/gu)].map(match => match[1]).concat("Last {0} days");
  assert.ok(keys.length > 30);
  const shots = process.env.WIFIGATE_SALES_SCREENSHOTS;
  if (shots) await mkdir(shots, { recursive: true });
  const catalog = async (folder, code) => JSON.parse(await readFile(new URL(`../assets/i18n/${folder}/${code}.json`, import.meta.url), "utf8"));
  const codes = SITE_LANGUAGES.map(({ code }) => code);
  // Four pages at a time: one language after another takes minutes.
  await Promise.all([0, 1, 2, 3].map(async lane => {
    for (const code of codes.filter((_, index) => index % 4 === lane)) {
      if (code !== "en" && code !== "he") {
        const copy = Object.assign({}, ...await Promise.all(["workspace", "dashboard", "founders"].map(folder => catalog(folder, code))));
        for (const key of keys) assert.ok(copy[key]?.trim(), `${code} · ${key}`);
      }
      const { page, context, errors } = await openSales(t, site, { language: code, v2: true, viewport: { width: 320, height: 900 } });
      await ready(page);
      assert.equal(await page.locator("#platform-title").textContent(), founderAreaName(code, "sales"), code);
      assert.equal(await page.locator("html").getAttribute("dir"), RTL_LANGUAGES.has(code) ? "rtl" : "ltr");
      for (const width of [320, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${code} · ${width}`);
        assert.ok(await page.locator(".reservations-admin-row").evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth + 1)), `${code} · ${width} rows`);
        if (shots && ["he", "en", "de"].includes(code)) await page.screenshot({ path: `${shots}/${code}-${width}.png`, fullPage: true });
      }
      await page.locator(".reservations-admin-row").first().click();
      const drawer = page.locator(".order-drawer");
      await drawer.locator(".sales-orders li").first().waitFor();
      await drawer.locator("[name=discountType]").selectOption("fixed");
      await drawer.locator("[name=discountAmount]").fill("20");
      await drawer.locator("[name=duration]").selectOption("month");
      await page.setViewportSize({ width: 320, height: 900 });
      assert.ok(await drawer.evaluate(node => node.scrollWidth <= node.clientWidth + 1), `${code} · drawer`);
      if (shots && code === "he") await page.screenshot({ path: `${shots}/${code}-drawer.png` });
      assert.deepEqual(errors, [], code);
      await context.close();
    }
  }));
});
