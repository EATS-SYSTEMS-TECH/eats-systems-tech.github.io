import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { SITE_LANGUAGES, RTL_LANGUAGES } from "../js/site-languages.js";
import { deliveryCountries, reservationsText, statusKey } from "../js/reservations-copy.js";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

const counts = { new: 0, contacted: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0 };
const founder = { platformRole: "admin", admin: true, enrolled: true, verified: true };
const base = "/api/v1/product-reservations/admin";
const list = { items: [], counts, nextCursor: null, truncated: false };
const row = (rank, status = "new") => ({
  id: "R7K3M9Q2DXH" + rank, status, fullName: "Sample customer", email: "sample@example.test",
  items: [{ productLine: "wifigate-999", quantity: 2 }], city: "Haifa", country: "IL",
  createdAt: `2026-10-27T10:00:0${rank}.000Z`,
});

test("Founder queues, seven stage choices and empty states work at phone and desktop widths", async t => {
  const site = await startSite(t);
  for (const language of ["he", "en"]) for (const width of [320, 390, 1440]) {
    await t.test(language + "/" + width, async t => {
      const { page, context, errors } = await scenario(site.browser, { ...founder, viewport: { width, height: 1000 } });
      t.after(() => context.close());
      const stages = [];
      await context.route("**" + base + "?*", route => {
        stages.push(new URL(route.request().url()).searchParams.get("status"));
        return route.fulfill({ json: list });
      });
      await page.goto(site.origin + "/dashboard/reservations/?lang=" + language);
      await page.locator(".reservations-admin-empty").waitFor();
      assert.equal(await page.locator(".reservations-admin .founder-metric").count(), 4);
      assert.equal(await page.locator(".reservations-filters button .reservation-admin-icon svg").count(), 7);
      const trigger = page.locator(".order-filter");
      await trigger.click();
      const button = page.locator("[data-stage=shipped]");
      await button.hover();
      const rect = await button.boundingBox();
      assert.ok(rect.x >= 0 && rect.x + rect.width <= width);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.keyboard.press("Escape");
      assert.ok(await trigger.evaluate(node => node === document.activeElement));
      await trigger.click();
      await button.click();
      await page.getByRole("heading", { name: language === "he" ? "אין הזמנות בסטטוס הזה." : "No reservations in this status." }).waitFor();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      assert.ok(stages.includes("shipped"));
      await trigger.click();
      await page.locator("[data-stage=all]").click();
      await page.getByRole("heading", { name: language === "he" ? "ההזמנות הבאות שלכם מתחילות כאן" : "Your next reservations start here" }).waitFor();
      if (process.env.WIFIGATE_RESERVATIONS_UX_SCREENSHOTS) {
        await mkdir(process.env.WIFIGATE_RESERVATIONS_UX_SCREENSHOTS, { recursive: true });
        await page.locator(".reservations-admin").screenshot({
          path: process.env.WIFIGATE_RESERVATIONS_UX_SCREENSHOTS + "/empty-" + language + "-" + width + ".png",
        });
      }
      assert.deepEqual(errors, []);
    });
  }
});

test("Merged queues page each stage independently and retain newest-first order without gaps", async t => {
  const { browser, origin } = await startSite(t);
  const { page, context, errors } = await scenario(browser, founder);
  t.after(() => context.close());
  const pages = { new: [9,8,4,3], contacted: [7,5,2,1], confirmed: [6], shipped: [], delivered: [0] };
  const totals = { ...counts, new: 4, contacted: 4, confirmed: 1, delivered: 1 };
  const requests = [];
  await context.route("**" + base + "?*", route => {
    const params = new URL(route.request().url()).searchParams;
    const status = params.get("status"), after = params.get("after");
    requests.push([status, after]);
    const rows = (pages[status] ?? [9,8]).map(n => row(n, status === "all" ? "new" : status));
    const start = after ? rows.findIndex(item => item.id === after) + 1 : 0;
    const items = rows.slice(start, start + 2);
    const nextCursor = start + 2 < rows.length ? items.at(-1).id : null;
    return route.fulfill({ json: { ...list, counts: totals, items, nextCursor } });
  });
  await page.goto(origin + "/dashboard/reservations/");
  const ids = page.locator(".order-code bdi");
  const ready = () => page.locator('.reservations-admin[aria-busy="false"]').waitFor();
  await ready();
  assert.deepEqual(await page.locator(".reservations-admin .founder-value").allTextContents(), ["8", "1", "1", "0"]);
  assert.deepEqual(requests, [["all", null]]);
  await page.locator('[data-queue="waiting"]').click();
  await ready();
  assert.equal(await page.locator(".order-count").textContent(), "8");
  assert.deepEqual(await ids.allTextContents(), [9,8].map(n => row(n).id));
  const more = page.locator(".order-more");
  await more.click();
  await ready();
  assert.deepEqual(await ids.allTextContents(), [9,8,7,5].map(n => row(n).id));
  await more.click();
  await ready();
  assert.deepEqual(await ids.allTextContents(), [9,8,7,5,4,3,2,1].map(n => row(n).id));
  assert.ok(await more.isHidden());
  assert.deepEqual(requests.slice(-2), [["new", row(8).id], ["contacted", row(5).id]]);
  await page.locator('[data-queue="shipping"]').click();
  await ready();
  assert.deepEqual(await ids.allTextContents(), [row(6).id]);
  await page.locator('[data-queue="delivered"]').click();
  await ready();
  assert.deepEqual(await ids.allTextContents(), [row(0).id]);
  assert.deepEqual(errors, []);
});

test("A late detail cannot replace the next order and a stale update reloads the server record", async t => {
  const { browser, origin } = await startSite(t);
  const { page, context, errors } = await scenario(browser, { ...founder, viewport: { width: 320, height: 710 } });
  t.after(() => context.close());
  const held = Promise.withResolvers();
  const record = {
    ...row(2), version: 1, contact: { phone: "+972500000000", fullName: "Sample" }, address: { country: "IL", city: "Haifa" },
    history: [], nextStatuses: ["cancelled"], notes: "Gate", adminNote: "Original", photoCount: 0,
  };
  await context.route("**" + base + "**", async route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path === base) return route.fulfill({ json: { ...list, items: [row(1), row(2)], counts: { ...counts, new: 2 } } });
    if (path.endsWith(row(1).id)) {
      await held.promise;
      return route.fulfill({ json: { reservation: { ...record, id: row(1).id, adminNote: "Stale" } } });
    }
    if (req.method() === "POST") {
      record.adminNote = "Server version";
      record.version++;
      return route.fulfill({ status: 409, json: { error: { code: "VERSION_CONFLICT" } } });
    }
    return route.fulfill({ json: { reservation: record } });
  });
  await page.goto(origin + "/dashboard/reservations/?lang=he");
  const rows = page.locator(".reservations-admin-row");
  const drawer = page.locator(".order-drawer");
  const note = drawer.locator('textarea[name="adminNote"]');
  const request = page.waitForRequest(req => req.url().endsWith(row(1).id));
  await rows.first().click();
  const first = await request;
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  await rows.last().click();
  await note.waitFor();
  held.resolve();
  await (await first.response())?.finished();
  assert.ok((await drawer.locator("h2").textContent()).includes(record.id));
  assert.equal(await note.inputValue(), "Original");
  await note.fill("Draft");
  await drawer.locator(".order-save").click();
  await drawer.locator('[data-tone="error"]').waitFor();
  assert.equal(await note.inputValue(), "Server version");
  assert.ok(await drawer.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await drawer.locator(".order-close").click();
  await drawer.waitFor({ state: "hidden" });
  assert.ok(await rows.last().evaluate(el => el === document.activeElement));
  assert.deepEqual(errors, []);
});

const shopOrder = {
  id: "S7K3M9Q2DXHA", source: "shop", status: "new", fullName: null, email: null, city: null, country: null, photoCount: 0,
  items: [{ product: "wifigate-private-home-rf", quantity: 2 }, { product: "wifigate-building-large", quantity: 1 }],
  createdAt: "2026-12-18T09:00:00.000Z", updatedAt: "2026-12-18T09:00:00.000Z",
};
const inventoryRecord = (version, stock, extra = {}) => ({
  configured: version > 0, version, stock, updatedAt: version ? "2026-12-18T10:00:00.000Z" : null,
  updatedBy: version ? "founder@example.test" : null, ...extra,
});

