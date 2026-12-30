import assert from "node:assert/strict";
import test from "node:test";
import { scenario, startSite, waitForDashboardStartup } from "./platform-test-fixtures.mjs";

const estimate = {
  kind: "monthly-estimate", monthlyCents: 498, currency: "USD",
  lines: {
    gates: { amountCents: 249, quantity: 1 },
    dualControls: { amountCents: 0, quantity: 0 },
    groups: { amountCents: 0, quantity: 0 },
    rollerShutters: { amountCents: 249, quantity: 1 },
    organizations: { amountCents: 0, quantity: 0 },
  },
};
const founder = {
  admin: true, platformRole: "admin", manager: "active", pay: "active", host: "active",
};

async function reveal(page) {
  await page.waitForFunction(() => document.querySelector("#dashboard-loading-progress")?.value === 4);
  await page.clock.fastForward(7000);
  await waitForDashboardStartup(page);
}

async function dashboard(t, options = {}, language = "en") {
  const { origin, browser } = await startSite(t);
  const fixture = await scenario(browser, {
    host: "no-plan", manager: "active", enrolled: true, verified: true,
    productFinancials: { manager: estimate }, ...options,
  });
  t.after(() => fixture.context.close());
  const { page } = fixture;
  page.setDefaultTimeout(7500);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.goto(origin + "/dashboard/?lang=" + language);
  await reveal(page);
  return fixture;
}

async function openDrawer(page, trigger, id) {
  await page.locator(trigger).click();
  const drawer = page.locator("dialog" + id);
  await drawer.waitFor();
  assert.ok(await drawer.evaluate(node => node.matches(":modal")));
  assert.ok(await drawer.evaluate(node => node.contains(document.activeElement)));
  return drawer;
}

test("The dashboard keeps the light header and blue actions on desktop and mobile", async t => {
  const { page, errors } = await dashboard(t, founder, "he");
  const navy = "rgb(16, 31, 56)";
  const menuInk = "rgb(15, 23, 42)";
  const white = "rgb(255, 255, 255)";
  const blue = "rgb(16, 95, 241)";
  const color = (selector, property = "color") =>
    page.locator(selector).evaluate((el, key) => getComputedStyle(el)[key], property);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 1024, 390, 320]) {
    await page.setViewportSize({ width, height: width <= 740 ? 844 : 1000 });
    await page.mouse.click(1, 1);
    assert.equal(await color(".platform-header", "backgroundColor"), white);
    assert.match(await page.locator("body").evaluate(el => getComputedStyle(el, "::before").maskImage), /login-backdrop\.svg/, "the sign-in screen's network is behind the page");
    assert.equal(await color("html", "backgroundColor"), "rgb(245, 249, 255)", "the page shares the cards' pale blue");
    assert.equal(await color(".platform-header .brand img", "filter"), "none");
    for (const selector of ["#platform-language", "#product-switcher-button", "a.dashboard-website-link", ".role-guide-trigger"]) {
      assert.equal(await color(selector), navy, selector);
    }
    assert.equal(await color("#manager-profile-button"), navy);
    assert.equal(await color("#home-profile", "backgroundColor"), blue);
    assert.equal(await color("#home-costs"), blue);
    assert.equal(await color('#product-grid [data-product="manager"] .profile-plan-footer a'), blue);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    if (process.env.DASHBOARD_PREVIEW_DIR) {
      await page.screenshot({ path: `${process.env.DASHBOARD_PREVIEW_DIR}/home-he-${width}.png` });
    }
    await page.locator("#platform-language").click();
    await page.locator("#platform-language-options").waitFor();
    assert.equal(await color("#platform-language-options", "backgroundColor"), white);
    assert.equal(await color('#platform-language-options a[lang="en"]'), menuInk);
    await page.keyboard.press("Escape");
  }
  assert.deepEqual(errors, []);
});

test("A single product keeps its full-height illustration beside the details on tablets", async t => {
  const { page } = await dashboard(t, { viewport: { width: 768, height: 1024 } });
  const tile = page.locator("#product-grid .product-tile");
  const picture = await tile.locator(".home-picture").boundingBox();
  const art = await tile.locator(".home-illustration").boundingBox();
  const badge = await tile.locator(".product-state").boundingBox();
  assert.ok(Math.abs(picture.height - (await tile.boundingBox()).height) <= 2);
  assert.ok(art.y >= picture.y && art.y + art.height <= picture.y + picture.height);
  assert.ok(badge.width < picture.width / 2 && badge.y + badge.height <= art.y);
  if (process.env.DASHBOARD_PREVIEW_DIR) {
    await page.screenshot({ path: `${process.env.DASHBOARD_PREVIEW_DIR}/home-single-en-768.png` });
  }
});

