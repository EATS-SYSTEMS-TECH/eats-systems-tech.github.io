import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { SITE_LANGUAGES, RTL_LANGUAGES } from "../js/site-languages.js";
import { reservationsText, statusKey } from "../js/reservations-copy.js";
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
        ? ".order-drawer, .order-content, .order-summary, .order-product, .order-fields, .order-save"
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