test("Founders drag between all four groups, retain shipping and RF tags and keep rejected moves out of the counts", async t => {
  const { browser, origin } = await startSite(t);
  const { page, context, errors } = await scenario(browser, founder);
  t.after(() => context.close());
  page.setDefaultTimeout(6000);
  const shipment = {
    ...shopOrder, version: 3, status: "contacted", fullName: "Dana Sample", phone: "+972500000000",
    email: "dana@example.test", country: "IL", city: "Haifa",
    items: [{ ...shopOrder.items[0], line: "PH" }, { ...shopOrder.items[1], line: "BL" }],
    contact: { firstName: "Dana", lastName: "Sample", phone: "+972500000000" },
    address: { country: "IL", city: "Haifa", region: "North", street: "14 Example Road", addressLine2: "Unit 5", postalCode: "3100000" },
    notes: "Ring the bell", customerNote: "Call tomorrow", adminNote: "Internal", trackingNumber: "S1234", history: [],
  };
  const moves = [];
  let reject;
  await context.route("**" + base + "**", route => {
    const req = route.request(), url = new URL(req.url());
    if (url.pathname === base) {
      const stage = url.searchParams.get("status");
      const items = stage === "all" || stage === shipment.status ? [shipment] : [];
      return route.fulfill({ json: { ...list, canMoveOrders: true, counts: { ...counts, [shipment.status]: 1 }, items } });
    }
    if (url.pathname === base + "/inventory") return route.fulfill({ json: { inventory: inventoryRecord(1, {}) } });
    if (req.method() === "POST") {
      const move = req.postDataJSON();
      moves.push(move);
      if (reject) return route.fulfill({ status: 409, json: { error: { code: reject } } });
      shipment.status = move.status;
      shipment.version++;
    }
    return route.fulfill({ json: { reservation: { ...shipment,
      nextStatuses: Object.keys(counts).filter(key => key !== shipment.status) } } });
  });
  await page.goto(origin + "/dashboard/reservations/?lang=en");
  const row = page.locator(".reservations-admin-row");
  const group = key => page.locator(`[data-queue="${key}"]`);
  const feedback = page.locator(".founder-panel:not(.inventory-panel) > .reservation-status");
  await row.waitFor();
  for (const value of [shipment.fullName, shipment.phone, shipment.email, shipment.city, "Israel"])
    assert.ok((await row.textContent()).includes(value), value);
  assert.deepEqual(await row.locator(".order-line").allTextContents(), ["PH", "BL"]);
  assert.deepEqual(await row.locator(".order-model").allTextContents(), ["WIFIGATE Private home · RF", "WIFIGATE Building L"]);
  await row.dragTo(group("waiting"));
  assert.equal(moves.length, 0, "Dropping Contacted on its own group keeps its substatus");
  assert.ok(await page.locator(".order-drawer").isHidden());

  // Traverse every directed pair of groups exactly once.
  const destination = { waiting: "new", shipping: "confirmed", delivered: "delivered", cancelled: "cancelled" };
  for (const key of ["shipping", "waiting", "delivered", "waiting", "cancelled", "shipping",
    "delivered", "shipping", "cancelled", "delivered", "cancelled", "waiting"]) {
    const version = shipment.version;
    await row.dragTo(group(key));
    await page.locator(`.reservations-admin-row[data-version="${version + 1}"]`).waitFor();
    assert.deepEqual(moves.at(-1), { version, status: destination[key] });
    assert.equal(await row.locator(".reservation-pill").getAttribute("data-status"), destination[key]);
    assert.equal(await group(key).locator(".founder-value").textContent(), "1");
    assert.equal(await page.locator(".order-count").textContent(), "1");
    assert.ok(await page.locator(".order-drawer").isHidden());
  }
  assert.equal(moves.length, 12);
  await row.dragTo(group("cancelled"));
  await row.locator('[data-status="cancelled"]').waitFor();
  reject = "OUT_OF_STOCK";
  await row.dragTo(group("waiting"));
  await feedback.getByText(reservationsText("en")("errorStock")).waitFor();
  assert.equal(await group("cancelled").locator(".founder-value").textContent(), "1");
  assert.equal(await row.locator(".reservation-pill").getAttribute("data-status"), "cancelled");
  reject = "VERSION_CONFLICT";
  shipment.version++;
  shipment.status = "shipped";
  await row.dragTo(group("delivered"));
  await feedback.getByText(reservationsText("en")("errorConflict")).waitFor();
  assert.equal(await row.locator(".reservation-pill").getAttribute("data-status"), "shipped");
  assert.equal(await group("shipping").locator(".founder-value").textContent(), "1");
  // Keyboard and tap continue to use the drawer, including the two substatuses.
  await row.focus();
  await page.keyboard.press("Enter");
  const drawer = page.locator(".order-drawer");
  await drawer.locator(".order-save").waitFor();
  for (const value of [shipment.fullName, shipment.email, shipment.phone, shipment.notes, "14 Example Road", "Unit 5", "North", "3100000"])
    assert.ok((await drawer.textContent()).includes(value), value);
  assert.deepEqual(await drawer.locator(".order-line").allTextContents(), ["PH", "BL"]);
  assert.equal(await drawer.locator("select[name=status] option").count(), 6);
  assert.equal(await drawer.locator("textarea[name=adminNote]").inputValue(), shipment.adminNote);
  assert.equal(await drawer.locator("input[name=trackingNumber]").inputValue(), shipment.trackingNumber);
  await checkLayout(page, true);
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  reject = null;
  await group("shipping").click();
  await page.locator('.reservations-admin[aria-busy="false"]').waitFor();
  await row.dragTo(group("waiting"));
  await page.locator(".reservations-admin-empty").waitFor();
  assert.equal(await group("shipping").locator(".founder-value").textContent(), "0");
  assert.equal(await group("waiting").locator(".founder-value").textContent(), "1");
  assert.deepEqual(errors, []);
});

test("A Founder can drag a status from a scrolled phone list, while erased orders remain read-only", async t => {
  const { browser, origin } = await startSite(t);
  const { page, context, errors } = await scenario(browser, { ...founder, mobile: true, hasTouch: true });
  t.after(() => context.close());
  page.setDefaultTimeout(6000);
  const items = Array.from({ length: 10 }, (_, rank) => ({ ...row(rank), version: 1, erased: rank === 0 }));
  const moves = [];
  await context.route("**" + base + "**", route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path === base) return route.fulfill({ json: { ...list, items, counts: { ...counts, new: 10 }, canMoveOrders: true } });
    if (path === base + "/inventory") return route.fulfill({ json: { inventory: inventoryRecord(1, {}) } });
    moves.push([path, req.postDataJSON()]);
    return route.fulfill({ json: { reservation: { ...items.at(-1), version: 2, status: "delivered" } } });
  });
  await page.goto(origin + "/dashboard/reservations/?lang=he");
  const rows = page.locator(".reservations-admin-row");
  await rows.last().waitFor();
  assert.equal(await page.locator(".order-footer > span").textContent(), "הזמנות בתצוגה · 10 מתוך 10");
  assert.equal(await rows.first().getAttribute("data-version"), null);
  const grip = rows.last().locator(".reservation-pill");
  const target = page.locator('[data-queue="delivered"]');
  await grip.evaluate(el => el.scrollIntoView({ block: "center" }));
  const center = async node => {
    const box = await node.boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const touch = await context.newCDPSession(page);
  const send = (type, point) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: point ? [point] : [] });
  const start = await center(grip);
  await send("touchStart", start);
  await send("touchMove", { x: start.x, y: start.y - 28 });
  await page.locator(".order-drag").waitFor();
  const end = await center(target);
  assert.ok(end.y > 0 && end.y < start.y);
  await send("touchMove", end);
  await send("touchEnd");
  await rows.last().locator('[data-status="delivered"]').waitFor();
  assert.deepEqual(moves, [[base + "/" + items.at(-1).id + "/status", { version: 1, status: "delivered" }]]);
  assert.ok(await page.locator(".order-drawer").isHidden());
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
});

