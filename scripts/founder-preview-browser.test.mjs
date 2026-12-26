import assert from "node:assert/strict";
import test from "node:test";
import { scenario, startSite, waitForDashboardStartup, openManagerExamples } from "./platform-test-fixtures.mjs";
import { unreachableMenuRows } from "./lib/open-menu-check.mjs";
import { previewBodyClasses, previewWorkspaceStyles } from "../js/founder-preview-styles.js";

const storageKey = "wifigate-founder-preview";
const founder = {
  platformRole: "admin",
  admin: true,
  enrolled: true,
  verified: true,
  manager: "active",
  pay: "active",
  host: "active",
};

async function reveal(page, minimum = true) {
  if (minimum) {
    await page.waitForFunction(() =>
      document.querySelector("#dashboard-loading-progress, #manager-loading-progress")?.value === 4);
    await page.clock.fastForward(7_000);
  }
  await waitForDashboardStartup(page);
}

async function openPreviewPage(page, destination, action) {
  await Promise.all([
    page.waitForURL(url => url.pathname === "/dashboard/" && url.searchParams.get("preview") === destination,
      { waitUntil: "commit" }),
    action.click(),
  ]);
  await reveal(page);
}

async function openPreviewControls(page) {
  const toggle = page.locator(".founder-preview__toggle");
  if (await toggle.getAttribute("aria-expanded") === "false") await toggle.click();
}

async function checkLauncherPosition(page, toggle) {
  const accessibility = page.locator("#a11y-fab");
  await accessibility.waitFor();
  const previewBox = await toggle.boundingBox();
  const accessibilityBox = await accessibility.boundingBox();
  assert.ok(previewBox && accessibilityBox);
  const gap = accessibilityBox.x - previewBox.x - previewBox.width;
  const alignment = accessibilityBox.y + accessibilityBox.height - previewBox.y - previewBox.height;
  assert.ok(gap >= 9 && gap <= 11 && Math.abs(alignment) <= 1,
    "Preview and accessibility launchers share a baseline with preview on the physical left");
  assert.ok(previewBox.x >= 10 && accessibilityBox.x + accessibilityBox.width < page.viewportSize().width,
    "Both launchers fit the viewport without clipping");
  return previewBox;
}

async function checkProfileProducts(page, products) {
  const cards = page.locator("#profile-subscriptions .product-tile:visible");
  assert.deepEqual(await cards.evaluateAll(nodes => nodes.map(card => card.dataset.product)), products);
  const switcher = page.locator("#product-switcher");
  const button = switcher.locator("#product-switcher-button");
  await button.press("ArrowDown");
  assert.deepEqual(await switcher.getByRole("option").evaluateAll(nodes => nodes.map(option => option.dataset.productOption)), products);
  assert.equal(await switcher.locator('a[aria-current="page"]').isVisible(), true);
  if (!products.length) assert.equal(await switcher.getByRole("listbox").count(), 0);
  if (products.includes("pay")) {
    const pay = switcher.locator('[data-product-option="pay"]');
    assert.equal(await pay.getAttribute("aria-disabled"), "true");
    const payOpen = page.locator('#profile-subscriptions [data-product="pay"] > .profile-plan-footer > button.product-open');
    assert.equal(await payOpen.isVisible(), true);
    assert.equal(await payOpen.isDisabled(), true);
  }
  await page.keyboard.press("Escape");
}