test("A member can inspect itemized costs and account details, dismiss each drawer and return to the launcher", async t => {
  const { page, calls, errors } = await dashboard(t);
  assert.equal(await page.locator("#home-account, #home-billing").filter({ visible: true }).count(), 0);
  assert.equal(await page.locator(".founder-preview, #home-founders, .founder-tile").count(), 0);
  const account = await openDrawer(page, "#home-profile", "#home-account");
  assert.equal(await account.locator("#account-email").innerText(), "fixture@example.test");
  assert.ok(await account.locator("#delete-account").isVisible());
  await page.keyboard.press("Escape");
  await account.waitFor({ state: "hidden" });
  assert.equal(await page.locator("#home-profile:focus").count(), 1);

  const costs = await openDrawer(page, "#home-costs", "#home-billing");
  const rows = costs.locator(".profile-product-totals tbody tr");
  assert.equal(await rows.count(), 4);
  const shutter = rows.filter({ hasText: /roller shutters/i });
  assert.equal(await shutter.isVisible(), true);
  assert.equal(await shutter.locator('[data-personal-count="rollerShutters"]').innerText(), "1");
  assert.match(await shutter.locator('[data-personal-cost="rollerShutters"]').innerText(), /2\.49/);
  assert.match(await page.locator("#profile-subscription-total").textContent(), /4\.98/);
  await costs.locator(".home-drawer-close").click();
  assert.ok(await costs.isHidden());
  await page.locator("#product-switcher-button").click();
  await openDrawer(page, ".product-switcher__all", "#home-account");
  const bounds = await account.boundingBox();
  const x = bounds.x > 0 ? bounds.x / 2 : (bounds.width + page.viewportSize().width) / 2;
  await page.mouse.click(x, 120);
  await account.waitFor({ state: "hidden" });
  assert.deepEqual(calls.filter(call => call.method && call.method !== "GET"), []);
  assert.deepEqual(errors, []);
});

test("Manager distinguishes physical billing units from the number of items and preserves server totals", async t => {
  const pair = { ...estimate, billingUnit: "controller", physicalGates: 3, monthlyCents: 747,
    lines: { ...estimate.lines, gates: { quantity: 0, physicalGates: 0, amountCents: 0 },
      dualControls: { quantity: 1, physicalGates: 2, amountCents: 498 },
      rollerShutters: { quantity: 1, physicalGates: 1, amountCents: 249 } } };
  const { page, errors } = await dashboard(t, { productFinancials: { manager: pair } }, "he");
  const costs = await openDrawer(page, "#home-costs", "#home-billing");
  assert.match(await costs.locator('[data-personal-cost="dualControls"]').innerText(), /4\.98/);
  assert.match(await costs.locator('[data-personal-cost="rollerShutters"]').innerText(), /2\.49/);
  assert.match(await costs.locator(".profile-cost-basis").innerText(), /בקרים ייחודיים בחשבון · 3/);
  const tip = costs.locator('[data-cost-info="dualControls"]');
  await tip.getByRole("button").click();
  assert.match(await tip.getByRole("tooltip").innerText(), /פיקוד כפול כולל שני בקרים.*4\.98/);
  assert.deepEqual(errors, []);
});

test("The price explanation quotes the unit rate of the server estimate during a rollout", async t => {
  const older = { ...estimate, billingUnit: "controller", unitCents: 190, physicalGates: 2, monthlyCents: 380,
    lines: { ...estimate.lines, gates: { quantity: 0, physicalGates: 0, amountCents: 0 },
      dualControls: { quantity: 1, physicalGates: 2, amountCents: 380 },
      rollerShutters: { quantity: 0, physicalGates: 0, amountCents: 0 } } };
  const { page, errors } = await dashboard(t, { productFinancials: { manager: older } }, "en");
  const costs = await openDrawer(page, "#home-costs", "#home-billing");
  const tip = costs.locator('[data-cost-info="dualControls"]');
  await tip.getByRole("button").click();
  const text = await tip.getByRole("tooltip").innerText();
  assert.match(text, /\$1\.90 each, or \$3\.80 per month/);
  assert.doesNotMatch(text, /2\.49|4\.98/);
  assert.deepEqual(errors, []);
});

test("A role change closes a live costs drawer and discards founder controls and stale prices", async t => {
  const { page, state, errors } = await dashboard(t, founder);
  assert.equal(await page.locator("#home-founders .founder-tile:visible").count(), 5);
  const costs = await openDrawer(page, "#home-costs", "#home-billing");
  assert.equal(await costs.locator(".profile-product-totals").count(), 2);
  Object.assign(state, {
    admin: false, platformRole: null, manager: "blocked", host: "no-plan", pay: "active",
    productFinancials: { pay: { kind: "revenue", revenue: { currency: "USD", amountCents: 4567 } } },
  });
  await page.evaluate(() => window.fixtureChangeUser("another-dashboard-member"));
  await costs.waitFor({ state: "hidden" });
  await page.locator('#product-grid [data-product="pay"] [data-subscription-value="revenue"]').waitFor();
  assert.deepEqual(await page.locator("#product-grid .product-tile").evaluateAll(nodes => nodes.map(n => n.dataset.product)), ["pay"]);
  assert.equal(await page.locator("#home-billing .profile-product-totals").count(), 0);
  assert.equal(await page.locator("#home-founders, .founder-tile, .founder-preview").count(), 0);
  assert.match(await page.locator('#product-grid [data-subscription-value="revenue"]').innerText(), /45\.67/);
  assert.equal(await page.locator(".product-open").isDisabled(), true);
  assert.deepEqual(errors, []);
});

