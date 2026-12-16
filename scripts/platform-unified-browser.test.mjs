import test from "node:test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

const admin = { platformRole: "admin", admin: true, enrolled: true, verified: true, manager: "active", pay: "active" };

async function mockDirectory(context) {
  const organizations = [];
  await context.route("**/api/v1/platform/directory?*", route => {
    const product = new URL(route.request().url()).searchParams.get("product");
    return route.fulfill({ json: {
      counts: { admins: 1, users: 2, total: 3 },
      ...(product === "all" ? { productCounts: { host: 2, pay: 1, manager: 3 } } : {}),
      items: [],
      nextCursor: null,
    } });
  });
  await context.route("**/api/v1/platform/directory/organization-overview?*", route => {
    const product = new URL(route.request().url()).searchParams.get("product");
    organizations.push(product);
    return route.fulfill({ json: {
      items: [{ id: product + "-org", name: "Example " + product, status: "active", products: { [product]: "active" } }],
      complete: true,
      basis: "provisioned-organizations",
    } });
  });
  return organizations;
}

test("central management shows product filters before the list and keeps the organization filter across products", async t => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"]) for (const width of [390, 1440]) await t.test(`${language}/${width}`, async t => {
    const { context, page, errors } = await scenario(browser, { ...admin, viewport: { width, height: 1000 } });
    t.after(() => context.close());
    const requests = await mockDirectory(context);
    await page.goto(origin + "/dashboard/platform/?product=manager" + (language === "he" ? "&lang=he" : ""));
    const root = page.locator("#platform-admin-management");
    await page.locator('#platform-admin-management[aria-busy="false"]').waitFor();
    assert.deepEqual(await root.locator(".platform-admin-counts strong").allTextContents(), ["1", "2", "3"]);
    const products = root.locator(".platform-admin-products");
    const list = root.locator(".platform-admin-workbench");
    assert.ok((await products.boundingBox()).y < (await list.boundingBox()).y);

    // The profile can list an entitled Pay plan. Its workspace is closed, so a
    // Pay count from the directory must not create a selectable product here.
    const filters = products.locator("button[data-product]");
    assert.deepEqual(await filters.evaluateAll(nodes => nodes.map(n => n.dataset.product)), ["host", "manager"]);
    assert.deepEqual(await filters.locator(".platform-admin-product-count").allTextContents(), ["2", "3"]);
    assert.equal(await products.locator('[data-product="manager"]').getAttribute("aria-pressed"), "true");
    assert.equal(await products.locator('[data-product="host"]').getAttribute("aria-pressed"), "false");
    const [host, manager] = await Promise.all([filters.nth(0).boundingBox(), filters.nth(1).boundingBox()]);
    if (width > 600) {
      assert.ok(host.x + host.width <= manager.x, "Host precedes Manager from the left in both directions");
    } else {
      assert.ok(host.y + host.height <= manager.y, "Product filters stack on narrow screens");
    }

    const orgFilter = root.locator('[data-role="organizations"]');
    await orgFilter.click();
    for (const [index, product] of ["manager", "host", "manager"].entries()) {
      const filter = products.locator(`button[data-product="${product}"]`);
      if (index) await filter.click();
      await root.getByRole("heading", { name: "Example " + product, exact: true }).waitFor();
      assert.equal(await root.locator(".platform-admin-organization").count(), 1);
      assert.equal(await root.locator(".platform-admin-revenue").isVisible(), false);
      assert.equal(await filter.getAttribute("aria-pressed"), "true");
      assert.equal(await orgFilter.getAttribute("aria-pressed"), "true");
      // Founder status is platform-wide, not a role granted by a product.
      assert.equal(await root.locator('[data-role="admin"]').innerText(), language === "he" ? "מייסדים" : "Founders");
    }
    assert.deepEqual(requests, ["manager", "host", "manager"]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    if (process.env.WIFIGATE_UNIFIED_SCREENSHOTS) {
      await mkdir(process.env.WIFIGATE_UNIFIED_SCREENSHOTS, { recursive: true });
      await root.screenshot({ path: `${process.env.WIFIGATE_UNIFIED_SCREENSHOTS}/central-${language}-${width}.png` });
    }
    assert.deepEqual(errors, []);
  });
});