test("Founders can explore regular Profile, Manager, Host and Pay with only sample data", { timeout: 75_000 }, async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context, errors } = await scenario(browser, {
    ...founder, mobile: true, hasTouch: true,
  });
  t.after(() => context.close());
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  const source = `${origin}/dashboard/?lang=he&from=preview-test#start`;
  await page.goto(source);
  await reveal(page);

  const preview = page.locator(".founder-preview");
  const toggle = preview.locator(".founder-preview__toggle");
  const help = preview.locator(".founder-preview__help");
  const controls = id => preview.locator(`input[value="${id}"]`);
  const previewPages = preview.locator(".founder-preview__pages");
  const choice = id => previewPages.locator(`a[href$="preview=${id}"]`);
  const button = preview.locator(".founder-preview__action");
  assert.equal(await preview.getAttribute("data-founder-preview"), "ready");
  assert.equal(await page.locator(".dashboard-founder-tag").isVisible(), true);
  const previewBox = await checkLauncherPosition(page, toggle);
  const chevron = toggle.locator(".founder-preview__chevron");
  const transform = () => chevron.evaluate(node => getComputedStyle(node).transform);
  assert.equal(await transform(), "none");
  await toggle.click();
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  assert.equal(await transform(), "matrix(-1, 0, 0, -1, 0, 0)");
  const panelBox = await preview.locator(".founder-preview__panel").boundingBox();
  assert.ok(panelBox && panelBox.y >= 0 && panelBox.y + panelBox.height < previewBox.y,
    "The expanded panel fits above both launchers without overlap");
  await page.keyboard.press("Escape");
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  assert.equal(await transform(), "none");
  assert.equal(await toggle.evaluate(node => node === document.activeElement), true);
  await toggle.click();
  assert.equal(await help.isVisible(), false);
  await preview.locator(".founder-preview__about").click();
  assert.equal(await help.isVisible(), true);
  assert.equal(await controls("manager").isChecked(), true);
  assert.equal(await controls("host").isChecked(), false);
  assert.equal(await controls("pay").isChecked(), false);

  const requests = [];
  const sockets = [];
  page.on("request", request => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/api/v1/")) requests.push([request.method(), pathname]);
  });
  await context.routeWebSocket("**/*", socket => {
    sockets.push(socket.url());
    socket.close();
  });

  await openPreviewPage(page, "profile", button);
  assert.equal(await preview.getAttribute("data-founder-preview"), "active");
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  await openPreviewControls(page);
  assert.equal(await choice("profile").getAttribute("aria-current"), "page");
  assert.equal(await page.locator(".dashboard-founder-tag, #home-founders, .founder-tile").count(), 0);
  assert.equal(await page.locator("#account-name").innerText(), "משתמש לדוגמה");
  assert.equal(await page.locator("#account-email").innerText(), "example@example.test");
  assert.equal(await page.locator("body").getByText("fixture@example.test", { exact: true }).count(), 0);
  assert.equal(await page.locator("#platform-sign-out").isDisabled(), true);
  await checkProfileProducts(page, ["manager"]);
  assert.equal(await choice("host").count(), 0);
  assert.equal(await choice("pay").count(), 0);

  await controls("host").check();
  await controls("pay").check();
  await checkProfileProducts(page, ["manager", "pay", "host"]);
  const plans = page.locator("#profile-subscriptions");
  assert.equal(await plans.locator('a[href^="/dashboard/manager/"], a[href^="/dashboard/host/"], a[href^="/dashboard/pay/"]').count(), 0);
  assert.equal(await plans.locator('a[aria-disabled="true"][href]').count(), 0);
  const hostOpen = plans.locator('[data-product="host"] > .profile-plan-footer')
    .getByRole("link", { name: "פתיחה", exact: true });
  assert.equal(await hostOpen.isVisible(), true);
  assert.equal(await hostOpen.getAttribute("href"), "/dashboard/?lang=he&preview=host");

  await openPreviewPage(page, "manager", plans.locator('.profile-plan-footer a[href$="preview=manager"]'));
  assert.equal(await page.locator('#manager-root .manager-shell[data-mode="workspace"]').isVisible(), true);
  assert.equal(await page.locator("#manager-root .manager-platform-entry:visible").count(), 0);
  await openManagerExamples(page);
  await page.locator('[data-example-system="example-manager-gate"] button.primary').click();
  await page.locator("#manager-root .manager-simulation-note").waitFor();
  await openPreviewControls(page);
  assert.equal(await choice("manager").getAttribute("aria-current"), "page");

  await openPreviewPage(page, "profile", choice("profile"));
  await openPreviewPage(page, "host", hostOpen);
  assert.equal(await page.locator("#host-root .founder-preview-host").isVisible(), true);
  await page.locator("#host-root .wm-more").click();
  const bookings = page.locator('#host-root [data-preview-section="bookings"]');
  await bookings.click();
  assert.equal(await bookings.getAttribute("aria-current"), "page");
  assert.equal(await page.locator("#host-root [role=tablist]").isVisible(), true);
  await openPreviewControls(page);
  assert.equal(await choice("host").getAttribute("aria-current"), "page");

  await openPreviewPage(page, "pay", choice("pay"));
  assert.equal(await page.locator(".founder-preview__page-note").isVisible(), true);
  assert.equal(await page.locator('#pay-root .pay-shell[data-mode="workspace"]').isVisible(), true);
  const payMenu = page.locator("#product-switcher-button");
  await payMenu.press("ArrowDown");
  const profile = page.locator(".product-switcher__footer").getByRole("link", { name: "הפרופיל שלי" });
  assert.equal(await profile.getAttribute("href"), "/dashboard/?lang=he&preview=profile");
  assert.equal(await profile.locator(".product-switcher__profile-arrow").isVisible(), true);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "תפקידים והרשאות", exact: true }).click();
  const guide = page.locator("dialog.role-guide");
  assert.equal(await guide.getAttribute("data-product"), "pay");
  assert.equal(await guide.locator(".role-guide__preview-toggle").count(), 0);
  await page.keyboard.press("Escape");
  // Pay has no sample systems: its preview is the workspace of an empty account.
  assert.equal(await page.locator("#pay-root .pay-empty").isVisible(), true);
  assert.equal(await page.locator("#pay-root [data-system-id]").count(), 0);
  await openPreviewControls(page);
  assert.equal(await choice("pay").getAttribute("aria-current"), "page");
  assert.equal(new URL(page.url()).searchParams.get("preview"), "pay");

  // Removing the product currently open returns the preview to Profile.
  await controls("pay").uncheck();
  await page.locator('body[data-dashboard-preview-page="profile"]').waitFor();
  assert.equal(await page.locator("#pay-root").count(), 0);
  assert.equal(await choice("pay").count(), 0);
  await checkProfileProducts(page, ["manager", "host"]);
  await controls("host").uncheck();
  await controls("manager").uncheck();
  assert.equal(await page.locator("#profile-subscriptions").isVisible(), false);
  await checkProfileProducts(page, []);

  assert.ok(requests.some(([method, path]) => method === "GET" && path === "/api/v1/platform/me"));
  assert.deepEqual(requests.filter(([method, path]) => method !== "GET" || path !== "/api/v1/platform/me"), []);
  assert.deepEqual(sockets, []);

  await Promise.all([page.waitForURL(source, { waitUntil: "commit" }), button.click()]);
  await reveal(page);
  assert.equal(await page.evaluate(key => sessionStorage.getItem(key), storageKey), null);
  assert.equal(await page.locator(".dashboard-founder-tag").isVisible(), true);
  assert.equal(await page.locator("#account-email").innerText(), "fixture@example.test");
  assert.equal(await preview.getAttribute("data-founder-preview"), "ready");

  await page.goto(`${origin}/dashboard/pay/?lang=he`, { waitUntil: "commit" });
  await page.waitForURL(`${origin}/dashboard/?lang=he`, { waitUntil: "commit" });
  await reveal(page);
  assert.equal(await page.locator("#pay-root").count(), 0);
  await page.goto(`${origin}/dashboard/pay/?lang=fr`, { waitUntil: "commit" });
  await page.waitForURL(`${origin}/dashboard/?lang=fr`, { waitUntil: "commit" });
  assert.deepEqual(errors, []);
});

