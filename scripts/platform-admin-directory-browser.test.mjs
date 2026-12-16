import test from "node:test";
import { usePayDirectoryFixture } from "./platform-pay-fixture.mjs";
import assert from "node:assert/strict";
import { startSite, scenario, waitForDashboardStartup } from "./platform-test-fixtures.mjs";

async function openTools(page) {
  await page.waitForFunction(() => document.querySelector("#dashboard-loading-progress")?.value === 4);
  await page.clock.fastForward(7000);
  await waitForDashboardStartup(page);
  await page.locator(".platform-admin-tools-toggle").click();
  await page.locator("#home-founders").waitFor();
}

const estimate = {
  kind: "monthly-estimate",
  currency: "USD",
  physicalGates: 16,
  monthlyCents: 8000,
  lines: {
    gates: { amountCents: 8000 },
    dualControls: { amountCents: 0 },
    groups: { amountCents: 0 },
    organizations: { amountCents: 0 },
  },
};
const person = {
  name: "Example Customer",
  email: "customer@example.test",
  role: "user",
  identityStatus: "verified",
  products: {
    host: {
      state: "active",
      role: "user",
      plan: "GROWTH",
      financials: estimate,
    },
    manager: { state: "no-plan" },
    pay: { state: "active", financials: { kind: "revenue", revenue: null } },
  },
};

test("global admins see unique counts, estimates, product filters and pagination in Hebrew", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context, errors } = await scenario(browser, {
    platformRole: "admin",
    admin: true,
    enrolled: true,
    verified: true,
    manager: "active",
    pay: "active",
  });
  t.after(() => context.close());
  const requests = [];
  await context.route("**/api/v1/platform/directory?*", (route) => {
    const url = new URL(route.request().url());
    requests.push(url.searchParams);
    const admin = url.searchParams.get("role") === "admin";
    return route.fulfill({
      json: {
        counts: { admins: 2, users: 11, total: 13 },
        productCounts: { host: 12, pay: 3, manager: 8 },
        items: admin ? [] : [person],
        nextCursor:
          url.searchParams.has("after") || admin ? null : person.email,
      },
    });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.goto(origin + "/dashboard/?lang=he");
  await openTools(page);
  await page.locator("#platform-management-entry").waitFor();
  assert.equal(requests.length, 0, "the profile does not load the directory");
  assert.equal(
    await page.locator("#platform-admin-management").isHidden(),
    true,
  );
  await page.locator("#platform-management-entry").click();
  await page.waitForURL(origin + "/dashboard/platform/?lang=he");
  const root = page.locator("#platform-admin-management");
  await root.locator(".platform-admin-person").waitFor();
  await page
    .getByRole("heading", { name: "ניהול הפלטפורמה", exact: true })
    .waitFor();
  assert.equal(await page.locator("#platform-account-panel").isHidden(), true);
  assert.equal(await page.locator("#profile-subscriptions").isHidden(), true);
  assert.equal(
    await root.locator(".directory-drawer").isVisible(),
    false,
  );
  await root.locator(".platform-admin-person-summary").click();
  await root.locator(".directory-drawer .platform-admin-access").first().waitFor();
  assert.match(await root.textContent(), /GROWTH/);
  assert.match(await root.textContent(), /80\.00/);
  await root.locator(".directory-invite").click();
  const invite = page.locator(".platform-access-dialog");
  const address = invite.locator("input[name=email]");
  assert.equal(await address.inputValue(), person.email);
  assert.equal(await address.evaluate(input => input.readOnly), true);
  assert.equal(await invite.locator("select[name=product]").inputValue(), "manager");
  await page.keyboard.press("Escape");
  await invite.waitFor({ state: "hidden" });
  assert.ok(await root.locator(".directory-drawer").isVisible(), "cancelling a nested action keeps the details open");
  await root.locator(".directory-back").click();
  assert.equal(
    await root
      .locator(".founder-metric[data-role] strong")
      .allTextContents()
      .then((x) => x.join(",")),
    "13,2,11",
  );
  assert.deepEqual(
    await root
      .locator(".platform-admin-product-select option")
      .evaluateAll((nodes) => nodes.map((node) => node.value)),
    ["all", "host", "manager"],
  );
  assert.equal(await root.locator(".directory-finder a").count(), 0);
  assert.deepEqual(
    await root.locator(".platform-admin-product-select option:not([value=all])").allTextContents(),
    ["WIFIGATE Host · 12", "WIFIGATE Manager · 8"],
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
  );
  if (process.env.WIFIGATE_ADMIN_SCREENSHOT)
    await root.screenshot({ path: process.env.WIFIGATE_ADMIN_SCREENSHOT });
  await root.getByRole("button", { name: "טען עוד", exact: true }).click();
  await page.waitForFunction(
    () => document.querySelectorAll(".platform-admin-person").length === 2,
  );
  assert.equal(requests.at(-1).get("after"), person.email);
  await root.locator('.founder-metric[data-role="admin"]').click();
  await root.getByText("לא נמצאו חשבונות.", { exact: true }).waitFor();
  assert.equal(requests.at(-1).get("role"), "admin");
  assert.deepEqual(errors, []);
});

