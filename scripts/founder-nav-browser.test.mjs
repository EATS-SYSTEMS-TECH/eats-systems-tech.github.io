import test from "node:test";
import assert from "node:assert/strict";
import { SITE_LANGUAGES, RTL_LANGUAGES } from "../js/site-languages.js";
import { localeQuery } from "../js/site-locale.js";
import { founderAreaIds } from "../js/founder-areas.js";
import { founderTopics } from "../js/founder-topics.js";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

const founder = { platformRole: "admin", admin: true, enrolled: true, verified: true, manager: "active", host: "active" };
const shots = process.env.WIFIGATE_FOUNDER_NAV_SCREENSHOTS;

async function open(page, url) {
  await page.goto(url);
  if (url.includes("/social-media/")) {
    // The first-paint loader holds this page for seven seconds. It stops early
    // when the account has no access.
    await page.locator("#social-status").evaluate(status => new Promise(done => {
      const check = () => {
        const progress = document.getElementById("social-loading-progress");
        if (progress?.value === 4 || document.querySelector("#social-access-status #social-status:not(:empty)") && /מייסדים/.test(status.textContent)) done();
        else requestAnimationFrame(check);
      };
      check();
    }));
    await page.clock.fastForward(7000);
  }
}

async function founderScenario(t, options) {
  const { origin, browser } = await startSite(t);
  const view = await scenario(browser, options);
  t.after(() => view.context.close());
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type, x-firebase-appcheck" };
  await view.context.route("**/api/v1/social-media/**", route => route.request().method() === "OPTIONS"
    ? route.fulfill({ status: 204, headers })
    : options.platformRole === "admin"
    ? route.fulfill({ headers, json: {
      stagingEnabled: true, publishingEnabled: false, uploadLimit: 12582912, captionLimit: 2200, captionRequired: false,
      mediaTypes: ["image/jpeg", "image/png", "video/mp4"], selectablePlatforms: ["youtube", "facebook"],
    } })
    : route.fulfill({ status: 403, headers, json: { error: { code: "FORBIDDEN" } } }));
  await view.page.emulateMedia({ reducedMotion: "reduce" });
  await view.page.clock.install();
  return { origin, ...view };
}

test("Every permanent founder page groups the five standard tools in every language", async t => {
  const { origin, page } = await founderScenario(t, founder);
  for (const { code } of SITE_LANGUAGES) await t.test(code, async () => {
    const query = localeQuery(code);
    const topics = founderTopics(code);
    const tiles = topics.flatMap(topic => topic.tiles).filter(tile => founderAreaIds.includes(tile.id));
    const paths = ["/dashboard/", ...tiles.map(({ id }) => `/dashboard/${id}/`)].map(path => path + query);
    for (const area of founderAreaIds) {
      await open(page, origin + `/dashboard/${area}/${query}`);
      const nav = page.locator(".founder-nav");
      await nav.waitFor();
      const links = nav.locator("a");
      assert.deepEqual(await links.evaluateAll(all => all.map(link => link.getAttribute("href"))), paths, area);
      const labels = await links.allTextContents();
      assert.deepEqual(labels.slice(1), tiles.map(tile => tile.title), area);
      assert.deepEqual(await nav.locator(".founder-nav-title").allTextContents(), topics.map(topic => topic.title));
      assert.deepEqual(await nav.getByRole("group").evaluateAll(groups => groups.map(group =>
        [...group.querySelectorAll("a")].map(link => link.dataset.founderNav)
      )), [["reservations", "factory"], ["sales", "social-media"], ["platform"]]);
      if (code === "he") assert.equal(labels[0], "דשבורד");
      else if (code !== "en") assert.ok(labels[0] && labels[0] === await nav.getAttribute("aria-label"));
      assert.deepEqual(await nav.locator("[aria-current=page]").evaluateAll(all => all.map(link => link.dataset.founderNav)), [area]);
      for (const width of [320, 390, 820, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        if (width === 320) {
          const toggle = nav.locator(".founder-nav-toggle");
          assert.equal(await toggle.getAttribute("aria-expanded"), "false");
          assert.equal(await links.first().isVisible(), false);
          await toggle.click();
        }
        const layout = await nav.evaluate(async bar => {
          await document.fonts.ready;
          const items = [...bar.querySelectorAll("a")];
          const boxes = items.map(link => link.getBoundingClientRect());
          return {
            clipped: [bar, ...bar.children, ...bar.querySelectorAll(".founder-nav-topic"), ...items]
              .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent),
            outside: boxes.some(box => box.left < -1 || box.right > innerWidth + 1 || box.height < 44),
            direction: getComputedStyle(bar).direction,
            ordered: boxes[1].bottom <= boxes[2].top || (getComputedStyle(bar).direction === "rtl"
              ? boxes[1].left >= boxes[2].right : boxes[1].right <= boxes[2].left),
            page: document.documentElement.scrollWidth - innerWidth,
          };
        });
        assert.deepEqual(layout, { clipped: [], outside: false, direction: RTL_LANGUAGES.has(code) ? "rtl" : "ltr", ordered: true, page: layout.page }, `${area} at ${width}`);
        assert.ok(layout.page <= 0, `${area} at ${width} scrolls sideways`);
        if (shots && ["he", "en", "de", "el"].includes(code)) await page.screenshot({ path: `${shots}/${code}-${area}-${width}.png` });
      }
    }
  });
});