test("verified Founders can launch a product preview on Manager and Host and return to the entry route", { concurrency: 2 }, async (t) => {
  const { origin, browser } = await startSite(t);
  await Promise.all(["manager", "host"].map(product => t.test(product, async (t) => {
    const { page, context, errors } = await scenario(browser, founder);
    t.after(() => context.close());
    if (product === "manager") {
      await context.route("**/api/v1/manager/me", route => route.fulfill({ json: {
        role: "admin", roles: ["admin"], account: null, organizations: [],
      } }));
    }
    await page.clock.install();
    const url = `${origin}/dashboard/${product}/?from=preview-test`;
    await page.goto(url);
    await reveal(page, product === "manager");
    const rejectCookies = page.locator("[data-cookie-reject]");
    if (await rejectCookies.isVisible()) await rejectCookies.click();
    const preview = page.locator(".founder-preview");
    await checkLauncherPosition(page, preview.locator(".founder-preview__toggle"));
    const action = preview.locator(".founder-preview__action");
    await openPreviewControls(page);
    assert.equal(await preview.locator(`input[value="${product}"]`).isChecked(), true);
    await openPreviewPage(page, product, action);
    assert.equal(await preview.getAttribute("data-founder-preview"), "active");
    assert.equal(await page.locator(`#${product}-root`).isVisible(), true);
    await Promise.all([page.waitForURL(url, { waitUntil: "commit" }), action.click()]);
    await reveal(page, product === "manager");
    assert.equal(await preview.getAttribute("data-founder-preview"), "ready");
    assert.equal(await page.evaluate(key => sessionStorage.getItem(key), storageKey), null);
    assert.deepEqual(errors, []);
  })));
});