test("the management shortcut follows the interface direction and the admin page has a return link", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"])
    for (const width of [390, 1440]) {
      const fixture = await scenario(browser, {
        platformRole: "admin",
        admin: true,
        enrolled: true,
        verified: true,
      });
      t.after(() => fixture.context.close());
      const { page, context } = fixture;
      await page.setViewportSize({ width, height: 900 });
      let requests = 0;
      await context.route("**/api/v1/platform/directory?*", (route) => {
        requests++;
        return route.fulfill({
          json: {
            counts: { admins: 1, users: 1, total: 2 },
            items: [person],
            nextCursor: null,
          },
        });
      });
      const suffix = language === "he" ? "?lang=he" : "";
      await page.clock.install();
      await page.goto(origin + "/dashboard/" + suffix);
      await openTools(page);
      const entry = page.locator("#platform-management-entry");
      await entry.waitFor();
      assert.equal(requests, 0);
      const tools = page.locator("#home-founders");
      assert.equal(await tools.evaluate(node => node.matches(":modal")), true);
      await tools.scrollIntoViewIfNeeded();
      const box = await entry.boundingBox();
      const toolsBox = await tools.boundingBox();
      assert.ok(box.y >= toolsBox.y && box.y + box.height <= toolsBox.y + toolsBox.height);
      const reservations = tools.locator("#platform-reservations-entry");
      assert.equal(await reservations.getAttribute("href"), "/dashboard/reservations/" + suffix);
      assert.deepEqual(await tools.locator(".platform-management-entry").evaluateAll((items) => items.slice(0, 2).map((item) => item.id)), [
        "platform-reservations-entry", "platform-management-entry",
      ]);
      assert.equal(await page.locator(".reservations-entry").count(), 0);
      const toggle = page.locator('.platform-admin-tools-toggle');
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      await page.keyboard.press("Escape");
      await tools.waitFor({state: "hidden"});
      await page.waitForFunction(() => document.querySelector(".platform-admin-tools-toggle").getAttribute("aria-expanded") === "false");
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      assert.equal(await entry.isVisible(),false);
      assert.equal(await reservations.isVisible(),false);
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      assert.equal(await entry.isVisible(),true);
      assert.equal(await reservations.isVisible(),true);
      assert.equal(requests,0,'layout changes do not request admin directory data');
      if (process.env.WIFIGATE_ADMIN_UX_SCREENSHOTS)
        await page.screenshot({
          path: `${process.env.WIFIGATE_ADMIN_UX_SCREENSHOTS}/dashboard-entry-${language}-${width}.png`,
          fullPage: false,
        });
      await entry.click();
      await page.waitForURL(origin + "/dashboard/platform/" + suffix);
      await page.locator(".platform-admin-person-summary").waitFor();
      assert.equal(
        await page
          .locator(".founder-nav [aria-current=page]")
          .textContent(),
        language === "he" ? "ניהול הפלטפורמה" : "Platform management",
      );
      assert.equal(requests, 1);
      assert.equal(await entry.isHidden(), true);
      const summary = page.locator(".platform-admin-person-summary");
      await summary.focus();
      await page.keyboard.press("Enter");
      await page.locator("dialog.directory-drawer[open]").waitFor();
      await page.keyboard.press("Escape");
      await page.locator("dialog.directory-drawer").waitFor({state:"hidden"});
      assert.equal(await summary.evaluate(el => document.activeElement === el), true);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      if (process.env.WIFIGATE_ADMIN_UX_SCREENSHOTS)
        await page.screenshot({
          path: `${process.env.WIFIGATE_ADMIN_UX_SCREENSHOTS}/management-${language}-${width}.png`,
          fullPage: true,
        });
      await page.locator(".platform-management-back").click();
      await page.waitForURL(origin + "/dashboard/" + suffix);
      await openTools(page);
      await page.locator("#platform-management-entry").waitFor();
      assert.equal(
        requests,
        1,
        "returning to the profile does not reload the directory",
      );
    }
});

