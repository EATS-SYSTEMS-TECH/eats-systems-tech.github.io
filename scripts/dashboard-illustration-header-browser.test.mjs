import assert from "node:assert/strict";
import test from "node:test";
import { RTL_LANGUAGES, SITE_LANGUAGES } from "../js/site-languages.js";
import { scenario, startSite, waitForDashboardStartup } from "./platform-test-fixtures.mjs";

const endpoint = "/api/v1/platform/me/illustration";
const profile = ".platform-header .dashboard-profile-button:visible";
const menu = ".platform-header .dashboard-profile-panel";
const dashboards = ["/dashboard/", "/dashboard/manager/", "/dashboard/host/"];
const managementRedirects = { "/dashboard/manager/platform/": "manager", "/dashboard/host/overview/": "host" };
const images = { neutral: "profile-neutral", woman: "profile-woman", man: "profile-security" };

async function workspace(t, browser, founder = false) {
  const { page, context, errors, state } = await scenario(browser, {
    manager: "active", host: "active", enrolled: true, verified: true,
    ...(founder ? { admin: true, platformRole: "admin", factoryAccess: true, pay: "active" } : {}),
  });
  t.after(async () => {
    await context.close();
    assert.deepEqual(errors, []);
  });
  const api = { calls: [], illustration: "woman" };
  await context.route("**" + endpoint, async route => {
    const request = route.request();
    api.calls.push(request.method());
    if (api.reply) return route.fulfill(await api.reply);
    if (request.method() === "PUT") api.illustration = request.postDataJSON().illustration;
    return route.fulfill({ json: { illustration: api.illustration } });
  });
  await context.route("**/api/v1/manager/**", route => route.fulfill({
    json: new URL(route.request().url()).pathname.endsWith("/me") ? {
      user: { uid: state.uid ?? "fixture-user", email: "fixture@example.test", name: "Fixture User" },
      role: founder ? "admin" : "user", organizations: [],
      account: founder ? null : { id: "fixture-account" }, canManageSystems: true,
    } : { items: [], nextCursor: null },
  }));
  if (founder) {
    await context.route("**/api/v1/factory/workspace", route => route.fulfill({
      json: { mode: "PROD", role: "operator", provisioning: { available: false }, stations: [] },
    }));
    await context.route("**/api/v1/platform/directory?*", route => route.fulfill({
      json: { counts: { admins: 1, users: 0, total: 1 }, productCounts: { host: 1, pay: 1, manager: 1 }, items: [], nextCursor: null },
    }));
    await context.route("**/api/v1/product-reservations/admin**", route => route.fulfill({
      json: { counts: { new: 0, contacted: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0 }, items: [], nextCursor: null },
    }));
  }
  page.setDefaultTimeout(10000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  return { page, api, state };
}

async function visit(page, origin, path, language, query = {}) {
  await page.goto(origin + path + "?" + new URLSearchParams({ lang: language, ...query }));
  const product = managementRedirects[path];
  const destination = product ? "/dashboard/platform/" : path.startsWith("/dashboard/pay/") ? "/dashboard/" : path;
  if (destination !== path) await page.waitForURL(url => url.pathname === destination);
  await page.waitForFunction(() => document.querySelector(
    "#dashboard-loading-progress, #manager-loading-progress, #host-loading-progress",
  )?.value === 4 || document.querySelector(".platform-shell")?.inert === false);
  await page.clock.fastForward(7000);
  await waitForDashboardStartup(page);
  assert.equal(new URL(page.url()).pathname, destination);
  if (product) assert.equal(new URL(page.url()).searchParams.get("product"), product);
  assert.equal(await page.locator("html").getAttribute("lang"), language);
  assert.equal(await page.locator("html").getAttribute("dir"), RTL_LANGUAGES.has(language) ? "rtl" : "ltr");
  const reject = page.locator("[data-cookie-reject]");
  if (await reject.isVisible()) await reject.click();
}

async function portrait(container, choice) {
  const img = container.locator(`img[data-profile-illustration="${choice}"]:visible`);
  await img.waitFor();
  assert.equal(await container.locator("img[data-profile-illustration]:visible").count(), 1);
  const path = await img.evaluate(async node => {
    await node.decode();
    return new URL(node.currentSrc).pathname;
  });
  assert.equal(path, `/assets/img/dashboard/${images[choice]}.webp`);
  assert.doesNotMatch(await container.innerText(), /\b(?:F|FU|W)\b/u, "no placeholder initials beside the illustration");
}

async function checkMenu(page, choice, width) {
  const button = page.locator(profile);
  await button.click();
  const panel = page.locator(menu);
  await panel.waitFor();
  assert.equal(await button.getAttribute("aria-expanded"), "true");
  await portrait(panel.locator(".dashboard-profile-identity"), choice);
  const box = await panel.boundingBox();
  assert.ok(box.x >= -1 && box.x + box.width <= width + 1, "the account menu fits the viewport");
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  assert.equal(await button.evaluate(el => el === document.activeElement), true);
}

async function checkLayout(page, width) {
  await page.setViewportSize({ width, height: width === 320 ? 740 : 950 });
  const geometry = await page.locator(profile).evaluate(async button => {
    await document.fonts.ready;
    const header = button.closest("header");
    const icon = button.querySelector("img[data-profile-illustration]");
    const a = button.getBoundingClientRect();
    const b = icon.getBoundingClientRect();
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    const actions = header.querySelectorAll(".platform-language__button, .dashboard-website-link, #product-switcher-button");
    const overlaps = Array.from(actions).some(action => {
      const box = action.getBoundingClientRect();
      return box.width && box.height && box.left < a.right - 1 && box.right > a.left + 1 &&
        box.top < a.bottom - 1 && box.bottom > a.top + 1;
    });
    return {
      visible: b.width >= 20 && b.height >= 20 && button.contains(document.elementFromPoint(x, y)),
      reachable: a.width >= 44 && a.height >= 44 && a.left >= -1 && a.right <= innerWidth + 1,
      fits: header.scrollWidth <= header.clientWidth + 1,
      overlaps,
    };
  });
  assert.deepEqual(geometry, { visible: true, reachable: true, fits: true, overlaps: false }, `header at ${width}px`);
}

async function checkPage(fixture, origin, path, language) {
  const { page, api } = fixture;
  const before = api.calls.length;
  await visit(page, origin, path, language);
  await portrait(page.locator(profile), api.illustration);
  for (const width of [320, 1440]) {
    await checkLayout(page, width);
    if (language === "en" || language === "he") await checkMenu(page, api.illustration, width);
  }
  assert.deepEqual(api.calls.slice(before), ["GET"], "all header and account views share one read per identity");
}

test("Founder pages and legacy redirects retain the profile menu and saved artwork", async t => {
  const { browser, origin } = await startSite(t);
  const fixture = await workspace(t, browser, true);
  fixture.api.illustration = "man";
  for (const path of [
    "/dashboard/platform/", "/dashboard/reservations/", ...Object.keys(managementRedirects),
    "/dashboard/pay/", "/dashboard/pay/platform/",
  ]) for (const language of ["en", "he"]) {
    await t.test(path + " " + language, () => checkPage(fixture, origin, path, language));
  }
});

test("Factory carries the profile illustration from verification into its dedicated workstation header", async t => {
  const { browser, origin } = await startSite(t);
  const fixture = await workspace(t, browser, true);
  const { page, api, state } = fixture;
  for (const code of ["en", "he"]) await t.test(code, async () => {
    state.verified = false;
    await checkPage(fixture, origin, "/dashboard/factory/", code);
    assert.ok(await page.locator("#platform-security").isVisible());
    state.verified = true;
    const before = api.calls.length;
    await visit(page, origin, "/dashboard/factory/", code);
    const bar = page.locator("#factory-workstation .topbar");
    const workstation = page.locator("#product-workspace");
    await bar.waitFor();
    assert.ok(await page.locator(".platform-header").isHidden());
    // The shared light-DOM avatar is projected into the workstation's shadow root.
    const slot = bar.locator('slot[name="operator-portrait"]');
    assert.ok(await slot.evaluate(el => el.assignedElements()[0]?.classList.contains("dashboard-profile-art")));
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      await portrait(workstation, api.illustration);
      const box = await workstation.locator("img[data-profile-illustration]").boundingBox();
      assert.ok(box.width >= 20 && box.height >= 20 && box.x >= -1 && box.x + box.width <= width + 1);
      assert.ok(await bar.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    }
    assert.deepEqual(api.calls.slice(before), ["GET"]);
  });
});

test("Pay preview shows the sample user's neutral profile without requesting founder artwork", async t => {
  const { browser, origin } = await startSite(t);
  const { page, api } = await workspace(t, browser, true);
  // Restore a preview already started by this fixture founder. The real
  // account's portrait must never be requested on the simulated page.
  await page.addInitScript(() => sessionStorage.setItem("wifigate-founder-preview", JSON.stringify({
    owner: "fixture-user", products: ["pay"], returnTo: "/dashboard/",
  })));
  for (const { code: language } of SITE_LANGUAGES) await t.test(language, async () => {
    await visit(page, origin, "/dashboard/", language, { preview: "pay" });
    await page.locator('#pay-root .pay-shell[data-mode="workspace"]').waitFor();
    assert.equal(await page.locator("#manager-profile-email").textContent(), "example@example.test");
    await portrait(page.locator(profile), "neutral");
    for (const width of [320, 1440]) {
      await checkLayout(page, width);
      if (language === "en" || language === "he") await checkMenu(page, "neutral", width);
    }
  });
  assert.deepEqual(api.calls, []);
});

test("An unavailable preference shows the neutral user icon and saving updates both portraits without refetching", async t => {
  const { browser, origin } = await startSite(t);
  const { page, api } = await workspace(t, browser);
  api.reply = { status: 503, json: { error: { code: "UNAVAILABLE" } } };
  await Promise.all([
    page.waitForResponse(r => r.url().endsWith(endpoint) && r.status() === 503),
    visit(page, origin, "/dashboard/", "he"),
  ]);
  await portrait(page.locator(profile), "neutral");
  await checkMenu(page, "neutral", page.viewportSize().width);
  delete api.reply;
  await page.locator("#home-profile").click();
  await page.locator("#profile-illustration-edit").click();
  await page.locator('#profile-illustration-picker label:has(input[value="man"])').click();
  assert.equal(await page.locator(profile + " img").getAttribute("data-profile-illustration"), "neutral");
  await page.locator("#profile-illustration-save").click();
  await page.locator("#profile-illustration-picker").waitFor({ state: "hidden" });
  await page.locator("#home-account .home-drawer-close").click();
  await portrait(page.locator(profile), "man");
  await checkMenu(page, "man", page.viewportSize().width);
  assert.deepEqual(api.calls, ["GET", "PUT"]);
});

test("An account switch clears the previous portrait before the next user's preference arrives", async t => {
  const { browser, origin } = await startSite(t);
  for (const path of dashboards) await t.test(path, async t => {
    const { page, api } = await workspace(t, browser);
    await visit(page, origin, path, "en");
    await portrait(page.locator(profile), "woman");
    const held = Promise.withResolvers();
    api.reply = held.promise;
    await Promise.all([
      page.waitForRequest(r => r.url().endsWith(endpoint)),
      page.evaluate(() => window.fixtureChangeUser("new-member")),
    ]);
    try {
      await portrait(page.locator(profile), "neutral");
    } finally {
      held.resolve({ json: { illustration: "man" } });
    }
    await portrait(page.locator(profile), "man");
    await checkMenu(page, "man", page.viewportSize().width);
    assert.deepEqual(api.calls, ["GET", "GET"]);
  });
});

// Each worker reuses its page across languages. Resize the same document to
// exercise responsive CSS without a second authentication and data load.
test("The saved header illustration fits every dashboard language on phone and desktop", { concurrency: 3 }, async t => {
  const { browser, origin } = await startSite(t);
  await Promise.all(dashboards.map(path => t.test(path, async t => {
    const fixture = await workspace(t, browser);
    for (const { code } of SITE_LANGUAGES) {
      await t.test(code, () => checkPage(fixture, origin, path, code));
    }
  })));
});