test("Both inventory rows fit six-digit counts on narrow phones and desktop", async t => {
  const { browser, origin } = await startSite(t);
  const stock = { "8.0": 100000, "16.0": 0, "16.1": 99999 };
  const inventory = inventoryRecord(1, stock, { shutterStock: stock });
  for (const [language, width] of [["he", 320], ["en", 390], ["he", 1280]]) {
    const { page, context, errors } = await scenario(browser, {
      ...founder, language, viewport: { width, height: 900 }, hasTouch: width < 500,
    });
    t.after(() => context.close());
    await context.route("**" + base + "**", route => route.fulfill({
      json: new URL(route.request().url()).pathname === base + "/inventory" ? { inventory } : list,
    }));
    await page.goto(origin + "/dashboard/reservations/?lang=" + language);
    const inputs = page.locator(".inventory-fields input:enabled");
    await inputs.first().focus();
    await page.evaluate(() => document.fonts.ready);
    const fields = await inputs.evaluateAll(nodes => nodes.map(input => ({
      value: input.value, centered: getComputedStyle(input).textAlign === "center",
      fits: input.scrollWidth <= input.clientWidth && input.offsetHeight >= 44,
    })));
    assert.deepEqual(fields.map(field => field.value), ["100000", "0", "99999", "100000", "0", "99999"]);
    assert.ok(fields.every(field => field.centered && field.fits), language + "/" + width);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
  }
});

test("Inventory colors track zero, low and normal counts in both pools while editing", async t => {
  const { origin, browser } = await startSite(t);
  const { page, context, errors } = await scenario(browser, { ...founder, language: "he" });
  t.after(() => context.close());
  const inventory = inventoryRecord(3, { "8.0": 0, "16.0": 9, "16.1": 10 }, {
    shutterStock: { "8.0": 10, "16.0": 1, "16.1": 0 },
  });
  await context.route("**" + base + "**", route => route.fulfill({
    json: new URL(route.request().url()).pathname === base + "/inventory" ? { inventory } : list,
  }));
  await page.goto(origin + "/dashboard/reservations/?lang=he");
  const inputs = page.locator(".inventory-fields input:enabled");
  await inputs.first().waitFor();
  const red = "rgb(205, 32, 45)", orange = "rgb(187, 78, 0)";
  const colors = await inputs.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).color));
  const main = colors[2], shutter = colors[3];
  assert.equal(new Set([main, shutter, red, orange]).size, 4);
  assert.deepEqual(colors, [red, orange, main, shutter, orange, red]);
  for (const [field, normal] of [[inputs.first(), main], [inputs.last(), shutter]]) {
    for (const [value, color] of [["1", orange], ["9", orange], ["10", normal], ["0", red], ["", normal]]) {
      await field.fill(value);
      assert.equal(await field.evaluate(node => getComputedStyle(node).color), color, value);
    }
  }
  assert.deepEqual(errors, []);
});

test("Founders set the board and roller shutter inventories, a stale save reloads them and shop orders show their pools", async t => {
  const { browser, origin } = await startSite(t);
  const { page, context, errors } = await scenario(browser, { ...founder, viewport: { width: 390, height: 900 } });
  t.after(() => context.close());
  let stored = inventoryRecord(0, { "8.0": 0, "16.0": 0, "16.1": 0 });
  const puts = [];
  let gets = 0;
  let heldPut;
  let failInventory = false;
  const detail = {
    ...shopOrder, version: 1, contact: null, address: null, notes: null, customerNote: null, adminNote: null,
    trackingNumber: null, history: [{ status: "new", at: shopOrder.createdAt, by: "customer" }],
    nextStatuses: ["contacted", "confirmed", "cancelled"],
    items: [{ ...shopOrder.items[0], allocation: { "8.0": 2 } }, { ...shopOrder.items[1], allocation: { "16.1": 1 } },
      { product: "wifigate-roller-shutter", quantity: 1, allocation: { "16.0": 1 }, stockPool: "shutter" }],
  };
  await context.route("**" + base + "**", async route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path === base) return route.fulfill({ json: { ...list, items: [shopOrder, row(1)], counts: { ...counts, new: 2 } } });
    if (path === base + "/inventory" && req.method() === "GET") {
      gets++;
      if (failInventory) return route.fulfill({ status: 500, json: { error: { code: "INTERNAL" } } });
      return route.fulfill({ json: { inventory: stored } });
    }
    if (path === base + "/inventory" && req.method() === "PUT") {
      const body = req.postDataJSON();
      puts.push(body);
      if (heldPut) await heldPut.promise;
      if (body.version !== stored.version) return route.fulfill({ status: 409, json: { error: { code: "VERSION_CONFLICT" } } });
      // A body without shutterStock keeps the stored roller shutter counts.
      stored = inventoryRecord(stored.version + 1, body.stock, { shutterStock: body.shutterStock ?? stored.shutterStock });
      return route.fulfill({ json: { inventory: stored } });
    }
    if (path === base + "/" + shopOrder.id + "/status") {
      Object.assign(detail, { status: req.postDataJSON().status, version: 2, nextStatuses: [] });
      stored = inventoryRecord(stored.version + 1, { ...stored.stock, "8.0": stored.stock["8.0"] + 2 },
        { shutterStock: { ...stored.shutterStock, "16.0": stored.shutterStock["16.0"] + 1 } });
      return route.fulfill({ json: { reservation: detail } });
    }
    return route.fulfill({ json: { reservation: detail } });
  });
  await page.goto(origin + "/dashboard/reservations/?lang=en");
  const panel = page.locator(".inventory-panel");
  const inputs = panel.locator('[data-pool="main"] input[type=number]');
  const shutterInputs = panel.locator('[data-pool="shutter"] input[type=number]');
  const values = locator => locator.evaluateAll(nodes => nodes.map(node => node.value));
  const save = panel.locator(".order-save");
  const status = panel.locator(".reservation-status");
  await panel.getByText("Inventory is not set yet — the shop shows its fixed availability.").waitFor();
  assert.equal(await panel.locator("h2").textContent(), "Hardware inventory");
  assert.deepEqual(await panel.locator('[data-pool="main"] label bdi').allTextContents(), ["HW 8.0", "HW 16.0", "HW 16.1"]);
  assert.deepEqual(await panel.locator('[data-pool="shutter"] label bdi').allTextContents(), ["HW 8.0", "HW 16.0", "HW 16.1"]);
  assert.equal(await panel.locator('[data-pool="shutter"] legend').textContent(), "Roller shutter inventory");
  assert.match(await panel.locator(".inventory-hint").textContent(),
    /Roller shutter products use only the roller shutter inventory; all other products use only the hardware inventory\./);
  assert.deepEqual(await shutterInputs.evaluateAll(nodes => nodes.map(node => [node.name, node.min, node.max, node.step, node.required])), [
    ["shutter-stock-8.0", "0", "100000", "1", true], ["shutter-stock-16.0", "0", "100000", "1", true], ["shutter-stock-16.1", "0", "100000", "1", true]]);
  // A document saved before the roller shutter pool has no shutterStock: zeros.
  assert.deepEqual(await values(inputs), ["0", "0", "0"]);
  assert.deepEqual(await values(shutterInputs), ["0", "0", "0"]);
  assert.ok(await panel.locator(".inventory-updated").isHidden());

  // The first save creates the document (version 0) and disables the form while it runs.
  heldPut = Promise.withResolvers();
  for (const [index, value] of ["5", "3", "1"].entries()) await inputs.nth(index).fill(value);
  await shutterInputs.nth(1).fill("2");
  await save.click();
  await page.waitForFunction(() => document.querySelector(".inventory-panel .order-save").disabled);
  assert.ok(await inputs.first().isDisabled());
  assert.ok(await shutterInputs.first().isDisabled());
  heldPut.resolve();
  heldPut = undefined;
  await status.filter({ hasText: "Inventory saved." }).waitFor();
  assert.deepEqual(puts[0], {
    version: 0, stock: { "8.0": 5, "16.0": 3, "16.1": 1 }, shutterStock: { "8.0": 0, "16.0": 2, "16.1": 0 },
  });
  assert.deepEqual(await values(shutterInputs), ["0", "2", "0"]);
  assert.ok(await panel.locator(".inventory-note").isHidden());
  assert.match(await panel.locator(".inventory-updated").textContent(), /^Updated .+ by founder@example\.test$/);
  assert.equal(await save.textContent(), "Save inventory");

  // A shop order took a board meanwhile: the stale save reloads the server counts.
  stored = inventoryRecord(2, { "8.0": 4, "16.0": 3, "16.1": 1 }, { shutterStock: { "8.0": 0, "16.0": 1, "16.1": 0 } });
  await inputs.first().fill("9");
  await shutterInputs.last().fill("7");
  await save.click();
  await status.filter({ hasText: "The inventory changed in the meantime." }).waitFor();
  assert.equal(puts.at(-1).version, 1);
  assert.equal(await status.getAttribute("data-tone"), "error");
  assert.deepEqual(await values(inputs), ["4", "3", "1"]);
  assert.deepEqual(await values(shutterInputs), ["0", "1", "0"]);
  assert.equal(await shutterInputs.last().getAttribute("data-stock-level"), "empty");
  assert.ok(await save.isEnabled());

  // Shop orders: source badge, cart names with RF, no contact fields.
  const shopRow = page.locator(".reservations-admin-row").first();
  assert.equal(await shopRow.locator(".order-source").textContent(), "Shop · WhatsApp");
  assert.equal(await shopRow.locator(".order-customer small").textContent(), "Contact details are in the WhatsApp chat");
  assert.deepEqual(await shopRow.locator(".order-products .order-model").allTextContents(),
    ["WIFIGATE Private home · RF", "WIFIGATE Building L"]);
  assert.ok(await page.locator(".order-move-hint").isHidden(), "Old servers do not offer drag updates");
  assert.equal(await shopRow.getAttribute("data-version"), null);
  await shopRow.click();
  const drawer = page.locator(".order-drawer");
  await drawer.locator(".order-save").waitFor();
  assert.equal(await drawer.locator(".order-party strong").textContent(), "Contact details are in the WhatsApp chat");
  assert.deepEqual(await drawer.locator(".order-allocation bdi").allTextContents(), ["HW 8.0 × 2", "HW 16.1 × 1", "HW 16.0 × 1"]);
  assert.deepEqual(await drawer.locator(".order-allocation").evaluateAll(nodes => nodes.map(node => [node.dataset.pool, node.firstChild.textContent])),
    [["main", "From boards · "], ["main", "From boards · "], ["shutter", "From roller shutter inventory · "]]);
  assert.equal(await drawer.locator(".reservations-admin-photos").count(), 0);
  assert.ok(await drawer.evaluate(el => el.scrollWidth <= el.clientWidth + 1));

  // Cancelling returns the boards: the inventory reloads after the status change.
  const before = gets;
  await drawer.locator('select[name="status"]').selectOption("cancelled");
  await drawer.locator(".order-save").click();
  await drawer.locator('[data-tone="success"]').waitFor();
  await page.waitForFunction(() => document.querySelector('.inventory-panel input[name="stock-8.0"]').value === "6");
  assert.equal(await page.locator('.inventory-panel input[name="shutter-stock-16.0"]').inputValue(), "2");
  assert.ok(gets > before);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  // A failed refresh reports the error and keeps the loaded counts editable.
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });
  failInventory = true;
  const failedBefore = gets;
  await page.locator(".order-refresh").click();
  await page.waitForFunction(() => document.querySelector(".inventory-panel .reservation-status")?.dataset.tone === "error");
  assert.ok(gets > failedBefore);
  assert.deepEqual(await inputs.evaluateAll(nodes => nodes.map(node => node.disabled)), [false, false, false]);
  assert.deepEqual(await shutterInputs.evaluateAll(nodes => nodes.map(node => node.disabled)), [false, false, false]);
  assert.ok(await save.isEnabled());
  assert.equal(await inputs.first().inputValue(), "6");
  assert.deepEqual(errors, []);
});