test("a direct management URL stays closed for members and unverified admin sessions", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const options of [
    {},
    { platformRole: "admin", admin: true, enrolled: true, verified: false },
  ]) {
    const fixture = await scenario(browser, options);
    t.after(() => fixture.context.close());
    let requests = 0;
    await fixture.context.route("**/api/v1/platform/directory?*", (route) => {
      requests++;
      return route.fulfill({ status: 403, json: {} });
    });
    await fixture.page.goto(origin + "/dashboard/platform/?lang=he");
    await fixture.page.locator("#product-switcher-button").waitFor();
    assert.equal(await fixture.page.locator(".platform-admin-tools").isHidden(), true);
    assert.equal(
      await fixture.page.locator("#platform-admin-management").isHidden(),
      true,
    );
    assert.equal(
      await fixture.page.locator("#platform-management-entry").isHidden(),
      true,
    );
    assert.equal(requests, 0);
    if (options.platformRole)
      assert.equal(
        await fixture.page.locator("#platform-security").isVisible(),
        true,
      );
    else
      assert.match(
        await fixture.page.locator("#platform-status").textContent(),
        /מייסדי WIFIGATE/,
      );
  }
});

test("members and admins without verified MFA never load the directory", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const options of [
    {},
    { platformRole: "admin", enrolled: true, verified: false },
  ]) {
    const fixture = await scenario(browser, options);
    t.after(() => fixture.context.close());
    await fixture.page.goto(origin + "/dashboard/");
    await fixture.page.locator("#product-switcher-button").waitFor();
    assert.equal(await fixture.page.locator(".platform-admin-tools").isHidden(), true);
    assert.equal(
      await fixture.page.locator("#platform-admin-management").isHidden(),
      true,
    );
    assert.equal(
      fixture.calls.some((call) => call?.path === "/api/v1/platform/directory"),
      false,
    );
  }
});

test("Pay-enabled fixture: Pay management keeps Pay account rows while loading overview counts and shows unavailable billing without a false zero", async (t) => {
  const { origin, browser } = await startSite(t);
  const fixture = await scenario(browser, {
    platformRole: "admin",
    admin: true,
    enrolled: true,
    verified: true,
    pay: "active",
  });
  t.after(() => fixture.context.close());
  const products = [];
  await fixture.context.route("**/api/v1/platform/directory?*", (route) => {
    products.push(new URL(route.request().url()).searchParams.get("product"));
    return route.fulfill({
      json: {
        counts: { admins: 1, users: 1, total: 2 },
        items: [{ ...person, products: { pay: person.products.pay } }],
        nextCursor: null,
      },
    });
  });
  await usePayDirectoryFixture(fixture.page);
  await fixture.page.goto(origin + "/dashboard/platform/?product=pay");
  const root = fixture.page.locator("#platform-admin-management");
  await root.locator(".platform-admin-person").waitFor();
  assert.deepEqual(products, ["pay", "all"]);
  await root.locator(".platform-admin-person-summary").click();
  const access = fixture.page.locator(".directory-drawer .platform-admin-access");
  assert.equal(await access.count(), 1);
  assert.match(await access.textContent(), /Excluded from estimate/);
  assert.doesNotMatch(await fixture.page.locator(".directory-drawer").textContent(), /0\.00/);
});