test("A founder's Hebrew mobile preview only exposes sample profile and prices, without account actions", async t => {
  const { page, calls, errors } = await dashboard(t, { ...founder, viewport: { width: 320, height: 740 } }, "he");
  await page.locator(".founder-preview__toggle").click();
  await Promise.all([
    page.waitForURL(url => url.searchParams.get("preview") === "profile"),
    page.locator(".founder-preview__action").click(),
  ]);
  await reveal(page);
  const account = await openDrawer(page, "#home-profile", "#home-account");
  assert.equal(await account.locator("#account-email").innerText(), "example@example.test");
  assert.doesNotMatch(await page.locator("body").textContent(), /fixture@example\.test/);
  assert.equal(await account.locator("#delete-account:visible, #start-enrollment:visible, #verify-session:visible").count(), 0);
  // A stale handler cannot use the real founder account while the sample is active.
  await page.evaluate(() => document.getElementById("delete-account")?.click());
  assert.equal(await page.locator("#account-delete").isVisible(), false);
  assert.ok(await page.locator("#platform-sign-out").isDisabled());
  assert.equal(await account.evaluate(node => node.scrollWidth <= node.clientWidth + 1), true);
  await account.locator(".home-drawer-close").click();
  const costs = await openDrawer(page, "#home-costs", "#home-billing");
  assert.equal(await costs.locator(".profile-product-totals").count(), 1);
  assert.match(await costs.innerText(), /2\.49/);
  assert.equal(await costs.evaluate(node => node.scrollWidth <= node.clientWidth + 1), true);
  assert.equal(calls.some(call => call.path?.startsWith("/api/v1/platform/account/")), false);
  assert.deepEqual(calls.filter(call => call.method && call.method !== "GET"), []);
  assert.deepEqual(errors, []);
});

test("Changing accounts with a deletion confirmation open clears both dialogs and the typed email", async t => {
  const { page, context, calls, errors } = await dashboard(t);
  await context.route("**/api/v1/platform/account/deletion", route => route.fulfill({
    json: {
      allowed: true, subscriptions: [{ organization: "Previous Company", product: "manager" }],
      closingOrganizations: [], memberships: 0,
    },
  }));
  const account = await openDrawer(page, "#home-profile", "#home-account");
  await account.locator("#delete-account").click();
  const confirmation = page.locator("#account-delete");
  await confirmation.getByText(/Previous Company/).waitFor();
  const email = confirmation.locator("input[name=confirmEmail]");
  await email.fill("fixture@example.test");
  await page.evaluate(() => window.fixtureChangeUser("replacement-dashboard-member"));
  await confirmation.waitFor({ state: "hidden" });
  assert.equal(await account.isHidden(), true);
  assert.equal(await email.inputValue(), "");
  assert.equal(await confirmation.locator("#account-delete-plan").textContent(), "");
  assert.equal(calls.some(call => call.method === "POST"), false);
  assert.deepEqual(errors, []);
});

test("Signing out clears the profile, plan details and privileged actions before the browser leaves the dashboard", async t => {
  const { page, context, calls, errors } = await dashboard(t, founder);
  // A 204 leaves the outgoing document available for inspection after sign-out.
  await context.route("**/login/**", route => route.fulfill({ status: 204 }));
  const account = await openDrawer(page, "#home-profile", "#home-account");
  assert.equal(await account.locator("#account-name").innerText(), "Fixture User");
  await account.locator(".home-drawer-close").click();
  await page.locator("#manager-profile-button").click();
  await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === "/login/" && response.status() === 204),
    page.locator("#platform-sign-out").click(),
  ]);
  assert.ok(calls.includes("signout"));
  assert.equal(new URL(page.url()).pathname, "/dashboard/");
  assert.doesNotMatch(await page.locator("body").textContent(), /Fixture User|fixture@example\.test/);
  assert.equal(await page.locator("#profile-details > *, .profile-product-totals, #product-grid > *").count(), 0);
  assert.equal(await page.locator("#home-founders, .founder-preview, #home-profile:visible, #home-costs:visible, dialog[open]").count(), 0);
  assert.deepEqual(errors, []);
});