test("Before the server update the inventory explains itself and the orders keep working", async t => {
  const { browser, origin } = await startSite(t);
  for (const language of ["he", "en"]) await t.test(language, async () => {
    const { page, context, errors } = await scenario(browser, founder);
    t.after(() => context.close());
    await context.route("**" + base + "**", route => {
      const path = new URL(route.request().url()).pathname;
      if (path === base) return route.fulfill({ json: { ...list, items: [row(1)], counts: { ...counts, new: 1 } } });
      return route.fulfill({ status: 404, json: { error: { code: "RESERVATION_NOT_FOUND" } } });
    });
    await page.goto(origin + "/dashboard/reservations/?lang=" + language);
    const panel = page.locator(".inventory-panel");
    await panel.getByText(language === "he"
      ? "ניהול המלאי יהיה זמין אחרי עדכון השרת. שאר הדף ממשיך לעבוד כרגיל."
      : "Inventory management needs the server update. The rest of this page works as usual.").waitFor();
    assert.ok(await panel.locator(".inventory-form").isHidden());
    assert.notEqual(await panel.locator(".reservation-status").getAttribute("data-tone"), "error");
    assert.equal(await page.locator(".reservations-admin-row").count(), 1);
    assert.equal(await page.locator(".founder-panel:not(.inventory-panel) .reservation-status").textContent(), "");
    assert.deepEqual(errors, []);
  });
});

test("Founders see the money in, change an order's price and return it to the shop price", async t => {
  const { browser, origin } = await startSite(t);
  const { page, context, errors } = await scenario(browser, founder);
  t.after(() => context.close());
  page.setDefaultTimeout(6000);
  const shopPrice = { cents: 71700, source: "shop", updatedAt: null, updatedBy: null };
  const order = {
    ...shopOrder, version: 1, contact: null, address: null, notes: null, customerNote: null, adminNote: null,
    trackingNumber: null, history: [], nextStatuses: ["cancelled"], price: shopPrice,
  };
  const other = { ...row(1), version: 1, price: { cents: null, source: null, updatedAt: null, updatedBy: null } };
  const posts = [];
  let failIncome = false;
  await context.route("**" + base + "**", route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path === base) return route.fulfill({ json: {
      ...list, items: [order, other], counts: { ...counts, new: 2 }, canMoveOrders: true, pricesVersion: 1 } });
    if (path === base + "/inventory") return route.fulfill({ json: { inventory: inventoryRecord(1, {}) } });
    if (path === base + "/income") {
      if (failIncome) return route.fulfill({ status: 500, json: { error: { code: "INTERNAL" } } });
      const counted = order.status === "cancelled" ? 0 : order.price.cents;
      return route.fulfill({ json: { income: { currency: "USD", totalCents: counted, orders: 2, unpriced: 1, truncated: false } } });
    }
    if (req.method() === "POST") {
      const body = req.postDataJSON();
      posts.push(body);
      order.status = body.status;
      order.version++;
      if (body.priceCents === null) order.price = shopPrice;
      else if (body.priceCents !== undefined) order.price = {
        cents: body.priceCents, source: "founder", updatedAt: "2026-12-26T10:00:00.000Z", updatedBy: "founder@example.test" };
    }
    return route.fulfill({ json: { reservation: order } });
  });
  await page.goto(origin + "/dashboard/reservations/?lang=en");
  const total = page.locator(".order-income-value");
  const shows = value => page.waitForFunction(value => document.querySelector(".order-income-value")?.textContent === value, value);
  const rows = page.locator(".reservations-admin-row");
  await shows("$717");
  assert.equal(await page.locator(".order-income small").textContent(), "Every order that is not cancelled is counted. Orders without a price: 1");
  assert.deepEqual(await page.locator(".order-columns > span").allTextContents(),
    ["Reservation and date", "Customer", "Products", "Destination", "Price", "Status"]);
  assert.deepEqual(await rows.locator(".order-price bdi").allTextContents(), ["$717", "—"]);

  await rows.first().click();
  const drawer = page.locator(".order-drawer");
  const input = drawer.locator('input[name="price"]');
  const save = async () => {
    await drawer.locator(".order-save").click();
    await drawer.locator('[data-tone="success"]').waitFor();
  };
  await input.waitFor();
  assert.equal(await input.inputValue(), "717");
  await drawer.locator('input[name="trackingNumber"]').fill("S1");
  await save();
  assert.equal("priceCents" in posts.at(-1), false, "Saving another field keeps the shop price");
  await input.fill("650.29");
  await save();
  assert.equal(posts.at(-1).priceCents, 65029);
  await shows("$650.29");
  assert.equal(await rows.first().locator(".order-price bdi").textContent(), "$650.29");
  assert.match(await drawer.locator('label:has(input[name="price"]) small').textContent(),
    /^Updated .+ by founder@example\.test · Clear the field to return to the shop price\.$/);
  await input.fill("-1");
  await drawer.locator(".order-save").click();
  assert.equal(posts.length, 2, "A negative price is not sent");
  await input.fill("");
  await save();
  assert.equal(posts.at(-1).priceCents, null);
  await shows("$717");
  assert.equal(await input.inputValue(), "717");
  await page.keyboard.press("Escape");
  await drawer.waitFor({ state: "hidden" });

  // Cancelling takes the order out of the total and keeps its price in the row.
  await rows.first().dragTo(page.locator('[data-queue="cancelled"]'));
  await shows("$0");
  assert.equal("priceCents" in posts.at(-1), false);
  assert.match(await rows.first().locator(".order-price bdi").evaluate(node => getComputedStyle(node).textDecorationLine), /line-through/);
  failIncome = true;
  await page.locator(".order-refresh").click();
  await shows("—");
  assert.equal(await rows.count(), 2);
  assert.equal(await total.getAttribute("dir"), "ltr");
  assert.deepEqual(errors.filter(error => !/500/.test(String(error))), []);
});