test("Host administration uses the central directory with Host selected", async (t) => {
 const {origin,browser}=await startSite(t);const f=await scenario(browser,{platformRole:"admin",admin:true,enrolled:true,verified:true});t.after(()=>f.context.close());
 const products=[];await f.context.route("**/api/v1/platform/directory?*",r=>{products.push(new URL(r.request().url()).searchParams.get("product"));return r.fulfill({json:{counts:{admins:1,users:1,total:2},items:[{...person,products:{host:person.products.host}}],nextCursor:null}});});
 await f.page.goto(origin+"/dashboard/host/overview/?lang=he");await f.page.locator(".platform-admin-person").waitFor();
 assert.deepEqual(products,["host","all"]);assert.equal(new URL(f.page.url()).pathname,"/dashboard/platform/");
 await f.page.locator(".platform-admin-person-summary").click();assert.match(await f.page.locator(".directory-drawer .platform-admin-access").innerText(),/80\.00/);
});

test("For Business filters in place, retains the role and resets pagination", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"]) {
    const { page, context, errors } = await scenario(browser, {
      platformRole: "admin",
      admin: true,
      enrolled: true,
      verified: true,
    });
    t.after(() => context.close());
    await page.setViewportSize({ width: 390, height: 900 });
    const requests = [];
    await context.route("**/api/v1/platform/directory?*", (route) => {
      const query = new URL(route.request().url()).searchParams;
      requests.push(query);
      const product = query.get("product");
      return route.fulfill({
        json: {
          counts: {
            admins: 2,
            users: product === "host" ? 19 : product === "manager" ? 5 : 25,
            total: product === "host" ? 21 : product === "manager" ? 7 : 27,
          },
          ...(product === "all"
            ? { productCounts: { host: 21, pay: 0, manager: 7 } }
            : {}),
          items:
            product === "pay"
              ? []
              : [{ ...person, name: product + " customer" }],
          nextCursor: query.has("after") ? null : person.email,
        },
      });
    });
    const url = origin + "/dashboard/platform/?lang=" + language;
    await page.goto(url);
    const root = page.locator("#platform-admin-management");
    await root.locator(".platform-admin-person").waitFor();
    const products = root.locator(".platform-admin-product-select");
    assert.equal(await products.inputValue(), "all");
    assert.equal(
      requests.length,
      1,
      "overview totals use the single initial request",
    );
    assert.deepEqual(
      await products.locator("option:not([value=all])").allTextContents(),
      ["WIFIGATE Host · 21", "WIFIGATE Manager · 7"],
    );
    await root
      .getByRole("button", {
        name: language === "he" ? "טען עוד" : "Load more",
        exact: true,
      })
      .click();
    await page.waitForFunction(
      () => document.querySelectorAll(".platform-admin-person").length === 2,
    );
    await products.focus();
    await page.keyboard.press("ArrowDown");
    await root.getByText("host customer", { exact: true }).waitFor();
    assert.equal(page.url(), url);
    assert.equal(await products.inputValue(), "host");
    if (process.env.WIFIGATE_ADMIN_UX_SCREENSHOTS)
      await page.screenshot({
        path: `${process.env.WIFIGATE_ADMIN_UX_SCREENSHOTS}/product-filter-selected-${language}-390.png`,
        fullPage: true,
      });
    assert.equal(await products.locator("option:checked").textContent(), "WIFIGATE Host · 21");
    assert.equal(requests.at(-1).get("product"), "host");
    assert.equal(requests.at(-1).has("after"), false);
    assert.equal(await root.locator(".platform-admin-person").count(), 1);
    assert.equal(
      await root.locator(".founder-metric[data-role=all] strong").textContent(),
      "21",
    );
    await root.locator(".platform-admin-role-select").selectOption("user");
    await page.waitForFunction(() =>
      document.querySelector('#platform-admin-management[aria-busy="false"]'),
    );
    await products.selectOption("manager");
    await root.getByText("manager customer", { exact: true }).waitFor();
    assert.equal(requests.at(-1).get("role"), "user");
    assert.equal(requests.at(-1).get("product"), "manager");
    assert.equal(await products.locator("option[value=pay]").count(), 0);
    assert.equal(await root.locator(".platform-admin-role-select").inputValue(), "user");
    assert.deepEqual(
      await products.locator("option:not([value=all])").allTextContents(),
      ["WIFIGATE Host · 21", "WIFIGATE Manager · 7"],
    );
    await products.selectOption("all");
    await root.getByText("all customer", { exact: true }).waitFor();
    assert.equal(requests.at(-1).get("product"), "all");
    assert.equal(requests.at(-1).has("after"), false);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    if (process.env.WIFIGATE_ADMIN_UX_SCREENSHOTS) {
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.screenshot({
          path: `${process.env.WIFIGATE_ADMIN_UX_SCREENSHOTS}/product-filters-${language}-${width}.png`,
          fullPage: true,
        });
      }
    }
    assert.deepEqual(errors, []);
  }
});