test("Optional founder tools join their dashboard topics without changing keyboard order", async t => {
  const { origin, page, context, errors } = await founderScenario(t, { ...founder, cloudProfitabilityVersion: 1 });
  await context.route("**/api/v1/shop/availability", route => route.fulfill({ json: { reviewsVersion: 1 } }));
  const groups = [["reservations", "factory"], ["sales", "social-media", "reviews"], ["platform", "cloud-profitability"]];
  for (const area of ["reviews", "cloud-profitability", "social-media"]) {
    await open(page, origin + "/dashboard/" + area + "/?lang=he");
    const nav = page.locator(".founder-nav");
    await nav.locator('[data-founder-nav="reviews"]').waitFor();
    assert.deepEqual(await nav.locator(".founder-nav-title").allTextContents(), ["תפעול וייצור", "שיווק ומכירות", "ניהול ובקרה"]);
    assert.deepEqual(await nav.getByRole("group").evaluateAll(nodes => nodes.map(node =>
      [...node.querySelectorAll("a")].map(link => link.dataset.founderNav)
    )), groups);
    assert.equal(await nav.locator("[aria-current=page]").getAttribute("data-founder-nav"), area);
    for (const width of [320, 390, 780, 781, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      if (width === 320) await nav.locator(".founder-nav-toggle").click();
      const layout = await nav.evaluate(bar => {
        const topics = [...bar.querySelectorAll(".founder-nav-topic")];
        const links = [...bar.querySelectorAll("a")];
        return {
          rows: new Set(topics.map(node => node.getBoundingClientRect().top)).size,
          fits: links.every(node => node.offsetHeight >= 44 && node.scrollWidth <= node.clientWidth + 1 &&
            node.getBoundingClientRect().left >= 0 && node.getBoundingClientRect().right <= innerWidth),
        };
      });
      assert.deepEqual(layout, { rows: width <= 780 ? 3 : 1, fits: true }, area + "/" + width);
    }
    await nav.locator("a").first().focus();
    for (const id of groups.flat()) {
      await page.keyboard.press("Tab");
      assert.equal(await nav.locator("a:focus").getAttribute("data-founder-nav"), id);
    }
  }
  assert.deepEqual(errors, []);
});

test("Mobile founder pages start compact and open all topics with a tap or the keyboard", async t => {
  const { origin, page, context, errors } = await founderScenario(t, {
    ...founder, cloudProfitabilityVersion: 1, hasTouch: true, viewport: { width: 390, height: 844 },
  });
  await context.route("**/api/v1/shop/availability", route => route.fulfill({ json: { reviewsVersion: 1 } }));
  const nav = page.locator(".founder-nav");
  const toggle = nav.getByRole("button", { name: /תפריט מייסדים/ });
  const panel = nav.locator("#founder-nav-panel");
  const topics = founderTopics("he");
  for (const { id, title } of topics.flatMap(topic => topic.tiles)) {
    await open(page, origin + "/dashboard/" + id + "/?lang=he");
    await toggle.waitFor();
    assert.equal(await toggle.getAttribute("aria-controls"), "founder-nav-panel");
    assert.equal(await toggle.getAttribute("aria-expanded"), "false", id);
    assert.equal(await toggle.locator(".founder-nav-current").textContent(), title);
    assert.ok(await panel.isHidden());
    assert.equal(await nav.getByRole("link").count(), 0);
    assert.ok((await nav.boundingBox()).height <= 56, id);
    await toggle.tap();
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    await panel.locator('[data-founder-nav="reviews"]').waitFor();
    assert.equal(await nav.getByRole("group").count(), 3);
    assert.equal(await nav.getByRole("link").count(), 8);
    assert.equal(await nav.locator("[aria-current=page]").getAttribute("data-founder-nav"), id);
    await panel.locator(".founder-nav-title").first().tap();
    assert.ok(await panel.isVisible(), id);
    await page.locator("#product-switcher-button").tap();
    assert.equal(await toggle.getAttribute("aria-expanded"), "false", id);
    assert.ok(await panel.isHidden(), id);
    assert.ok(await page.locator(".product-switcher__popover").isVisible(), id);
    await page.keyboard.press("Escape");
    await toggle.tap();
    assert.ok(await panel.isVisible(), id);
    await toggle.tap();
    assert.ok(await panel.isHidden());
  }
  await toggle.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  assert.equal(await panel.locator("a:focus").getAttribute("data-founder-nav"), "home");
  await page.keyboard.press("Escape");
  assert.ok(await panel.isHidden());
  assert.ok(await toggle.evaluate(node => node === document.activeElement));
  await page.setViewportSize({ width: 781, height: 900 });
  assert.equal(await nav.locator(".founder-nav-toggle").isVisible(), false);
  assert.equal(await nav.getByRole("link").count(), 8);
  await page.setViewportSize({ width: 780, height: 900 });
  assert.ok(await panel.isHidden());
  await toggle.tap();
  await panel.locator('[data-founder-nav="reservations"]').tap();
  await page.waitForURL(origin + "/dashboard/reservations/?lang=he");
  await toggle.waitFor();
  assert.ok(await panel.isHidden());
  assert.deepEqual(errors, []);
});

test("Tapping below the open founder menu still activates the control under the tap", async t => {
  const { origin, page, context, errors } = await founderScenario(t, {
    ...founder, hasTouch: true, viewport: { width: 390, height: 844 },
  });
  await context.route("**/api/v1/product-reservations/admin?*", route => route.fulfill({ json: {
    items: [], counts: { new: 0, contacted: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0 },
    nextCursor: null, truncated: false,
  } }));
  await open(page, origin + "/dashboard/reservations/?lang=he");
  const toggle = page.locator(".founder-nav-toggle");
  const panel = page.locator("#founder-nav-panel");
  await toggle.tap();
  await page.locator("#platform-title").tap();
  assert.ok(await panel.isHidden());
  await toggle.tap();
  assert.ok(await panel.isVisible());
  const filter = page.locator(".order-filter");
  await filter.tap();
  assert.ok(await panel.isHidden());
  assert.equal(await filter.getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.locator("#platform-title").click();
  assert.ok(await panel.locator("a").first().isVisible());
  assert.deepEqual(errors, []);
});

test("Long navigation labels fit narrow tablets with text spacing enabled", async t => {
  const { origin, page, context } = await founderScenario(t, { ...founder, cloudProfitabilityVersion: 1 });
  await context.route("**/api/v1/shop/availability", route => route.fulfill({ json: { reviewsVersion: 1 } }));
  await open(page, origin + "/dashboard/reservations/?lang=no");
  await page.locator('.founder-nav [data-founder-nav="reviews"]').waitFor();
  await page.evaluate(() => document.documentElement.classList.add("a11y-text-spacing"));
  for (const width of [781, 820]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.locator(".founder-nav, .founder-nav-topic, .founder-nav a").evaluateAll(nodes =>
      nodes.every(node => node.scrollWidth <= node.clientWidth + 1)), String(width));
  }
});

test("The bar opens the next page in the same language", async t => {
  const { origin, page } = await founderScenario(t, founder);
  await open(page, origin + "/dashboard/reservations/?lang=he");
  await page.locator('.founder-nav [data-founder-nav="factory"]').click();
  await page.waitForURL(origin + "/dashboard/factory/?lang=he");
  await page.locator('.founder-nav [data-founder-nav="home"]').click();
  await page.waitForURL(origin + "/dashboard/?lang=he");
});

test("The bar follows the accessibility menu and stays inside the page", async t => {
  const { origin, page } = await founderScenario(t, founder);
  for (const { code } of SITE_LANGUAGES) for (const area of ["he", "en", "de", "no", "ru"].includes(code) ? ["reservations", "factory", "social-media"] : ["reservations"]) {
    await open(page, origin + `/dashboard/${area}/${localeQuery(code)}`);
    await page.locator(".founder-nav").waitFor();
    for (const setting of ["", "a11y-text-spacing", "a11y-readable-font"]) for (const width of [320, 805, 841, 860, 900, 1024, 1200]) {
      await page.setViewportSize({ width, height: 900 });
      if (width === 320 && !setting) await page.locator(".founder-nav-toggle").click();
      const result = await page.evaluate(async setting => {
        const root = document.documentElement;
        root.classList.remove("a11y-text-spacing", "a11y-readable-font");
        if (setting) root.classList.add(setting);
        await document.fonts.ready;
        const nav = document.querySelector(".founder-nav");
        const box = nav.getBoundingClientRect();
        return {
          page: root.scrollWidth - innerWidth,
          outside: [...nav.querySelectorAll("a, .founder-nav-title, .founder-nav-toggle")].some(link => link.offsetWidth &&
            (link.getBoundingClientRect().left < box.left - 1 || link.getBoundingClientRect().right > box.right + 1)),
          font: getComputedStyle(nav).fontFamily === getComputedStyle(document.body).fontFamily,
        };
      }, setting);
      const where = `${code} ${area} ${setting} ${width}`;
      assert.ok(result.page <= 0, `${where} scrolls sideways by ${result.page}`);
      assert.equal(result.outside, false, where);
      if (setting === "a11y-readable-font") assert.ok(result.font, where);
    }
  }
  await open(page, origin + "/dashboard/reservations/?lang=he");
  await page.locator(".founder-nav").waitFor();
  await page.emulateMedia({ forcedColors: "active" });
  assert.equal(await page.locator(".founder-nav-title").first().evaluate(title => getComputedStyle(title, "::after").borderBlockStartWidth), "1px");
  assert.equal(await page.locator(".founder-nav [aria-current]").evaluate(link => getComputedStyle(link).textDecorationLine), "underline");
});

for (const [name, options] of [
  ["a user", { ...founder, platformRole: null, admin: false, hostRole: "user" }],
  ["a founder without two-step verification", { ...founder, verified: false }],
]) test(`The bar stays closed for ${name}`, async t => {
  const { origin, page } = await founderScenario(t, options);
  for (const area of founderAreaIds) {
    const profile = page.waitForResponse(response => /\/api\/v1\/platform\/me/.test(response.url()));
    await open(page, origin + `/dashboard/${area}/?lang=he`);
    await profile;
    await page.locator("#product-switcher-button").waitFor();
    assert.equal(await page.locator(".founder-nav").count(), 0, area);
  }
});