test("A server without order prices shows no price and no total", async t => {
  const { browser, origin } = await startSite(t);
  const { page, context, errors } = await scenario(browser, founder);
  t.after(() => context.close());
  const paths = [];
  await context.route("**" + base + "**", route => {
    const path = new URL(route.request().url()).pathname;
    paths.push(path);
    if (path === base) return route.fulfill({ json: { ...list, items: [{ ...row(1), version: 1 }], counts: { ...counts, new: 1 } } });
    if (path === base + "/inventory") return route.fulfill({ json: { inventory: inventoryRecord(1, {}) } });
    return route.fulfill({ json: { reservation: { ...row(1), version: 1, contact: null, address: null, history: [], nextStatuses: ["cancelled"] } } });
  });
  await page.goto(origin + "/dashboard/reservations/?lang=he");
  await page.locator(".reservations-admin-row").click();
  await page.locator(".order-drawer .order-save").waitFor();
  assert.equal(await page.locator(".order-price:visible, .order-income:visible, input[name=price]").count(), 0);
  assert.ok(!paths.includes(base + "/income"));
  assert.deepEqual(errors, []);
});

async function dictionary(language) {
  if (language === "en" || language === "he") return {};
  const files = ["workspace", "dashboard", "founders"].map(dir =>
    new URL(`../assets/i18n/${dir}/${language.toLowerCase()}.json`, import.meta.url));
  return Object.assign({}, ...await Promise.all(files.map(async file => JSON.parse(await readFile(file, "utf8")))));
}

async function checkLayout(page, drawer) {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const clipped = await page.evaluate(async dialogOpen => {
      await document.fonts.ready;
      const nodes = document.querySelectorAll(dialogOpen
        ? ".order-drawer, .order-content, .order-summary, .order-product, .order-fields, .order-save, .order-privacy, .order-privacy *, .order-erase, .order-erase *"
        : ".order-income, .reservations-admin .founder-metric, .reservations-admin .founder-toolbar, .order-grid, .order-grid > *, .order-footer");
      return [document.documentElement, ...nodes]
        .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
        .map(el => el.className || el.tagName);
    }, drawer);
    assert.deepEqual(clipped, [], (drawer ? "Drawer" : "List") + " at " + width + "px");
  }
}

test("Populated orders, statuses and the edit drawer use each published locale at both widths", async t => {
  const { browser, origin } = await startSite(t);
  const { page, context, errors } = await scenario(browser, founder);
  t.after(() => context.close());
  const stages = Object.keys(counts);
  const price = { cents: 104900, source: "founder", updatedAt: "2026-12-26T10:00:00.000Z", updatedBy: "founder@example.test" };
  const items = stages.map((stage, index) => ({ ...row(index, stage), version: 1, price }));
  items[0].email = "customer-with-a-long-test-address@example.test";
  items[0].city = "Saint-Jean-Baptiste-de-la-Salle";
  items[0].items.push({ productLine: "wifigate-roller-shutter", quantity: 1 });
  const reservation = {
    ...items[0], version: 1, contact: { phone: "+972500000000", fullName: "Sample", company: "Example" },
    address: { country: "IL", city: items[0].city, postalCode: "1234567" }, notes: "Gate",
    history: [{ status: "new", at: items[0].createdAt, by: "customer" }],
    nextStatuses: ["contacted", "confirmed", "cancelled"], photoCount: 0,
  };
  const totals = Object.fromEntries(stages.map(key => [key, 1]));
  await context.route("**" + base + "**", route => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      json: path === base ? { ...list, counts: totals, items, canMoveOrders: true, pricesVersion: 1 }
        : path === base + "/income" ? { income: { currency: "USD", totalCents: 123456789, orders: 5, unpriced: 2, truncated: true } }
          : { reservation },
    });
  });
  page.setDefaultTimeout(15000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const { code } of SITE_LANGUAGES) await t.test(code, async () => {
    const copy = await dictionary(code);
    const translate = (en, he) => {
      if (code === "he") return he;
      if (code === "en") return en;
      assert.ok(copy[en], "Missing " + en + " in " + code);
      return copy[en];
    };
    const orderText = key => translate(reservationsText("en")(key), reservationsText("he")(key));
    const title = translate("Product reservations", "הזמנות מוצרים");
    await page.goto(origin + "/dashboard/reservations/?lang=" + code);
    const rows = page.locator(".reservations-admin-row");
    await rows.first().waitFor();
    assert.equal(await page.locator("html").getAttribute("dir"), RTL_LANGUAGES.has(code) ? "rtl" : "ltr");
    assert.equal(await page.locator("#platform-title").textContent(), title);
    assert.equal(await page.locator(".order-filter").textContent(), translate("All statuses", "כל הסטטוסים"));
    assert.equal(await page.locator(".order-move-hint").textContent(), orderText("moveHint"));
    assert.ok(orderText("errorStock"));
    const income = page.locator(".order-income");
    await income.getByText("$1,234,567.89").waitFor();
    assert.equal(await income.locator(".founder-caption").textContent(), translate("Total money in from orders", "סה״כ כסף נכנס מהזמנות"));
    assert.equal(await income.locator("small").textContent(), [
      translate("Every order that is not cancelled is counted.", "כולל את כל ההזמנות שלא בוטלו."),
      translate("Orders without a price: {count}", "הזמנות בלי מחיר: {count}").replace("{count}", new Intl.NumberFormat(code).format(2)),
      translate("Only the newest 5,000 orders are counted.", "נספרות רק 5,000 ההזמנות האחרונות."),
    ].join(" "));
    assert.equal(await page.locator(".order-columns .order-price").textContent(), translate("Price", "מחיר"));
    assert.deepEqual(await rows.locator(".reservation-pill").allTextContents(), stages.map(stage => orderText(statusKey(stage))));
    assert.doesNotMatch(await page.locator(".order-footer").textContent(), /\{(?:shown|total)\}/);
    await checkLayout(page, false);
    await rows.first().click();
    const drawer = page.locator(".order-drawer");
    await drawer.locator(".order-save").waitFor();
    assert.equal((await drawer.locator("h2").textContent()).replace(/[\u2066-\u2069]/g, ""),
      translate("Reservation {id}", "הזמנה {id}").replace("{id}", reservation.id));
    assert.equal(await drawer.locator(".order-save").textContent(), translate("Save update", "שמירת עדכון"));
    assert.deepEqual(await drawer.locator("form label").evaluateAll(labels => labels.map(label => label.firstChild.textContent)),
      [translate("Reservation status", "סטטוס ההזמנה"), orderText("trackingNumber"), translate("Order price (US dollars)", "מחיר ההזמנה (דולר)"),
        orderText("customerNote"), translate("Internal note for Founders", "הערה פנימית למייסדים")]);
    assert.deepEqual(await drawer.locator("option").allTextContents(),
      ["new", ...reservation.nextStatuses].map(stage => orderText(statusKey(stage))));
    await checkLayout(page, true);
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
  });
  assert.deepEqual(errors, []);
});