test("a late product response cannot replace the latest filter or its counts", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, {
    platformRole: "admin",
    admin: true,
    enrolled: true,
    verified: true,
  });
  t.after(() => context.close());
  let releaseHost;
  await context.route("**/api/v1/platform/directory?*", async (route) => {
    const product = new URL(route.request().url()).searchParams.get("product");
    if (product === "host")
      await new Promise((resolve) => {
        releaseHost = resolve;
      });
    return route.fulfill({
      json: {
        counts: {
          admins: 1,
          users: product === "host" ? 98 : 6,
          total: product === "host" ? 99 : 7,
        },
        ...(product === "all"
          ? { productCounts: { host: 99, pay: 0, manager: 7 } }
          : {}),
        items: [{ ...person, name: product + " customer" }],
        nextCursor: null,
      },
    });
  });
  await page.goto(origin + "/dashboard/platform/");
  await page.getByText("all customer", { exact: true }).waitFor();
  const hostRequest = page.waitForRequest((request) =>
    request.url().includes("product=host"),
  );
  await page.locator(".platform-admin-product-select").selectOption("host");
  await hostRequest;
  await page.locator(".platform-admin-product-select").selectOption("manager");
  await page.getByText("manager customer", { exact: true }).waitFor();
  assert.ok(releaseHost);
  const oldResponse = page.waitForResponse((response) =>
    response.url().includes("product=host"),
  );
  releaseHost();
  await oldResponse;
  assert.equal(
    await page.locator(".platform-admin-person-identity strong").textContent(),
    "manager customer",
  );
  assert.equal(
    await page.locator(".platform-admin-product-select").inputValue(),
    "manager",
  );
  assert.equal(
    await page.locator(".founder-metric[data-role=all] strong").textContent(),
    "7",
  );
});

test("a failed product filter shows unavailable counts and can return to the overview", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context } = await scenario(browser, {
    platformRole: "admin",
    admin: true,
    enrolled: true,
    verified: true,
  });
  t.after(() => context.close());
  await context.route("**/api/v1/platform/directory?*", (route) => {
    const product = new URL(route.request().url()).searchParams.get("product");
    return route.fulfill(
      product === "host"
        ? { status: 503, json: {} }
        : {
            json: {
              counts: { admins: 1, users: 2, total: 3 },
              items: [person],
              nextCursor: null,
            },
          },
    );
  });
  await page.goto(origin + "/dashboard/platform/");
  await page.locator(".platform-admin-person").waitFor();
  assert.deepEqual(
    await page.locator(".platform-admin-product-select option:not([value=all])").allTextContents(),
    ["WIFIGATE Host · Unavailable", "WIFIGATE Manager · Unavailable"],
    "missing product totals are never shown as zero",
  );
  await page.locator(".platform-admin-product-select").selectOption("host");
  await page
    .getByText("Data is currently unavailable. Try refreshing.", {
      exact: true,
    })
    .waitFor();
  assert.deepEqual(
    await page.locator(".founder-metric[data-role] strong").allTextContents(),
    ["—", "—", "—"],
  );
  assert.equal(await page.locator(".platform-admin-person").count(), 0);
  await page.locator(".platform-admin-product-select").selectOption("all");
  await page.locator(".platform-admin-person").waitFor();
  assert.equal(
    await page.locator(".founder-metric[data-role=all] strong").textContent(),
    "3",
  );
});
