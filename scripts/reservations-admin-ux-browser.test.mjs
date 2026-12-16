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