const erasedTime = "2026-12-20T10:00:00.000Z";
const deliveredOrder = () => ({
  ...shopOrder, version: 4, status: "delivered", fullName: "Dana Sample", phone: "+972500000000", email: "dana@example.test",
  country: "IL", city: "Haifa", photoCount: 0, erased: false, history: [], nextStatuses: ["shipped", "cancelled"],
  contact: { firstName: "Dana", lastName: "Sample", fullName: "Dana Sample", phone: "+972500000000" },
  address: { country: "IL", city: "Haifa", region: "North", street: "14 Example Road", addressLine2: "Unit 5", postalCode: "3100000" },
  notes: "Ring the bell", customerNote: "On its way", adminNote: "Internal", trackingNumber: "S1234",
  privacy: {
    purchased: true, deliveryErasedAt: null, contactErasedAt: null, erasedAt: null, hold: null,
    next: { scope: "delivery", at: "2099-04-18T09:00:00.000Z" }, eraseScopes: ["delivery", "contact"],
  },
});

// A server that applies the three customer detail routes to one shop order.
async function privacyPage(t, site, order, options = {}) {
  const run = await scenario(site.browser, { ...founder, ...options });
  t.after(() => run.context.close());
  run.page.setDefaultTimeout(6000);
  const state = { ...run, order, sent: [], fail: null, held: null };
  await run.context.route("**" + base + "**", async route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path === base) return route.fulfill({ json: {
      ...list, items: [{ ...order, phone: order.contact?.phone, city: order.address?.city }], counts: { ...counts, [order.status]: 1 }, canMoveOrders: true } });
    if (path === base + "/inventory") return route.fulfill({ json: { inventory: inventoryRecord(1, {}) } });
    if (req.method() !== "GET") {
      const action = path.split("/").at(-1), body = req.postDataJSON();
      state.sent.push([req.method(), action, body]);
      await state.held?.promise;
      if (state.fail) return route.fulfill(state.fail);
      const { version, ...input } = body;
      assert.equal(version, order.version);
      order.version++;
      if (action === "hold") {
        order.privacy.hold = input.hold ? { at: erasedTime, by: "founder@example.test" } : null;
        order.privacy.eraseScopes = input.hold ? [] : ["delivery", "contact"];
      } else if (action === "details") {
        const { firstName, lastName, phone, email, notes, ...address } = input;
        Object.assign(order, { email, notes, address, contact: { firstName, lastName, phone, fullName: [firstName, lastName].filter(Boolean).join(" ") } });
        order.fullName = order.contact.fullName;
      } else if (action === "erase") {
        Object.assign(order, { notes: null, customerNote: null, adminNote: null, trackingNumber: null });
        order.address.addressLine2 = null;
        order.privacy.deliveryErasedAt = erasedTime;
        if (input.scope !== "delivery") {
          order.privacy.contactErasedAt = erasedTime;
          order.email = order.contact.phone = null;
        }
        if (input.scope === "all") {
          Object.assign(order, { contact: null, address: { country: "IL" }, fullName: null, erased: true, nextStatuses: [] });
          order.privacy.erasedAt = erasedTime;
        }
        order.privacy.eraseScopes = [];
        order.privacy.next = null;
      } else Object.assign(order, input);
    }
    return route.fulfill({ json: { reservation: order } });
  });
  await run.page.goto(site.origin + "/dashboard/reservations/?lang=" + (options.language ?? "en"));
  state.open = async () => {
    await run.page.locator(".reservations-admin-row").click();
    await run.page.locator(".order-drawer .order-summary").waitFor();
  };
  await state.open();
  state.drawer = run.page.locator(".order-drawer");
  state.area = run.page.locator(".order-privacy");
  state.dialog = run.page.locator(".order-erase");
  state.note = state.area.locator(":scope > .reservation-status");
  return state;
}

test("Every published language has the customer detail wording, and the country list matches the order form", async () => {
  const source = await readFile(new URL("../js/reservations-copy.js", import.meta.url), "utf8");
  const english = source.slice(source.indexOf("  en: {"), source.indexOf("export const deliveryCountries"));
  const keys = [...english.matchAll(/^ {4}(\w+): "/gm)].map(([, key]) => key);
  assert.ok(keys.includes("eraseElsewhere"));
  for (const { code } of SITE_LANGUAGES) {
    const copy = await dictionary(code);
    for (const key of keys.slice(keys.indexOf("customerDetails"))) {
      if (code === "he" || code === "en") assert.ok(reservationsText(code)(key), key + " in " + code);
      else assert.ok(copy[reservationsText("en")(key, { time: "{time}" })], key + " in " + code);
      assert.doesNotMatch(reservationsText(code)(key), /[–—]/);
    }
    if (code !== "he" && code !== "en") assert.match(copy["Erased: {time}"], /\{time\}/, code);
  }
  const form = await readFile(new URL("../js/shop-shipping.js", import.meta.url), "utf8");
  const codes = form.slice(form.indexOf("const countryCodes"), form.indexOf('split(" ")')).match(/\b[A-Z]{2}\b/g);
  assert.deepEqual([...deliveryCountries], codes);
});

test("A server without customer detail routes shows no new control", async t => {
  const site = await startSite(t);
  for (const language of ["he", "en"]) {
    const order = deliveredOrder();
    delete order.privacy;
    const { area, drawer, page, errors } = await privacyPage(t, site, order, { language });
    await drawer.locator(".order-save").waitFor();
    assert.equal(await area.count(), 0);
    assert.equal(await page.locator('[role="switch"], .order-privacy-actions, .order-erase[open]').count(), 0);
    assert.ok(await drawer.getByText(order.notes).isVisible());
    assert.deepEqual(errors, []);
  }
});

test("Erasing names what is deleted in each scope, can be cancelled and keeps the keyboard in place", async t => {
  const site = await startSite(t);
  const text = reservationsText("en");
  const lists = {
    delivery: ["addressLine2", "eraseNotes", "trackingNumber"],
    contact: ["addressLine2", "eraseNotes", "trackingNumber", "scope_contact"],
    all: ["addressLine2", "eraseNotes", "trackingNumber", "scope_contact", "eraseAddress", "eraseReview"],
  };
  for (const scope of ["delivery", "contact", "all"]) await t.test(scope, async t => {
    const order = deliveredOrder();
    order.privacy.eraseScopes = scope === "all" ? ["delivery", "contact", "all"] : ["delivery", "contact"];
    const { page, area, drawer, dialog, note, sent, errors, open } = await privacyPage(t, site, order);
    assert.match(await area.locator("dl").textContent(), /^Next automatic erasureApartment, notes and tracking number · 18 Apr 2099/);
    const erase = area.getByRole("button", { name: "Erase details" });
    await erase.click();
    await page.getByRole("dialog", { name: "Erase customer details?" }).waitFor();
    assert.deepEqual(await dialog.locator("input").evaluateAll(nodes => nodes.map(node => node.value)), order.privacy.eraseScopes);
    assert.equal(await dialog.locator("input:checked").getAttribute("value"), "delivery");
    // Enter on a choice changes nothing; Cancel and Escape return to the button.
    await page.keyboard.press("Enter");
    assert.ok(await dialog.isVisible());
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await erase.evaluate(node => node === document.activeElement));
    await erase.click();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await drawer.isVisible(), "Escape closes only the confirmation");
    assert.deepEqual(sent, []);

    await erase.click();
    const label = text(scope === "contact" ? "scope_contactFull" : "scope_" + scope);
    await dialog.getByRole("radio", { name: label, exact: true }).check();
    assert.deepEqual(await dialog.locator("li").allTextContents(), lists[scope].map(key => text(key)));
    for (const key of ["eraseFinal", "eraseElsewhere"]) assert.ok(await dialog.getByText(text(key)).isVisible());
    assert.equal(await dialog.getByText(text("eraseNoReview")).count(), scope === "delivery" ? 0 : 1);
    await dialog.getByRole("button", { name: "Erase details" }).click();
    await note.getByText("The details were erased.").waitFor();
    assert.ok(await note.evaluate(node => node === document.activeElement));
    assert.deepEqual(sent, [["POST", "erase", { version: 4, scope }]]);
    assert.ok(await dialog.isHidden());
    assert.deepEqual(await area.locator("dt").allTextContents(), [label], "One row names everything one erasure removed");
    assert.match(await area.locator("dd").textContent(), /^Erased: 20 Dec 2026/);
    assert.equal(await erase.count(), 0);
    for (const gone of ["Ring the bell", "Unit 5"]) assert.equal(await drawer.getByText(gone).count(), 0);
    if (scope === "all") {
      assert.equal(await drawer.locator(".reservations-admin-erased").textContent(), "Personal details were erased from this order.");
      assert.equal(await drawer.locator(".order-party strong").textContent(), "Details unavailable");
      assert.equal(await area.locator("button, input").count(), 0);
      assert.equal(await drawer.locator(".reservations-admin-form").count(), 0);
    } else {
      await area.getByRole("button", { name: "Correct details" }).click();
      const names = await area.locator("form [name]").evaluateAll(nodes => nodes.map(node => node.name));
      assert.deepEqual(names, ["firstName", "lastName", ...(scope === "delivery" ? ["phone", "email"] : []),
        "country", "city", "street", "region", "postalCode"], "Erased details are not offered");
    }
    // Closing the order reloads its row, a moment after the drawer is hidden.
    const reloaded = page.waitForResponse(response => new URL(response.url()).pathname === base);
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    await reloaded;
    await page.locator('.reservations-admin[aria-busy="false"]').waitFor();
    const row = await page.locator(".order-customer").last().textContent();
    if (scope === "all") assert.match(row, /Personal details were erased from this order\./);
    else assert.equal(row.includes("dana@example.test"), scope === "delivery");
    assert.doesNotMatch(row, /Contact details are in the WhatsApp chat/);
    await open();
    assert.equal(await note.textContent(), "");
    assert.deepEqual(errors, []);
  });
});