// The place, size and shape of some parts: { selector: the sides to compare }.
const shapes = (root, parts) => root.evaluate((root, parts) => Object.entries(parts).map(([selector, sides]) => {
  const node = root.querySelector(selector), box = node.getBoundingClientRect(), style = getComputedStyle(node);
  return [selector, ...sides.map(side => side + " " + Math.round(box[side])),
    ...["position", "flexDirection", "borderRadius", "fontSize", "fontWeight"].map(key => key + " " + style[key])].join(", ");
}), parts);

// The menu, the page, the header of My systems and the guide it opens.
async function workspaceShape(page, root) {
  const workspace = await shapes(root, {
    ".manager-nav": ["x", "y", "width", "height"],
    ".manager-main": ["x", "y", "width"],
    ".wm-hero": ["x", "y", "width"],
    ".wm-hero h3": ["x", "y"],
    ".manager-personal-navigation > button": ["x", "y", "width"],
  });
  await root.locator(".wm-hero button.primary").click();
  const guide = await shapes(root.locator("dialog.manager-guide-dialog[open]"), {
    "h2": ["x", "height"],
    ".manager-setup-markers": ["x", "width", "height"],
    ".manager-setup-markers button": ["height"],
    ".manager-setup-next": ["height"],
  });
  await page.keyboard.press("Escape");
  return [...workspace, ...guide];
}

