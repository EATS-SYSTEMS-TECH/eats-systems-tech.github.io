import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { SITE_LANGUAGES, RTL_LANGUAGES } from "../js/site-languages.js";
import { localeQuery } from "../js/site-locale.js";
import { founderTopics } from "../js/founder-topics.js";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

const languages = SITE_LANGUAGES.map(x => x.code);
const extra = languages.filter(code => !["en", "he"].includes(code));
async function catalog(code, folder = "founders") {
  const file = new URL(`../assets/i18n/${folder}/${code.toLowerCase()}.json`, import.meta.url);
  return JSON.parse(await readFile(file, "utf8"));
}

test("Founder catalogs have the same keys and preserve interpolation tokens", async () => {
  const keys = Object.keys(await catalog("fr")).sort();
  const parameters = text => (text.match(/\{[\w]+\}/g) || []).sort();
  for (const code of extra) {
    const copy = await catalog(code);
    assert.deepEqual(Object.keys(copy).sort(), keys, code);
    for (const [key, value] of Object.entries(copy)) {
      assert.ok(value.trim() && !value.includes("\uFFFD"), code + ": " + key);
      assert.deepEqual(parameters(value), parameters(key), code + ": " + key);
    }
  }
});

const founder = { platformRole: "admin", admin: true, enrolled: true, verified: true, manager: "active", host: "active" };
const estimate = {
  kind: "monthly-estimate", currency: "USD", physicalGates: 1, monthlyCents: 249,
  lines: { gates: { amountCents: 249 }, dualControls: { amountCents: 0 }, groups: { amountCents: 0 }, organizations: { amountCents: 0 } },
};
const people = ["Sample customer", "Alex", "Sam", "Dana", "Robin"].map((name, i) => ({
  name, role: i ? "user" : "admin", identityStatus: "verified", billingExempt: !i,
  email: i ? "customer-with-a-long-email-" + i + "@example.test" : "admin@example.test",
  products: {
    host: { state: "active", role: "user", financials: estimate },
    manager: { state: "active", role: "user", financials: estimate },
    pay: { state: "active" },
  },
}));

async function checkWidth(page, open) {
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 940 });
    const overflow = await page.evaluate(async open => {
      await document.fonts.ready;
      const nodes = document.querySelectorAll(open
        ? ".directory-drawer, .directory-summary, .platform-admin-access, .directory-sensitive"
        : ".platform-header, .founder-nav, .platform-heading, .founder-metric, .founder-toolbar, .directory-finder, .directory-row, .directory-footer");
      return [document.documentElement, ...nodes]
        .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
        .map(el => el.className || el.tagName);
    }, open);
    assert.deepEqual(overflow, [], (open ? "Details" : "Accounts") + " at " + width);
  }
}

test("Founder navigation, production plan policy and account details in every published locale", async t => {
  const { origin, browser } = await startSite(t);
  const { page, context, errors } = await scenario(browser, founder);
  t.after(() => context.close());
  page.setDefaultTimeout(7000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const products = [];
  await context.route("**/api/v1/platform/directory?*", route => {
    products.push(new URL(route.request().url()).searchParams.get("product"));
    return route.fulfill({ json: {
      counts: { admins: 1, users: 4, total: 5 }, productCounts: { host: 5, manager: 5, pay: 5 }, items: people, nextCursor: null,
    } });
  });
  await context.route("**/api/v1/platform/directory/financials?*", route => route.fulfill({ json: {
    totals: [{ currency: "USD", amountCents: 1520 }], complete: true, billingPolicy: "subscription-owners-v2", unknownAccounts: 0,
  } }));
  for (const code of languages) await t.test(code, async () => {
    const copy = extra.includes(code)
      ? Object.assign({}, ...await Promise.all(["workspace", "dashboard", "founders"].map(folder => catalog(code, folder)))) : {};
    const tr = (english, hebrew) => code === "he" ? hebrew : code === "en" ? english : copy[english];
    await page.goto(origin + "/dashboard/platform/?product=pay&lang=" + code);
    const row = page.locator(".platform-admin-person-summary").nth(1);
    await row.waitFor();
    assert.equal(products.at(-1), "all");
    const title = tr("Platform management", "ניהול הפלטפורמה");
    assert.equal(await page.locator("#platform-title").textContent(), title);
    assert.equal(await page.locator("html").getAttribute("dir"), RTL_LANGUAGES.has(code) ? "rtl" : "ltr");
    const tiles = founderTopics(code).flatMap(topic => topic.tiles);
    const reservations = page.locator('.founder-nav [data-founder-nav="reservations"]');
    assert.equal(await page.locator(".founder-nav [aria-current=page]").textContent(), tiles.find(tile => tile.id === "platform").title);
    assert.equal(await reservations.getAttribute("href"), "/dashboard/reservations/" + localeQuery(code));
    assert.equal(await reservations.textContent(), tiles.find(tile => tile.id === "reservations").title);
    await page.locator(".founder-scene").evaluate(img => img.decode());
    const plan = page.locator(".platform-admin-product-select");
    assert.equal(await plan.inputValue(), "all");
    assert.equal(await plan.locator("option[value=pay]").count(), 0);
    await checkWidth(page, false);
    await row.click();
    const drawer = page.locator(".directory-drawer[open]");
    await drawer.waitFor();
    assert.equal(await drawer.locator("#directory-drawer-title").textContent(), tr("Account details", "פרטי חשבון"));
    assert.equal(await drawer.locator(".platform-admin-access").count(), 2);
    assert.doesNotMatch(await drawer.innerText(), /WIFIGATE Pay/);
    await drawer.locator(".directory-sensitive summary").click();
    await checkWidth(page, true);
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    assert.ok(await row.evaluate(el => document.activeElement === el));
    if (code === "he" || code === "en") {
      await page.locator(".platform-admin-invite").click();
      await page.locator(".platform-access-dialog").waitFor();
      assert.equal(await page.locator(".platform-access-dialog [name=product] option[value=pay]").count(), 0);
      await page.keyboard.press("Escape");
      await page.setViewportSize({ width: 390, height: 844 });
      const preview = page.locator(".founder-preview__toggle");
      await preview.focus();
      await page.keyboard.press("Enter");
      assert.equal(await preview.getAttribute("aria-expanded"), "true");
      await page.keyboard.press("Escape");
      assert.equal(await preview.getAttribute("aria-expanded"), "false");
      assert.ok((await preview.innerText()).trim());
    }
    assert.deepEqual(errors, []);
  });
});
