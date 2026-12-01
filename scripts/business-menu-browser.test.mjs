import test from "node:test";
import assert from "node:assert/strict";
import { startSite } from "./platform-test-fixtures.mjs";
import { SITE_LANGUAGES } from "./site-languages.mjs";
import { isPageHidden } from "../js/hidden-pages.js";

// The "For Business" product panel: hover with a short leave tolerance,
// keyboard focus, Escape, start-edge alignment in both directions, and the
// indented product links in the collapsed menu. "Use Cases" is a panel of the
// same kind, listing the use-case pages.
const BUSINESS = "[data-nav-group='automation']", CASES = "[data-nav-group='solutions']";
// The shared fixture serves directories below the root; the root page is
// requested as /index.html.
const consent = () => localStorage.setItem("wifigate-cookie-consent-v1", JSON.stringify({ version: 1, analytics: false, savedAt: Date.now() }));
async function newPage(browser, origin, options) {
  const context = await browser.newContext(options);
  await context.addInitScript(consent);
  await context.route("**/*", route =>
    route.request().resourceType() === "media" || new URL(route.request().url()).origin !== origin ? route.abort() : route.continue());
  return { context, page: await context.newPage() };
}
const panelState = (page, selector = BUSINESS) => page.evaluate(selector => {
  const group = document.querySelector(selector), panel = group.querySelector(".nav__submenu");
  const list = panel.querySelector(".nav__submenu-list").getBoundingClientRect(), link = group.querySelector(".nav__group-link").getBoundingClientRect();
  const header = document.querySelector(".site-header").getBoundingClientRect();
  const style = getComputedStyle(panel);
  return { open: style.opacity === "1" && style.pointerEvents === "auto", list: { left: list.left, right: list.right, top: list.top }, link: { left: link.left, right: link.right }, headerBottom: header.bottom, viewport: innerWidth };
}, selector);
const waitOpen = (page, open, selector = BUSINESS) => page.waitForFunction(([expected, selector]) => {
  const style = getComputedStyle(document.querySelector(`${selector} .nav__submenu`));
  return (style.opacity === "1" && style.pointerEvents === "auto") === expected;
}, [open, selector]);

// The For Business products in menu order; a hidden page (js/hidden-pages.js)
// leaves the menu, and its address is a redirect without the header.
const PRODUCTS = [["WIFIGATE Manager", "wifigate-manager"], ["WIFIGATE Host", "wifigate-host"]].filter(([, key]) => !isPageHidden(key));

test("desktop header opens the For Business panel on hover and keyboard focus", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page } = await newPage(browser, origin, { viewport: { width: 1440, height: 900 } });
  t.after(() => context.close());
  const paths = ["/index.html", "/he/", "/ar/", "/he/wifigate-host/", "/shop/", "/privacy-policy/", "/he/electric-gates/"]
    .filter(path => !isPageHidden(path.split("/").filter(Boolean).at(-1)));
  for (const path of paths) await t.test(path, async () => {
    await page.goto(origin + path, { waitUntil: "load" });
    await page.mouse.move(5, 600);
    assert.equal((await panelState(page)).open, false, "closed at rest");
    const link = page.locator(`${BUSINESS} .nav__group-link`);
    await link.hover();
    await waitOpen(page, true);
    const state = await panelState(page);
    const rtl = await page.evaluate(() => document.documentElement.dir === "rtl");
    assert.ok(Math.abs(state.list.top - state.headerBottom) <= 8, "panel starts at the header edge");
    if (rtl) assert.ok(state.list.right >= state.link.right && state.list.right - state.link.right <= 16, "RTL: panel aligned to the item's right (start) edge");
    else assert.ok(state.list.left <= state.link.left && state.link.left - state.list.left <= 16, "LTR: panel aligned to the item's left (start) edge");
    assert.ok(state.list.left >= 0 && state.list.right <= state.viewport, "panel stays on screen");
    // Moving down into the panel keeps it open; the gap is part of the group.
    const manager = page.locator(`${BUSINESS} .nav__sublink`).first();
    const box = await manager.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
    assert.equal((await panelState(page)).open, true, "pointer can reach the panel");
    // A brief excursion outside does not close it; a real leave does.
    await page.mouse.move(box.x + box.width / 2, box.y + box.height + 30);
    await page.waitForTimeout(80);
    assert.equal((await panelState(page)).open, true, "short leave tolerance");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(400);
    assert.equal((await panelState(page)).open, true, "re-entering cancels the close");
    await page.mouse.move(5, 600);
    await waitOpen(page, false);
    // Escape closes a hover-opened panel until the pointer leaves.
    await link.hover();
    await waitOpen(page, true);
    await page.keyboard.press("Escape");
    await waitOpen(page, false);
    await page.mouse.move(5, 600);
    await link.hover();
    await waitOpen(page, true);
    await page.mouse.move(5, 600);
    await waitOpen(page, false);
    // Keyboard: focusing the link opens the panel, Tab reaches every product.
    await page.locator(`${CASES} .nav__sublink`).last().focus();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.classList.contains("nav__group-link")), true);
    await waitOpen(page, true);
    for (const [name] of PRODUCTS) {
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement.textContent), name);
    }
    await page.keyboard.press("Escape");
    await waitOpen(page, false);
    assert.equal(await page.evaluate(() => document.activeElement.classList.contains("nav__group-link")), true, "Escape returns focus to For Business");
    await page.keyboard.press("Tab");
    await waitOpen(page, true);
    for (let step = 0; step < PRODUCTS.length; step++) await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.closest(".nav__group")), null, "focus left the group");
    await waitOpen(page, false);
    // Shift+Tab back from the next item reaches the last product first.
    await page.keyboard.press("Shift+Tab");
    assert.equal(await page.evaluate(() => document.activeElement.textContent), PRODUCTS.at(-1)[0]);
    await waitOpen(page, true);
  });
});