test("Correcting details and pausing erasure keep the draft of the order form", async t => {
  const site = await startSite(t);
  const order = deliveredOrder();
  const { page, area, drawer, note, sent, errors } = await privacyPage(t, site, order);
  const adminNote = drawer.locator('textarea[name="adminNote"]');
  await adminNote.fill("Draft");
  const hold = area.getByRole("switch", { name: "Pause erasure" });
  assert.equal(await hold.getAttribute("aria-describedby"), "order-hold-hint");
  await hold.focus();
  await page.keyboard.press("Space");
  await area.getByText("founder@example.test").waitFor();
  assert.ok(await hold.isChecked());
  assert.ok(await hold.evaluate(node => node === document.activeElement));
  assert.equal(await note.textContent(), "Saved.");
  assert.equal(await area.getByRole("button", { name: "Erase details" }).count(), 0);

  const correct = area.getByRole("button", { name: "Correct details" });
  await correct.click();
  const form = area.locator("form");
  assert.deepEqual(await form.locator("[name]").evaluateAll(nodes => nodes.map(node => [node.name, node.value, node.required])), [
    ["firstName", "Dana", true], ["lastName", "Sample", false], ["phone", "+972500000000", true], ["email", "dana@example.test", true],
    ["country", "IL", true], ["city", "Haifa", true], ["street", "14 Example Road", true], ["addressLine2", "Unit 5", false],
    ["region", "North", false], ["postalCode", "3100000", false], ["notes", "Ring the bell", false],
  ]);
  assert.ok(await form.locator('[name="firstName"]').evaluate(node => node === document.activeElement));
  await form.getByRole("button", { name: "Cancel" }).click();
  assert.equal(await form.count(), 0);
  assert.ok(await correct.evaluate(node => node === document.activeElement));
  await correct.click();
  await form.locator('[name="phone"]').fill("12");
  await form.getByRole("button", { name: "Save" }).click();
  assert.equal(sent.length, 1, "An invalid phone is not sent");
  await form.locator('[name="phone"]').fill("+972 50 111 1111");
  await form.locator('[name="lastName"]').fill("  ");
  await form.locator('[name="notes"]').fill("");
  await form.locator('[name="city"]').fill(" Acre ");
  await form.getByRole("button", { name: "Save" }).click();
  await note.getByText("Saved.").waitFor();
  assert.deepEqual(sent[1], ["PUT", "details", {
    version: 5, firstName: "Dana", lastName: null, phone: "+972 50 111 1111", email: "dana@example.test", country: "IL", city: "Acre",
    street: "14 Example Road", addressLine2: "Unit 5", region: "North", postalCode: "3100000", notes: null,
  }]);
  assert.match(await drawer.locator(".order-summary").textContent(), /\+972 50 111 1111.*Acre/);
  assert.ok(await drawer.locator(".order-note").isHidden());
  assert.equal(await adminNote.inputValue(), "Draft");
  await hold.click();
  await area.getByRole("button", { name: "Erase details" }).waitFor();
  assert.deepEqual(sent.map(([method, action, body]) => [method, action, body.version, body.hold]),
    [["PUT", "hold", 4, true], ["PUT", "details", 5, undefined], ["PUT", "hold", 6, false]]);
  await drawer.locator(".reservations-admin-form .order-save").click();
  await drawer.locator('.reservations-admin-form [data-tone="success"]').waitFor();
  assert.equal(sent.at(-1)[2].version, 7);
  assert.equal(sent.at(-1)[2].adminNote, "Draft");
  assert.deepEqual(errors, []);
});

test("Text typed and not saved survives an order save, a partial erasure and a conflict", async t => {
  const site = await startSite(t);
  const order = deliveredOrder();
  order.price = { cents: 10000, source: "shop" };
  const server = await privacyPage(t, site, order);
  const { area, drawer, dialog, note, sent, errors } = server;
  const field = name => drawer.locator(`.reservations-admin-form:not(.order-correction) [name="${name}"]`);
  const typed = name => area.locator(`form [name="${name}"]`);

  // Saving the order keeps the open correction, with what was typed in it.
  await area.getByRole("button", { name: "Correct details" }).click();
  await typed("city").fill("Acre");
  await typed("country").selectOption("FR");
  await field("adminNote").fill("Called");
  await drawer.getByRole("button", { name: "Save update" }).click();
  await drawer.locator('.reservations-admin-form [data-tone="success"]').waitFor();
  assert.deepEqual([await typed("city").inputValue(), await typed("country").inputValue()], ["Acre", "FR"]);
  assert.equal(await field("adminNote").inputValue(), "Called");

  // A conflict brings the newer values and keeps only what was typed.
  await field("price").fill("250");
  await field("status").selectOption("shipped");
  order.version++;
  order.address.street = "15 Example Road";
  order.adminNote = "Newer";
  server.fail = { status: 409, json: { error: { code: "VERSION_CONFLICT" } } };
  await area.getByRole("button", { name: "Save" }).click();
  await note.getByText("The reservation changed in the meantime.").waitFor();
  assert.deepEqual([await typed("city").inputValue(), await typed("street").inputValue()], ["Acre", "15 Example Road"]);
  assert.deepEqual([await field("price").inputValue(), await field("status").inputValue(), await field("adminNote").inputValue()],
    ["250", "shipped", "Newer"]);
  server.fail = null;
  await area.getByRole("button", { name: "Save" }).click();
  await note.getByText("Saved.").waitFor();
  assert.deepEqual([sent.at(-1)[2].version, sent.at(-1)[2].city, sent.at(-1)[2].street], [6, "Acre", "15 Example Road"]);
  assert.equal(await area.locator("form").count(), 0);

  // A partial erasure clears its own fields and nothing else.
  await field("trackingNumber").fill("NEW1");
  await area.getByRole("button", { name: "Erase details" }).click();
  await dialog.getByRole("button", { name: "Erase details" }).click();
  await note.getByText("The details were erased.").waitFor();
  assert.deepEqual([await field("price").inputValue(), await field("status").inputValue()], ["250", "shipped"]);
  for (const name of ["trackingNumber", "customerNote", "adminNote"]) assert.equal(await field(name).inputValue(), "");
  await drawer.getByRole("button", { name: "Save update" }).click();
  await drawer.locator('.reservations-admin-form [data-tone="success"]').waitFor();
  assert.deepEqual(sent.at(-1)[2], { version: 8, status: "shipped", customerNote: null, adminNote: null, trackingNumber: null, priceCents: 25000 });
  assert.deepEqual(errors.filter(error => !/status of 409/.test(String(error))), []);
});