const legacyRoutes = [
  ["/dashboard/host/overview/", "host"],
  ["/dashboard/host/?view=Overview", "host"],
  ["/dashboard/manager/platform/", "manager"],
];

test("legacy Host and Manager links keep the requested product and locale in central management", async t => {
  const { origin, browser } = await startSite(t);
  const { context, page, errors } = await scenario(browser, admin);
  t.after(() => context.close());
  await mockDirectory(context);
  for (const language of ["he", "en", "ar", "pt-br"]) for (const [path, product] of legacyRoutes) {
    const old = new URL(path, origin);
    if (language !== "en") old.searchParams.set("lang", language);
    await page.goto(old.href);
    await page.waitForURL(url => url.pathname === "/dashboard/platform/", { timeout: 8000 });
    const destination = new URL(page.url());
    assert.equal(destination.searchParams.get("product"), product);
    assert.equal(destination.searchParams.get("lang")?.toLowerCase() ?? "en", language);
    assert.equal(destination.searchParams.has("view"), false);
    await page.locator(`#platform-admin-management button[data-product="${product}"][aria-pressed="true"]`).waitFor();
    assert.equal(await page.locator("html").getAttribute("lang"), language === "pt-br" ? "pt-BR" : language);
  }
  assert.deepEqual(errors, []);
});

test("legacy Pay administration returns to the localized profile and leaves Pay closed even for founders", async t => {
  const { origin, browser } = await startSite(t);
  const { context, page, errors } = await scenario(browser, admin);
  t.after(() => context.close());
  for (const language of ["he", "en", "ar", "pt-br"]) {
    const query = language === "en" ? "" : "?lang=" + language;
    await page.goto(origin + "/dashboard/pay/platform/" + query);
    await page.waitForURL(origin + "/dashboard/" + query, { timeout: 8000 });
    const pay = page.locator('#product-grid .product-tile[data-product="pay"]');
    await pay.waitFor({ state: "attached" });
    assert.equal(await pay.getAttribute("data-state"), "unavailable");
    assert.equal(await pay.locator(".profile-plan-footer button").isDisabled(), true);
    assert.equal(await pay.locator('a[href*="/dashboard/pay/"]').count(), 0);
    assert.equal(await page.locator("#platform-admin-management").isVisible(), false);
  }
  assert.deepEqual(errors, []);
});

test("legacy management links cannot grant platform access or bypass founder verification", async t => {
  const { origin, browser } = await startSite(t);
  for (const state of [{ ...admin, platformRole: null }, { ...admin, verified: false }]) {
    const { context, page, errors } = await scenario(browser, state);
    try {
      const requests = [];
      page.on("request", request => {
        if (new URL(request.url()).pathname.startsWith("/api/v1/platform/directory")) requests.push(request.url());
      });
      for (const [path] of legacyRoutes) {
        await page.goto(origin + path);
        await page.waitForURL(url => url.pathname === "/dashboard/platform/", { timeout: 8000 });
        if (state.platformRole) {
          await page.locator("#platform-security #verify-session").waitFor();
        } else {
          await page.locator("#platform-status").filter({ hasText: "This page is available to Founders only." }).waitFor();
        }
        assert.equal(await page.locator("#platform-admin-management").isVisible(), false);
      }
      assert.deepEqual(requests, []);
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
});

test("Host workspace has no product platform-management entry", async t => {
  const { origin, browser } = await startSite(t);
  const { context, page, errors } = await scenario(browser, admin);
  t.after(() => context.close());
  await page.goto(origin + "/dashboard/host/?lang=he");
  await page.locator('#host-management[data-loading="false"]').waitFor();
  assert.equal(await page.locator(".host-platform-entry").count(), 0);
  assert.equal(new URL(page.url()).pathname, "/dashboard/host/");
  assert.deepEqual(errors, []);
});