test("For Business still navigates and the full header fits every language", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page } = await newPage(browser, origin, { viewport: { width: 1440, height: 900 } });
  t.after(() => context.close());
  await page.goto(origin + "/he/electric-gates/", { waitUntil: "load" });
  await page.locator(`${BUSINESS} .nav__group-link`).click();
  await page.waitForURL(/\/he\/#wifigate-for-business$/);
  await page.goto(origin + "/he/", { waitUntil: "load" });
  await page.locator(`${BUSINESS} .nav__group-link`).hover();
  await page.locator(".nav__sublink", { hasText: "WIFIGATE Manager" }).click();
  await page.waitForURL(/\/he\/wifigate-manager\/$/);
  for (const width of [1440, 1600, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const { code } of SITE_LANGUAGES) {
      await page.goto(`${origin}${code === "en" ? "/index.html" : `/${code.toLowerCase()}/`}`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      // The groups must not move any header control: compare with the same
      // page after replacing each group by its plain link (the earlier markup).
      const result = await page.evaluate(() => {
        const measure = () => {
          const links = [...document.querySelectorAll(".topbar-nav .nav__link")].map(element => element.getBoundingClientRect());
          return {
            controls: [...document.querySelectorAll(".nav__link, .site-login__trigger, .site-account, .site-cart__trigger, .language-selector__button, .nav__logo")].filter(element => element.getClientRects().length).map(element => { const box = element.getBoundingClientRect(); return [element.className, Math.round(box.left), Math.round(box.right), Math.round(box.top + box.height / 2)]; }),
            overflow: document.documentElement.scrollWidth > innerWidth,
            oneRow: Math.max(...links.map(box => box.top + box.height / 2)) - Math.min(...links.map(box => box.top + box.height / 2)) <= 2,
            toggleHidden: getComputedStyle(document.querySelector(".nav__toggle")).display === "none",
          };
        };
        const withGroup = measure();
        for (const group of document.querySelectorAll(".nav__group")) {
          const link = group.querySelector(".nav__group-link");
          group.replaceWith(link);
          link.classList.remove("nav__group-link");
        }
        const plain = measure();
        withGroup.controls = withGroup.controls.map(([name, ...rest]) => [name.replace(" nav__group-link", ""), ...rest]);
        return { withGroup, plain };
      });
      assert.deepEqual(result.withGroup.controls, result.plain.controls, `${code} at ${width}px: header controls unchanged`);
      assert.deepEqual({ ...result.withGroup, controls: undefined }, { overflow: false, oneRow: true, toggleHidden: true, controls: undefined }, `${code} at ${width}px`);
    }
  }
});