test("The next automatic erasure is shown only while it is ahead", async t => {
  const site = await startSite(t);
  const label = "Next automatic erasure";
  // A server that only reports what is due sends no time.
  for (const [next, deliveryErasedAt, shown] of [
    [null, null, null],
    [{ scope: "delivery", at: "2026-05-10T09:00:00.000Z" }, null, null],
    [{ scope: "contact", at: "2099-05-10T09:00:00.000Z" }, erasedTime, "Phone and email · "],
    [{ scope: "contact", at: "2099-05-10T09:00:00.000Z" }, null, "Phone, email, apartment, notes and tracking number · "],
  ]) {
    const order = deliveredOrder();
    Object.assign(order.privacy, { next, deliveryErasedAt });
    const { area, errors } = await privacyPage(t, site, order);
    const facts = area.locator("dl");
    const text = await facts.count() ? await facts.textContent() : "";
    if (shown) assert.ok(text.includes(label + shown), text);
    else assert.ok(!text.includes(label), text);
    assert.deepEqual(errors, []);
  }
});

test("Each refused change explains itself and a conflict reloads the order", async t => {
  const site = await startSite(t);
  const order = deliveredOrder();
  const server = await privacyPage(t, site, order);
  const { page, area, drawer, dialog, note, errors } = server;
  const set = (status, code) => { server.fail = status ? { status, json: { error: { code } } } : null; };
  const erase = area.getByRole("button", { name: "Erase details" });
  const send = async () => {
    await erase.click();
    await dialog.getByRole("button", { name: "Erase details" }).click();
  };
  for (const [code, message] of [
    ["VERSION_CONFLICT", "The reservation changed in the meantime. The list was updated."],
    ["RESERVATION_OPEN", "Mark the order as delivered or cancelled before erasing details."],
    ["RESERVATION_ERASED", "These details were already erased."],
    ["RETENTION_REQUIRED", "The name and address of a purchase must be kept for seven years."],
    ["RETENTION_HOLD", "Erasure is paused for this order. Turn off the pause first."],
  ]) {
    set(409, code);
    order.adminNote = "Reloaded after " + code;
    await send();
    await note.getByText(message).waitFor();
    assert.equal(await note.getAttribute("data-tone"), "error");
    assert.ok(await dialog.isHidden());
    assert.equal(await drawer.locator('textarea[name="adminNote"]').inputValue(), order.adminNote);
  }
  // Without a conflict the confirmation stays open for another try.
  for (const [status, code, message] of [
    [404, "RESERVATION_NOT_FOUND", "This reservation was not found. Refresh the list and try again."],
    [500, "INTERNAL", "Something went wrong. Please try again."],
    [400, "INVALID_REQUEST", "Something went wrong. Please try again."],
  ]) {
    set(status, code);
    await send();
    await dialog.getByText(message).waitFor();
    const confirm = dialog.getByRole("button", { name: "Erase details" });
    assert.ok(await confirm.isEnabled());
    assert.ok(await confirm.evaluate(node => node === document.activeElement));
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
  }
  const hold = area.getByRole("switch");
  await hold.click();
  await note.getByText("Something went wrong.").waitFor();
  assert.ok(!await hold.isChecked(), "A failed switch returns to the stored value");
  set(400, "INVALID_REQUEST");
  await area.getByRole("button", { name: "Correct details" }).click();
  await area.locator('form [name="city"]').fill("Acre");
  await area.getByRole("button", { name: "Save" }).click();
  await area.getByText("Some details are not valid. Check them and try again.").waitFor();
  assert.equal(await area.locator('form [name="city"]').inputValue(), "Acre");

  // Nothing else can be sent, and Escape does not hide an erasure on its way.
  await area.getByRole("button", { name: "Cancel" }).click();
  set();
  server.held = Promise.withResolvers();
  await send();
  await dialog.getByText("Saving…").waitFor();
  assert.equal(await page.locator(".order-content :is(button,input,select,textarea):enabled, .order-erase :is(button,input):enabled").count(), 0);
  await page.keyboard.press("Escape");
  assert.ok(await dialog.isVisible());
  // Escape pressed often enough still closes it, so a failure is told in the order.
  for (let press = 0; press < 50 && await dialog.isVisible(); press++) await page.keyboard.press("Escape");
  assert.ok(await dialog.isHidden());
  assert.ok(await drawer.isVisible());
  set(500, "INTERNAL");
  server.held.resolve();
  await note.getByText("Something went wrong.").waitFor();
  assert.equal(await note.getAttribute("data-tone"), "error");
  assert.ok(await note.evaluate(node => node === document.activeElement));

  set();
  server.held = Promise.withResolvers();
  await send();
  await dialog.getByText("Saving…").waitFor();
  server.held.resolve();
  await note.getByText("The details were erased.").waitFor();
  assert.deepEqual(errors.filter(error => !/status of (?:400|404|409|500)/.test(String(error))), []);
});

test("Open, paused and erased orders explain themselves in Hebrew and fit phone and desktop", async t => {
  const site = await startSite(t);
  const open = { ...deliveredOrder(), status: "new" };
  Object.assign(open.privacy, { next: null, eraseScopes: [] });
  const first = await privacyPage(t, site, open, { language: "he" });
  await first.area.getByText("לפני מחיקת הפרטים, סמנו את ההזמנה כנמסרה או כבוטלה.").waitFor();
  assert.equal(await first.area.getByRole("button", { name: "מחיקת פרטים" }).count(), 0);
  assert.ok(await first.area.getByRole("button", { name: "תיקון פרטים" }).isVisible());

  const erased = { ...deliveredOrder(), erased: true, contact: null, email: null, fullName: null, notes: null, address: { country: "IL" }, nextStatuses: [] };
  Object.assign(erased.privacy, { deliveryErasedAt: "2026-10-01T10:00:00.000Z", contactErasedAt: erasedTime, erasedAt: erasedTime, next: null, eraseScopes: [] });
  const second = await privacyPage(t, site, erased, { language: "he" });
  assert.equal(await second.page.locator(".order-customer small").textContent(), "הפרטים האישיים נמחקו מההזמנה הזאת.");
  assert.equal(await second.drawer.locator(".reservations-admin-erased").textContent(), "הפרטים האישיים נמחקו מההזמנה הזאת.");
  assert.doesNotMatch(await second.drawer.textContent(), /החשבון נמחק|פרטי הקשר בשיחת/);
  assert.deepEqual(await second.area.locator("dt").allTextContents(), ["דירה, הערות ומספר משלוח", "כל הפרטים האישיים"]);

  for (const language of ["he", "ar", "de", "fr", "ru", "te"]) {
    const order = deliveredOrder();
    order.privacy.eraseScopes = ["delivery", "contact", "all"];
    const { page, area, dialog, errors, drawer } = await privacyPage(t, site, order, { language });
    assert.equal(await page.locator("html").getAttribute("dir"), RTL_LANGUAGES.has(language) ? "rtl" : "ltr");
    await checkLayout(page, true);
    await area.locator(".order-privacy-actions button").first().click();
    await checkLayout(page, true);
    if (process.env.WIFIGATE_RESERVATIONS_UX_SCREENSHOTS) {
      await area.scrollIntoViewIfNeeded();
      await page.screenshot({ path: process.env.WIFIGATE_RESERVATIONS_UX_SCREENSHOTS + "/correct-" + language + ".png" });
    }
    await area.locator("form button").last().click();
    await area.locator(".order-erase-open").click();
    await dialog.locator("input").last().check();
    await checkLayout(page, true);
    if (process.env.WIFIGATE_RESERVATIONS_UX_SCREENSHOTS)
      for (const width of [320, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.screenshot({ path: process.env.WIFIGATE_RESERVATIONS_UX_SCREENSHOTS + `/erase-${language}-${width}.png` });
      }
    await page.keyboard.press("Escape");
    if (process.env.WIFIGATE_RESERVATIONS_UX_SCREENSHOTS) {
      await drawer.evaluate(node => { node.scrollTop = node.scrollHeight; });
      await page.screenshot({ path: process.env.WIFIGATE_RESERVATIONS_UX_SCREENSHOTS + `/area-${language}.png` });
    }
    assert.deepEqual(errors, []);
  }
});