// founder-preview-styles.test.mjs compares the lists of style sheets; here the
// result is measured against Manager's page for a customer with no systems.
test("the previews of Manager and Host look like the real page and leave nothing on the dashboard", async (t) => {
  const { origin, browser } = await startSite(t);
  const sizes = { computer: { width: 1440, height: 950 }, phone: { width: 390, height: 844 } };
  const measure = async (page, root) => {
    const measured = {};
    for (const [name, viewport] of Object.entries(sizes)) {
      await page.setViewportSize(viewport);
      await page.evaluate(() => document.fonts.ready);
      measured[name] = await workspaceShape(page, root);
    }
    return measured;
  };
  const open = async (t, identity, url, prepare = async () => {}) => {
    const { page, context, errors } = await scenario(browser, identity);
    t.after(() => context.close());
    await context.addInitScript(value => localStorage.setItem("wifigate-cookie-consent-v1", value), JSON.stringify({ version: 1, analytics: false, savedAt: Date.now() }));
    await prepare(context);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.install();
    await page.goto(origin + url);
    await reveal(page);
    return { page, errors };
  };
  const reference = open(t, { manager: "active", enrolled: true, verified: true }, "/dashboard/manager/?lang=he", context =>
    context.route("**/api/v1/manager/**", route => route.fulfill({ json: new URL(route.request().url()).pathname === "/api/v1/manager/me"
      ? { role: "user", roles: ["user"], account: { id: "fixture-account" }, organizations: [] } : { items: [], nextCursor: null } })))
    .then(async ({ page, errors }) => {
      const root = page.locator("#manager-root");
      await root.locator(".wm-hero").waitFor();
      const measured = await measure(page, root);
      assert.deepEqual(errors, []);
      return measured;
    });
  // Each product has its own blue on the chosen item of the menu.
  const chosen = { manager: "rgb(233, 242, 255)", host: "rgb(234, 242, 255)" };
  await Promise.all(["manager", "host"].map(product => t.test(product, async (t) => {
    const { page, errors } = await open(t, founder, `/dashboard/?lang=he&preview=${product}`, context => context.addInitScript(key =>
      sessionStorage.setItem(key, JSON.stringify({ owner: "fixture-user", products: ["manager", "host"], returnTo: "/dashboard/" })), storageKey));
    const root = page.locator(`#${product}-root`), menu = root.locator(".manager-nav");
    assert.equal(await menu.locator('[aria-current="page"]').evaluate(node => getComputedStyle(node).backgroundColor), chosen[product]);
    // A computer opens the page with the founder's panel over its corner.
    await page.locator(".founder-preview__toggle").click();
    assert.deepEqual(await measure(page, root), await reference);
    await menu.locator(".wm-more").click();
    assert.deepEqual(await unreachableMenuRows(menu), [], "nothing of the page lies over the open menu");
    await page.keyboard.press("Escape");

    await openPreviewControls(page);
    await page.locator(`.founder-preview input[value="${product}"]`).uncheck();
    await page.locator('body[data-dashboard-preview-page="profile"]').waitFor();
    assert.deepEqual(await page.evaluate(() => ({ product: document.body.dataset.product, classes: [...document.body.classList],
      sheets: [...document.querySelectorAll('link[rel="stylesheet"]')].map(link => link.getAttribute("href")) })).then(left => ({
      product: left.product,
      classes: left.classes.filter(name => previewBodyClasses[product].includes(name)),
      sheets: left.sheets.filter(href => Object.values(previewWorkspaceStyles[product]).flat().includes(href)),
    })), { product: "", classes: [], sheets: [] });
    assert.deepEqual(errors, []);
  })));
});

test("a forged preview URL and storage grant no preview to an ineligible account", { concurrency: 3 }, async (t) => {
  const { origin, browser } = await startSite(t);
  const ineligible = {
    "Manager user": { manager: "active", host: "no-plan", enrolled: true, verified: true },
    "Manager user with a Factory grant": { factoryAccess: true, manager: "active", pay: "no-plan", host: "no-plan", enrolled: true, verified: true },
    "Founder before MFA verification": { ...founder, verified: false },
  };
  await Promise.all(Object.entries(ineligible).map(([label, identity]) => t.test(label, async (t) => {
    const { page, context, errors } = await scenario(browser, identity);
    t.after(() => context.close());
    await context.addInitScript(key => {
      sessionStorage.setItem(key, JSON.stringify({ owner: "fixture-user", products: ["manager", "pay", "host"], returnTo: "/dashboard/" }));
    }, storageKey);
    await page.clock.install();
    await page.goto(`${origin}/dashboard/?preview=pay`);
    await reveal(page);
    assert.equal(new URL(page.url()).searchParams.has("preview"), false);
    assert.equal(await page.locator(".founder-preview, [data-dashboard-preview-page], #pay-root").count(), 0);
    assert.equal(await page.locator("#account-email").innerText(), "fixture@example.test");
    assert.equal(await page.evaluate(key => sessionStorage.getItem(key), storageKey), null);
    assert.deepEqual(errors, []);
  })));
});