test("collapsed menu reveals one group at a time", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const [width, touch] of [[390, true], [1024, false], [1439, false]]) {
    const { context, page } = await newPage(browser, origin, { viewport: { width, height: 915 }, hasTouch: touch });
    t.after(() => context.close());
    for (const path of ["/index.html", "/he/", "/ar/wifigate-manager/"]) {
      await page.goto(origin + path, { waitUntil: "load" });
      await page.locator(".nav__toggle").click();
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".nav__links-wrapper")).opacity === "1");
      const label = `${path} at ${width}px`;
      const cases = page.locator('[data-nav-group="solutions"]');
      const business = page.locator('[data-nav-group="automation"]');
      assert.equal(await cases.locator('.nav__sublink').first().isVisible(), false, `${label}: use cases start closed`);
      assert.equal(await business.locator('.nav__sublink').first().isVisible(), false, `${label}: business starts closed`);
      await cases.locator('.nav__group-toggle').click();
      assert.equal(await cases.locator('.nav__group-toggle').getAttribute('aria-expanded'), 'true');
      assert.equal(await cases.locator('.nav__sublink').count(), 10);
      assert.equal(await cases.locator('.nav__sublink').first().isVisible(), true);
      await business.locator('.nav__group-toggle').click();
      assert.equal(await cases.locator('.nav__sublink').first().isVisible(), false, `${label}: opening business closes use cases`);
      assert.equal(await business.locator('.nav__sublink').first().isVisible(), true);
      assert.deepEqual(await business.locator('.nav__sublink').allTextContents(), PRODUCTS.map(([name]) => name));
      await business.locator('.nav__group-toggle').click();
      assert.equal(await business.locator('.nav__sublink').first().isVisible(), false, `${label}: second click closes business`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${label}: no horizontal overflow`);
    }
    if (touch) {
      await page.goto(origin + "/he/", { waitUntil: "load" });
      await page.locator(".nav__toggle").tap();
      await page.waitForFunction(() => getComputedStyle(document.querySelector(".nav__links-wrapper")).opacity === "1");
      await page.locator('[data-nav-group="automation"] .nav__group-toggle').tap();
      const [name, key] = PRODUCTS.at(-1);
      await page.locator(".nav__sublink", { hasText: name }).tap();
      await page.waitForURL(new RegExp(`/he/${key}/$`));
    }
  }
});

test("desktop header opens the Use Cases panel, one panel at a time", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page } = await newPage(browser, origin, { viewport: { width: 1440, height: 900 } });
  t.after(() => context.close());
  for (const path of ["/index.html", "/he/", "/de/wifigate-manager/"]) await t.test(path, async () => {
    await page.goto(origin + path, { waitUntil: "load" });
    await page.mouse.move(5, 700);
    assert.equal((await panelState(page, CASES)).open, false, "closed at rest");
    await page.locator(`${CASES} .nav__group-link`).hover();
    await waitOpen(page, true, CASES);
    const state = await panelState(page, CASES);
    assert.ok(Math.abs(state.list.top - state.headerBottom) <= 8, "panel starts at the header edge");
    assert.ok(state.list.left >= 0 && state.list.right <= state.viewport, "panel stays on screen");
    const rows = await page.evaluate(selector => [...document.querySelectorAll(`${selector} .nav__sublink`)].map(link => { const box = link.getBoundingClientRect(); return { top: box.top, bottom: box.bottom, text: link.textContent.trim() }; }), CASES);
    assert.equal(rows.length, 10);
    assert.ok(rows.every(row => row.text && row.bottom <= 900), "every use case is named and on screen");
    // Moving on to For Business closes this panel at once, so the two never overlap.
    await page.locator(`${BUSINESS} .nav__group-link`).hover();
    await waitOpen(page, true, BUSINESS);
    assert.equal((await panelState(page, CASES)).open, false, "only one panel is open");
    await page.mouse.move(5, 700);
    await waitOpen(page, false, BUSINESS);
  });
  await page.goto(origin + "/he/", { waitUntil: "load" });
  await page.locator(`${CASES} .nav__group-link`).hover();
  await waitOpen(page, true, CASES);
  await page.locator(`${CASES} .nav__sublink`).first().click();
  await page.waitForURL(/\/he\/residential-buildings\/$/);
  assert.equal(await page.locator(`${CASES} .nav__sublink[aria-current='page']`).count(), 1, "the current use case is marked");
});
