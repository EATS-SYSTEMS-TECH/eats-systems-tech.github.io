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
      assert.equal(await page.locator(".reservations-admin .founder-metric").count(), 3);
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
  assert.deepEqual(await page.locator(".reservations-admin .founder-value").allTextContents(), ["8", "1", "1"]);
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
    /Roller shutter products \(Roller shutter S, Roller shutter M, Roller shutter L\) use only the roller shutter inventory; all other products use only the hardware inventory\./);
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
  assert.ok(await save.isEnabled());

  // Shop orders: source badge, cart names with RF, no contact fields.
  const shopRow = page.locator(".reservations-admin-row").first();
  assert.equal(await shopRow.locator(".order-source").textContent(), "Shop · WhatsApp");
  assert.equal(await shopRow.locator(".order-customer small").textContent(), "Contact details are in the WhatsApp chat");
  assert.deepEqual(await shopRow.locator(".order-products > span > bdi:first-child").allTextContents(),
    ["WIFIGATE Private home · RF", "WIFIGATE Building L"]);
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
        : ".reservations-admin .founder-metric, .reservations-admin .founder-toolbar, .order-grid, .order-grid > *, .order-footer");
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
  const items = stages.map((stage, index) => row(index, stage));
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
  await context.route("**" + base + "**", route => route.fulfill({
    json: new URL(route.request().url()).pathname === base ? { ...list, counts: totals, items } : { reservation },
  }));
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
      [translate("Reservation status", "סטטוס ההזמנה"), orderText("trackingNumber"), orderText("customerNote"),
        translate("Internal note for Founders", "הערה פנימית למייסדים")]);
    assert.deepEqual(await drawer.locator("option").allTextContents(),
      ["new", ...reservation.nextStatuses].map(stage => orderText(statusKey(stage))));
    await checkLayout(page, true);
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
  });
  assert.deepEqual(errors, []);
});
