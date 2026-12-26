import test, { after, before, describe } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { passGateGame } from "./gate-game-helper.mjs";
import { scenario, startSite, waitForDashboardStartup } from "./platform-test-fixtures.mjs";
import { workspaceFor } from "./host-test-shell.mjs";
import { isPageHidden } from "../js/hidden-pages.js";

test("a page load keeps the stored sign-in where it is and activity renews a full idle day", async (t) => {
  const { origin, browser } = await startSite(t);
  const fixture = await scenario(browser);
  t.after(() => fixture.context.close());
  const { page, calls } = fixture;
  await page.clock.install();
  await page.goto(origin + "/dashboard/");
  await page.locator("#product-switcher-button").waitFor();
  // Auth starts tab-only first and never moves the restored account: only a
  // sign-in chooses local storage ("Remember me", login-remember-browser).
  const starts = calls.filter(event => event?.type === "init");
  assert.ok(starts.length > 0);
  for (const start of starts) assert.deepEqual(start.persistence, ["session", "local", "indexedDB"]);
  assert.equal(calls.some(event => event?.type === "persistence"), false);
  await page.clock.fastForward(23 * 60 * 60 * 1000);
  assert.equal(calls.includes("signout"), false);
  await page.evaluate(() => window.dispatchEvent(new Event("pointerdown")));
  await page.clock.fastForward(2 * 60 * 60 * 1000);
  assert.equal(calls.includes("signout"), false, "activity extends the idle window");
  await page.clock.fastForward(22 * 60 * 60 * 1000 + 1);
  await page.waitForURL(origin + "/login/");
  assert.ok(calls.includes("signout"));
});

test("returning to the dashboard preserves its view until a manual reload", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"]) {
    await t.test(language, async (t) => {
      const { page, context, calls, errors } = await scenario(browser);
      t.after(() => context.close());
      const profileCalls = () =>
        calls.filter((call) => call?.path === "/api/v1/platform/me").length;
      await page.goto(origin + "/dashboard/" + (language === "he" ? "?lang=he" : ""));
      await page.locator("#product-switcher-button").waitFor();
      const initialCalls = profileCalls();
      assert.ok(initialCalls > 0);
      await page.evaluate(() => {
        window.originalSwitcher = document.querySelector("#product-switcher-button");
        for (let i = 0; i < 3; i++) {
          window.dispatchEvent(new Event("blur"));
          window.dispatchEvent(new Event("focus"));
        }
      });
      await page.waitForTimeout(250);
      assert.equal(profileCalls(), initialCalls, "focus does not refetch the profile");
      assert.equal(
        await page.evaluate(() =>
          window.originalSwitcher === document.querySelector("#product-switcher-button"),
        ),
        true,
        "the existing controls stay mounted",
      );
      await page.reload();
      await page.locator("#product-switcher-button").waitFor();
      assert.equal(profileCalls(), initialCalls + 1, "manual reload loads fresh data");
      assert.deepEqual(errors, []);
    });
  }
});

test("dashboard logos return to the shared dashboard home and retain the interface language", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["en", "he"]) {
    for (const [path, home] of [
      ["/dashboard/", "/dashboard/"],
      ["/dashboard/manager/", "/dashboard/"],
      // Pay is closed, including for founders. Its redirect preserves the locale.
      ["/dashboard/pay/", "/dashboard/"],
      ["/dashboard/host/", "/dashboard/"],
      // Host's old overview now redirects to central administration.
      ["/dashboard/host/overview/", "/dashboard/"],
    ])
      await t.test(`${language} ${path}`, async (t) => {
        const fixture = await scenario(browser, {
          admin: true,
          platformRole: "admin",
          enrolled: true,
          verified: true,
          manager: "active",
          pay: "active",
        });
        t.after(() => fixture.context.close());
        await fixture.context.route("**/api/v1/manager/**", (route) =>
          route.fulfill({
            json: new URL(route.request().url()).pathname.endsWith("/me")
              ? {
                  role: "admin",
                  roles: ["admin"],
                  organizations: [],
                  account: null,
                }
              : {
                  admins: 1,
                  users: 1,
                  organizationAdmins: 0,
                  organizations: 0,
                },
          }),
        );
        const page = fixture.page;
        page.setDefaultTimeout(15000);
        const query = language === "he" ? "?lang=he" : "";
        await page.goto(origin + path + query);
        if (path === "/dashboard/pay/") await page.waitForURL(origin + home + query);
        if (path === "/dashboard/host/overview/") await page.waitForURL(origin + "/dashboard/platform/?product=host" + (query ? "&lang=he" : ""));
        if (path !== "/dashboard/host/") await waitForDashboardStartup(page);
        await page.locator("#product-switcher-button").waitFor();
        const brands = page.locator("a.brand");
        assert((await brands.count()) > 0);
        for (const brand of await brands.all())
          assert.equal(await brand.getAttribute("href"), home + query);
        const visibleBrand = page.locator("a.brand:visible").first();
        await visibleBrand.click();
        await page.waitForURL(origin + home + query);
        assert.equal(new URL(page.url()).pathname, home);
        assert.equal(new URL(page.url()).search, query);
        assert.deepEqual(fixture.errors, []);
      });
  }
});

// Each case uses an isolated browser context. Keep the server and browser alive
// for the suite, even when an individual sign-in or workspace check fails.
describe("shared login, product isolation, MFA, safe redirects and session cleanup", { concurrency: 3 }, () => {
  let origin, browser;
  const cleanup = [];
  before(async () => {
    ({ origin, browser } = await startSite({ after: fn => cleanup.push(fn) }));
  });
  after(async () => {
    for (const close of cleanup.reverse()) await close();
  });

  // The old Host Overview now leads to the shared Founders directory. Exercise
  // its actual Host filter and API, not the retired product-specific URLs.
  async function hostDirectory(t, { mobile = false } = {}) {
    const fixture = await scenario(browser, {
      platformRole: "admin",
      admin: true,
      enrolled: true,
      verified: true,
      mobile,
    });
    t.after(() => fixture.context.close());
    const { page } = fixture;
    const organizations = [];
    await page.route("**/api/v1/platform/directory?*", (route) =>
      route.fulfill({
        json: {
          counts: { admins: 1, users: 0, total: 1 },
          productCounts: { host: 1, manager: 1, pay: 0 },
          items: [{
            email: "fixture@example.test",
            name: "Fixture User",
            role: "admin",
            identityStatus: "verified",
            products: { host: { state: "active", role: "admin" } },
          }],
          nextCursor: null,
          basis: "provisioned-identities",
        },
      }),
    );
    await page.route("**/api/v1/platform/directory/organization-overview?*", (route) => {
      const params = new URL(route.request().url()).searchParams;
      const product = params.get("product");
      const items = organizations
        .filter((org) => product === "all" || org.products[product])
        .map(({ members, ...org }) => params.get("includeMembers") === "true"
          ? { ...org, members } : org);
      return route.fulfill({
        json: { items, complete: true, basis: "provisioned-organizations" },
      });
    });
    await page.goto(origin + "/dashboard/platform/?product=host");
    const root = page.locator("#platform-admin-management");
    await root.locator(".platform-admin-product-select").waitFor();
    assert.equal(await root.locator(".platform-admin-product-select").inputValue(), "host");
    return { ...fixture, root, organizations };
  }

  test(
    "returning to Overview refreshes changed memberships and removed Host users",
    async (t) => {
      const { page, root, organizations, errors } = await hostDirectory(t);
      const member = {
        email: "employee@example.test",
        subscriptionRequired: false,
        products: { host: { role: "viewer", status: "active" } },
      };
      const hotel = {
        id: "fixture-org",
        name: "Fixture Hotel",
        status: "active",
        products: { host: "active" },
        members: [member],
      };
      organizations.push(hotel);
      const users = root.locator('button[data-role="organization-users"]');
      const accounts = root.locator('button[data-role="user"]');
      const refresh = root.getByRole("button", { name: "Refresh", exact: true });
      const viewer = root.locator('.directory-member[data-organization-role="viewer"]');
      const admin = root.locator('.directory-member[data-organization-role="admin"]');
      await users.click();
      await viewer.getByText(member.email).waitFor();
      assert.match(await viewer.innerText(), /Active/);

      const search = root.getByRole("searchbox", { name: "Search organization members" });
      await search.fill("Fixture");
      member.products.host = { role: "admin", status: "blocked" };
      await refresh.click();
      await admin.getByText(member.email).waitFor();
      assert.match(await admin.innerText(), /Blocked/);
      assert.equal(await viewer.count(), 0);
      assert.equal(await search.inputValue(), "Fixture");
      assert.equal(await users.getAttribute("aria-pressed"), "true");

      await accounts.click();
      hotel.members = [];
      await users.click();
      const settledDirectory = page.locator('#platform-admin-management[aria-busy="false"]');
      await settledDirectory.waitFor();
      assert.equal(await admin.count(), 0);
      assert.equal(await root.locator(".directory-member").count(), 0);

      // Returning while an older refresh is pending must invalidate that
      // response. Wait for its body and rendering before checking the count.
      const overview = "**/api/v1/platform/directory/organization-overview?*";
      let release;
      const held = new Promise((resolve) => { release = resolve; });
      await page.route(overview, async (route) => {
        await held;
        await route.fulfill({
          headers: { "x-fixture-delayed": "1" },
          json: { items: [{ ...hotel, members: [member] }], complete: true },
        });
      }, { times: 1 });
      const started = page.waitForRequest(overview);
      let late;
      try {
        await refresh.click();
        await started;
        await accounts.click();
        await users.click();
        await settledDirectory.waitFor();
        late = page.waitForResponse(
          (response) => response.headers()["x-fixture-delayed"] === "1",
        );
      } finally {
        release();
      }
      await (await late).finished();
      await page.evaluate(() => new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await admin.count(), 0);
      assert.equal(await root.getByText(member.email).count(), 0);
      assert.deepEqual(errors, []);
    },
  );

  test(
    "focus checks preserve the directory and detect access revocation",
    async (t) => {
      const fixture = await scenario(browser, {
        admin: true,
        enrolled: true,
        verified: true,
        organizations: [organization("Fixture Hotel"), organization("Other Hotel")],
      });
      t.after(() => fixture.context.close());
      const { page, calls, state } = fixture;
      await page.goto(origin + "/dashboard/host/?view=my-organizations");
      await page.locator("[data-cookie-reject]").click();
      await settled(page);
      const adminRows = page.locator("#admin-directory .admin-row");
      await adminRows.first().waitFor({ state: "attached" });
      await page.locator("#workspace-org-switcher button").click();
      const search = page.locator(".manager-organization-picker-search");
      await search.fill("Fixture");
      const field = await search.elementHandle();
      const callCount = (path) => calls.filter((entry) => entry.path === path).length;
      const initialReads = callCount("/api/v1/organizations");
      const initialChecks = callCount("/api/v1/platform/me");
      const response = page.waitForResponse("**/api/v1/platform/me");
      await page.evaluate(() => {
        window.dispatchEvent(new Event("focus"));
        window.dispatchEvent(new Event("focus"));
      });
      await (await response).finished();
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
      assert.equal(callCount("/api/v1/platform/me"), initialChecks + 1);
      assert.equal(callCount("/api/v1/organizations"), initialReads);
      assert.equal(await field.evaluate((el) => el.isConnected), true);
      assert.equal(await search.inputValue(), "Fixture");
      assert.equal(await page.locator("#access-panel").isVisible(), false);

      state.admin = false;
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await adminRows.waitFor({ state: "detached" });
      await settled(page);
      await page.locator("#dashboard-content").waitFor();
      assert.equal(await page.locator("#host-platform-navigation").evaluate((el) => el.hidden), true);
      assert.equal(await page.locator("#admin-directory").count(), 0);

      state.host = "blocked";
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await page.waitForURL(origin + "/dashboard/");
      assert.equal(await page.locator("#host-management").count(), 0);
      assert.deepEqual(fixture.errors, []);
    },
  );

  test(
    "dashboard navigation stays compact and scrollable",
    async (t) => {
      const fixture = await scenario(browser, {
        admin: true,
        enrolled: true,
        verified: true,
        organizations: [organization("Fixture Hotel")],
      });
      t.after(() => fixture.context.close());
      const { page } = fixture;
      await page.goto(origin + "/dashboard/host/");
      await page.locator("[data-cookie-reject]").click();
      await settled(page);

      const sidebar = page.locator("#host-sidebar");
      const systems = sidebar.locator('[data-view-id="my-systems"]');
      const organizations = sidebar.locator('[data-view-id="my-organizations"]');
      const invitations = sidebar.locator('[data-view-id="invitations"]');
      for (const button of [systems, organizations, invitations]) {
        const box = await button.boundingBox();
        assert.ok(box && box.height <= 48, "Host navigation items stay compact");
      }

      // Beside the page the menu stays in place and scrolls by itself, so
      // every item can be reached in a low window.
      await page.setViewportSize({ width: 1280, height: 240 });
      await page.mouse.move(100, 160);
      await page.mouse.wheel(0, 600);
      await page.waitForFunction(() => document.querySelector("#host-sidebar").scrollTop > 0);
      assert.equal(await page.evaluate(() => window.scrollY), 0, "the page itself stays where it was");
      await invitations.scrollIntoViewIfNeeded();
      const box = await invitations.boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= 240);
      await invitations.click();
      await page.waitForFunction(() => document.body.dataset.hostViewId === "invitations");
      await organizations.click();
      const hotel = page.locator('.host-organizations [data-organization="fixture-hotel"]');
      await hotel.waitFor();
      await page.goBack();
      await page.waitForFunction(() => document.body.dataset.hostViewId === "invitations");
      await page.goForward();
      await hotel.waitFor();

      // On a phone the same three screens are a bar at the bottom, always in reach.
      await page.setViewportSize({ width: 390, height: 420 });
      await systems.click();
      await page.waitForFunction(() => document.body.dataset.hostViewId === "my-systems");
      await page.mouse.move(350, 350);
      await page.mouse.wheel(0, 600);
      await page.waitForFunction(() => window.scrollY > 0);
      await organizations.click();
      await hotel.scrollIntoViewIfNeeded();
      assert.ok(await noSidewaysScroll(page));
      assert.deepEqual(fixture.errors, []);
    },
  );

  test(
    "English and Hebrew profiles list only entitled workspaces and use GET after the explicit login check",
    async () => {
      for (const mobile of [false, true]) {
        const fixture = await scenario(browser, {
          mobile,
          signedIn: false,
          manager: "unavailable",
        });
        await fixture.page.goto(origin + (mobile ? "/he/login/" : "/login/"));
        await (await passGateGame(fixture.page, "google")).click();
        await fixture.page.locator(".product-tile").first().waitFor();
        assert.deepEqual(
          await fixture.page
            .locator(".product-tile")
            .evaluateAll((tiles) => tiles.map((tile) => tile.dataset.product)),
          ["host"],
        );
        assert.equal(
          await fixture.page.locator("html").getAttribute("dir"),
          mobile ? "rtl" : "ltr",
        );
        assert.equal(
          await fixture.page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
        );
        assert.equal(await fixture.page.locator('[data-product="host"] a[href^="/dashboard/host/"]').count(), 1);
        const links = fixture.page.locator('[data-product="host"] .product-actions a, #home-billing [data-plan="host"] .product-actions a');
        assert.equal(await links.count(), isPageHidden("wifigate-host") ? 2 : 3);
        await fixture.page.locator("#home-costs").click();
        await fixture.page.locator('#home-billing [data-plan="host"] a[href*="#get-in-touch"]').waitFor();
        await fixture.page.keyboard.press("Escape");
        assert.equal(
          fixture.calls.filter((call) => call.path === "/api/v1/users/me")
            .length,
          0,
        );
        assert.equal(
          fixture.calls.filter((call) => call.method && call.method !== "GET" && call.path !== "/api/v1/platform/login")
            .length,
          0,
        );
        if (process.env.WIFIGATE_SCREENSHOT_DIR) {
          await fixture.page.screenshot({
            path: path.join(
              process.env.WIFIGATE_SCREENSHOT_DIR,
              `platform-${mobile ? "he-mobile" : "en-desktop"}.png`,
            ),
            fullPage: true,
          });
        }
        assert.deepEqual(fixture.errors, []);
        await fixture.context.close();
      }
    },
  );

  test(
    "an account with no plan in any product is signed out and sent to support",
    async () => {
      const noPlan = { host: "no-plan", pay: "no-plan", manager: "no-plan" };
      for (const [loginUrl, text] of [
        ["/login/", "This account does not have access."],
        ["/he/login/", "לחשבון שבחרתם אין הרשאת גישה."],
      ]) {
        const fixture = await scenario(browser, { ...noPlan, signedIn: false });
        await fixture.page.goto(origin + loginUrl);
        await (await passGateGame(fixture.page, "google")).click();
        const status = fixture.page.locator("#login-status", { hasText: text });
        await status.waitFor();
        assert.equal(await status.innerText(), text);
        assert.equal(
          await fixture.page
            .locator('a[href="mailto:support@wifigate.io"]')
            .getAttribute("dir"),
          "ltr",
        );
        assert.ok(fixture.calls.includes("signout"));
        assert.equal(new URL(fixture.page.url()).pathname, loginUrl);
        assert.deepEqual(
          fixture.calls
            .filter((call) => call.path)
            .map((call) => `${call.method} ${call.path}`),
          ["POST /api/v1/platform/login"],
        );
        assert.equal(
          await fixture.page
            .locator('[data-provider="google"]')
            .evaluate((button) => button.disabled),
          false,
        );
        assert.deepEqual(fixture.errors, []);
        await fixture.context.close();
      }

      const unverified = await scenario(browser, {
        ...noPlan,
        signedIn: false,
        emailVerified: false,
      });
      await unverified.page.goto(origin + "/login/");
      await (await passGateGame(unverified.page, "apple")).click();
      await unverified.page
        .locator("#login-status", {
          hasText: "Use the verified email approved by your admin.",
        })
        .waitFor();
      assert.ok(unverified.calls.includes("signout"));
      await unverified.context.close();

      // A session whose last plan ends is closed by the dashboard and the
      // sign-in page says why.
      for (const [dashboardUrl, loginUrl] of [
        ["/dashboard/pay/", "/login/?reason=no-account"],
        ["/dashboard/host/", "/login/?reason=no-account"],
        ["/dashboard/?lang=he", "/he/login/?reason=no-account"],
      ]) {
        const restored = await scenario(browser, noPlan);
        await restored.page.goto(origin + dashboardUrl);
        await restored.page.waitForURL(origin + loginUrl);
        const message = loginUrl.startsWith("/he/")
          ? "לחשבון שבחרתם אין הרשאת גישה."
          : "This account does not have access.";
        await restored.page.locator("#login-status", { hasText: message }).waitFor();
        await restored.page.locator('a[href="mailto:support@wifigate.io"]').waitFor();
        assert.ok(restored.calls.includes("signout"));
        await restored.context.close();
      }
    },
  );

  test(
    "platform failure retains authentication",
    async () => {
      const fixture = await scenario(browser);
      await fixture.page.goto(origin + "/dashboard/");
      await fixture.page.locator(".product-tile").first().waitFor();
      assert.equal(await fixture.page.locator("#platform-retry").isVisible(), false, "Reloading the page refreshes access");
      fixture.state.unavailable = true;
      await fixture.page.reload();
      await fixture.page
        .getByText("Unable to check access right now. Please try again.", {
          exact: true,
        })
        .waitFor();
      assert.equal(
        await fixture.page.locator("#product-grid").isVisible(),
        false,
      );
      assert.equal(fixture.calls.includes("signout"), false);
      fixture.state.unavailable = false;
      await fixture.page.locator("#platform-retry").click();
      await fixture.page.locator(".product-tile").first().waitFor();
      await fixture.context.close();
    },
  );

  test(
    "deep links require active product and discard external next",
    async () => {
      const fixture = await scenario(browser, { manager: "blocked" });
      await fixture.page.goto(
        origin + "/login/?next=https%3A%2F%2Foutside.example",
      );
      await fixture.page.waitForURL(origin + "/dashboard/");
      await fixture.page.goto(origin + "/login/?next=%2Fdashboard%2Fpay%2F");
      await fixture.page.waitForURL(origin + "/dashboard/");
      fixture.state.pay = "active";
      await fixture.page.goto(
        origin + "/login/?next=%2Fdashboard%2Fpay%2Ftransactions%2F1",
      );
      await fixture.page.waitForURL(origin + "/dashboard/");
      await fixture.page.goto(
        origin + "/login/?next=%2Fdashboard%2Fpay%2F%3Fview%3Dtransactions",
      );
      await fixture.page.waitForURL(origin + "/dashboard/");
      await waitForDashboardStartup(fixture.page);
      const pill = fixture.page.locator("#product-switcher-button");
      await pill.click();
      assert.equal(await pill.getAttribute("aria-expanded"), "true");
      const pay = fixture.page.locator(
        '#product-switcher [data-product-option="pay"]',
      );
      assert.equal(
        await fixture.page
          .locator("#product-switcher-list")
          .getAttribute("aria-activedescendant"),
        "product-option-pay",
      );
      assert.equal(await pay.getAttribute("aria-disabled"), "true");
      await pay.locator("[role=tooltip]").waitFor();
      assert.equal(
        await pay.locator("[role=tooltip]").innerText(),
        "This workspace is not available on the website yet.",
      );
      await fixture.page.keyboard.press("Enter");
      assert.equal(new URL(fixture.page.url()).pathname, "/dashboard/");
      await fixture.page.keyboard.press("Escape");
      assert.equal(await pill.getAttribute("aria-expanded"), "false");
      assert.equal(
        await pill.evaluate((element) => element === document.activeElement),
        true,
      );
      assert.deepEqual(
        await fixture.page
          .locator("#product-switcher [role=option]")
          .evaluateAll((options) =>
            options.map((option) => option.dataset.productOption),
          ),
        ["pay", "host"],
      );
      assert.deepEqual(fixture.errors, []);
      await fixture.context.close();
    },
  );

  test(
    "admin enrolls and verifies TOTP from picker before Host calls",
    async () => {
      const fixture = await scenario(browser, { admin: true });
      await fixture.page.goto(origin + "/dashboard/");
      await fixture.page.locator('[data-state="mfa-required"]').waitFor();
      assert.equal(
        fixture.calls.some((call) => call.path === "/api/v1/users/me"),
        false,
      );
      await fixture.page
        .locator('[data-product="host"] .platform-button')
        .click();
      await fixture.page.locator("#totp-setup").waitFor({ state: "visible" });
      assert.equal(fixture.calls.filter((call) => call === "reauth").length, 1);
      assert.equal(
        fixture.calls.filter((call) => call === "begin-enroll").length,
        1,
      );
      await fixture.page
        .locator('[data-product="host"] .platform-button')
        .click();
      assert.equal(
        fixture.calls.filter((call) => call === "begin-enroll").length,
        1,
        "repeat clicks retain the displayed setup secret",
      );
      assert.equal(
        await fixture.page
          .locator('[data-security-step="pair"]')
          .getAttribute("aria-current"),
        "step",
      );
      await fixture.page.locator("#enrollment-form input").fill("000000");
      await fixture.page.locator("#enrollment-form button").click();
      await fixture.page
        .getByText("That code is incorrect or expired.", { exact: true })
        .waitFor();
      await fixture.page.locator("#enrollment-form input").fill("123456");
      await fixture.page.locator("#enrollment-form button").click();
      await fixture.page
        .locator("#verify-session")
        .waitFor({ state: "visible" });
      assert.equal(await fixture.page.locator("#totp-secret").inputValue(), "");
      await fixture.page.locator("#verify-session").click();
      await fixture.page
        .locator('#mfa-challenge input[name="code"]')
        .fill("123456");
      await fixture.page
        .locator('#mfa-challenge button[type="submit"]')
        .click();
      await fixture.page
        .locator('[data-product="host"][data-state="active"]')
        .waitFor();
      await fixture.page.locator("#product-switcher-button").click();
      await fixture.page.locator('[data-product-option="host"]').click();
      await fixture.page
        .locator("#dashboard-content")
        .waitFor({ state: "visible" });
      assert.deepEqual(fixture.errors, []);
      await fixture.context.close();
    },
  );

  test(
    "switching identity clears an unfinished authenticator and permits fresh setup",
    async (t) => {
      const fixture = await scenario(browser, { admin: true });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await page.goto(origin + "/dashboard/");
      await page.locator('[data-product="host"] .platform-button').click();
      await page.locator("#totp-setup").waitFor({ state: "visible" });
      await page.locator("#enrollment-form input").fill("123");
      await page.evaluate(() =>
        window.fixtureChangeUser("another-fixture-user"),
      );
      await page.locator("#totp-setup").waitFor({ state: "hidden" });
      await page.locator('[data-product="host"] .platform-button').waitFor();
      assert.equal(await page.locator("#totp-secret").inputValue(), "");
      assert.equal(await page.locator("#totp-qr").getAttribute("src"), null);
      assert.equal(
        await page.locator("#enrollment-form input").inputValue(),
        "",
      );
      await page.locator('[data-product="host"] .platform-button').click();
      await page.locator("#totp-setup").waitFor({ state: "visible" });
      assert.equal(
        fixture.calls.filter((call) => call === "begin-enroll").length,
        2,
      );
      assert.deepEqual(fixture.errors, []);
    },
  );

  test(
    "late enrollment completion cannot clear another identity's setup",
    async (t) => {
      const fixture = await scenario(browser, { admin: true });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await page.goto(origin + "/dashboard/");
      await page.locator('[data-product="host"] .platform-button').click();
      await page.locator("#totp-setup").waitFor({ state: "visible" });
      await page.evaluate(() => {
        window.fixturePauseFinish = true;
      });
      await page.locator("#enrollment-form input").fill("123456");
      await page.locator("#enrollment-form button").click();
      await page.waitForFunction(
        () => typeof window.fixtureReleaseFinish === "function",
      );
      assert.equal(
        await page.locator("#platform-security").getAttribute("aria-busy"),
        "true",
      );
      assert.equal(await page.locator("#cancel-enrollment").isEnabled(), false);
      await page.evaluate(() =>
        window.fixtureChangeUser("another-fixture-user"),
      );
      await page.locator('[data-product="host"] .platform-button').waitFor();
      await page.locator('[data-product="host"] .platform-button').click();
      await page.locator("#totp-setup").waitFor({ state: "visible" });
      const secret = await page.locator("#totp-secret").inputValue();
      const qr = await page.locator("#totp-qr").getAttribute("src");
      await page.evaluate(async () => {
        window.fixtureReleaseFinish();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      assert.equal(await page.locator("#totp-setup").isVisible(), true);
      assert.equal(await page.locator("#totp-secret").inputValue(), secret);
      assert.equal(await page.locator("#totp-qr").getAttribute("src"), qr);
      assert.equal(
        await page
          .locator('[data-security-step="pair"]')
          .getAttribute("aria-current"),
        "step",
      );
      assert.equal(
        await page.locator("#enrollment-status").textContent(),
        "Enter the current code to confirm setup.",
      );
      assert.ok(fixture.calls.includes("stale-enroll"));
      assert.deepEqual(fixture.errors, []);
    },
  );

  for (const language of ["en", "he"]) {
    test(
      `product setup action is direct, localized and usable at 320px (${language})`,
      async (t) => {
        const fixture = await scenario(browser, { admin: true, mobile: true });
        t.after(() => fixture.context.close());
        const page = fixture.page;
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto(
          origin + "/dashboard/" + (language === "he" ? "?lang=he" : ""),
        );
        const card = page.locator('[data-product="host"]');
        await card.waitFor();
        assert.equal(
          await page.locator("html").getAttribute("dir"),
          language === "he" ? "rtl" : "ltr",
        );
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
        await page.locator("#home-costs").click();
        const hostLinks = page.locator('#home-billing [data-plan="host"] .product-actions a');
        assert.equal(await hostLinks.count(), isPageHidden("wifigate-host") ? 1 : 2);
        assert.equal(await hostLinks.last().getAttribute("href"), "https://wifigate.io/#get-in-touch");
        assert.equal(await page.locator('[data-product="pay"], #home-billing [data-plan="pay"]').count(), 0);
        await page.keyboard.press("Escape");
        await card
          .getByRole("button", {
            name:
              language === "he"
                ? "הגדרת אפליקציית אימות"
                : "Set up authenticator",
            exact: true,
          })
          .click();
        await page.locator("#totp-setup").waitFor({ state: "visible" });
        assert.equal(fixture.calls.includes("reauth"), true);
        assert.equal(
          await page
            .locator("#enrollment-form input")
            .evaluate((el) => el === document.activeElement),
          true,
        );
        assert.equal(
          await page.locator("#platform-security").getAttribute("aria-busy"),
          "false",
        );
        await page.locator("#cancel-enrollment").click();
        await page.locator("#totp-setup").waitFor({ state: "hidden" });
        assert.equal(await page.locator("#totp-secret").inputValue(), "");
        assert.equal(await page.locator("#totp-qr").getAttribute("src"), null);
        await card.locator(".product-recovery button").click();
        await page.locator("#totp-setup").waitFor({ state: "visible" });
        assert.equal(
          fixture.calls.filter((call) => call === "begin-enroll").length,
          2,
        );
        assert.deepEqual(fixture.errors, []);
      },
    );
  }

  test(
    "cancelled provider confirmation shows feedback and restores setup actions without generating a secret",
    async (t) => {
      const fixture = await scenario(browser, {
        admin: true,
        reauthError: "auth/popup-closed-by-user",
      });
      t.after(() => fixture.context.close());
      await fixture.page.goto(origin + "/dashboard/");
      const action = fixture.page.locator(
        '[data-product="host"] .platform-button',
      );
      await action.click();
      await fixture.page
        .getByText("Sign-in was cancelled.", { exact: true })
        .waitFor();
      assert.equal(await action.isEnabled(), true);
      assert.equal(
        await fixture.page.locator("#start-enrollment").isEnabled(),
        true,
      );
      assert.equal(fixture.calls.includes("begin-enroll"), false);
      assert.equal(
        await fixture.page.locator("#totp-setup").isVisible(),
        false,
      );
    },
  );

  test(
    "recent-authentication errors keep the recovery message in the current workspace",
    async () => {
      const fixture = await scenario(browser);
      await fixture.page.goto(origin + "/dashboard/host/");
      await fixture.page
        .locator("#dashboard-content")
        .waitFor({ state: "visible" });
      await fixture.page.waitForFunction(
        () =>
          document.querySelector("#host-management").dataset.loading ===
          "false",
      );
      await fixture.page.evaluate(() => {
        document.querySelector("#host-management").dataset.organizationId =
          "current";
      });
      fixture.state.deniedStatus = 403;
      const stepUpCodes = [
        "RECENT_REAUTH_REQUIRED",
        "RECENT_AUTH_REQUIRED",
        "RECENT_TOTP_REQUIRED",
      ];
      for (const code of stepUpCodes) {
        fixture.state.deniedCode = code;
        const recovery = await fixture.page.evaluate(async () => {
          const { portalRequest } = await import("/js/api/index.js");
          const { authErrorMessage } = await import("/js/host-auth-errors.js");
          try {
            await portalRequest(
              { getIdToken: async () => "isolated-token" },
              "/api/v1/organizations/current/client-api-keys/key/reveal",
              "POST",
              {},
              "step-up-request",
            );
          } catch (error) {
            const message = document.createElement("p");
            message.id = "step-up-recovery";
            message.textContent = authErrorMessage(error);
            document.querySelector("#step-up-recovery")?.remove();
            document.querySelector("#dashboard-content").append(message);
            return error.code;
          }
        });
        assert.equal(recovery, code);
        assert.equal(fixture.page.url(), origin + "/dashboard/host/");
        assert.match(
          await fixture.page.locator("#step-up-recovery").textContent(),
          /Sign in again/,
        );
        assert.equal(
          await fixture.page.locator("#dashboard-content").isVisible(),
          true,
        );
      }
      await fixture.context.close();
    },
  );

  test(
    "revoked support access clears diagnostics without leaving the workspace",
    async (t) => {
      const fixture = await scenario(browser, {
        admin: true,
        enrolled: true,
        verified: true,
        organizations: [organization("Support Org")],
      });
      t.after(() => fixture.context.close());
      let revoked = false;
      await fixture.context.route(
        "**/api/v1/organizations/support-org/support/grants/support-grant/diagnostics",
        (route) =>
          revoked
            ? route.fulfill({
                status: 403,
                json: { error: { code: "SUPPORT_ACCESS_DENIED" } },
              })
            : route.fulfill({
                json: {
                  diagnostics: {
                    expiresAt: "2030-01-01T00:00:00.000Z",
                    sources: { jobs: { records: 4, statuses: { queued: 4 } } },
                  },
                },
              }),
      );
      await fixture.page.goto(origin + "/dashboard/host/?org=support-org&view=settings");
      await fixture.page.locator('#host-management[data-organization-id="support-org"]').waitFor();
      await fixture.page
        .getByRole("tab", { name: "Support access", exact: true })
        .click();
      const support = fixture.page.getByRole("region", {
        name: "Approved support diagnostics",
      });
      await support.getByLabel("Support organization ID").fill("support-org");
      await support.getByLabel("Support approval ID").fill("support-grant");
      await support
        .getByRole("button", { name: "Read approved support diagnostics" })
        .click();
      await support.getByText(/jobs.*records 4.*queued: 4/).waitFor();
      revoked = true;
      await support
        .getByRole("button", { name: "Read approved support diagnostics" })
        .click();
      await support
        .getByText("This support approval is unavailable, expired or revoked.")
        .waitFor();
      assert.equal(await support.getByText(/jobs.*records 4/).count(), 0);
      assert.equal(new URL(fixture.page.url()).pathname, "/dashboard/host/");
      assert.equal(
        new URL(fixture.page.url()).searchParams.get("view"),
        "settings",
      );
      assert.equal(
        new URL(fixture.page.url()).searchParams.get("tab"),
        "support",
      );
      assert.equal(
        await fixture.page.locator("#dashboard-content").isVisible(),
        true,
      );
      assert.deepEqual(fixture.errors, []);
    },
  );

  test(
    "a late denial from an old organization request does not clear the new workspace",
    async () => {
      const fixture = await scenario(browser);
      await fixture.page.goto(origin + "/dashboard/host/");
      await fixture.page.locator("#dashboard-content").waitFor({ state: "visible" });
      await fixture.page.waitForFunction(
        () =>
          document.querySelector("#host-management")?.dataset.loading ===
          "false",
      );
      let resolveRequest;
      const pendingRequest = new Promise((resolve) => {
        resolveRequest = resolve;
      });
      await fixture.context.route(
        "**/api/v1/organizations/org-a/systems",
        (route) => resolveRequest(route),
      );
      await fixture.page.evaluate(() => {
        const workspace = document.querySelector("#host-management");
        workspace.dataset.organizationId = "org-a";
        workspace.dataset.requestGeneration = "1";
        void import("/js/api/index.js")
          .then(({ portalRequest }) => {
            return portalRequest(
              { getIdToken: async () => "isolated-token" },
              "/api/v1/organizations/org-a/systems",
            );
          })
          .catch((error) => {
            window.oldOrganizationError = error.code;
          });
      });
      const delayed = await pendingRequest;
      await fixture.page.evaluate(() => {
        const workspace = document.querySelector("#host-management");
        workspace.dataset.organizationId = "org-b";
        workspace.dataset.requestGeneration = "2";
        workspace.textContent = "Current organization B";
      });
      await delayed.fulfill({
        status: 403,
        json: { error: { code: "TENANT_ACCESS_DENIED" } },
      });
      await fixture.page.waitForFunction(
        () => window.oldOrganizationError === "TENANT_ACCESS_DENIED",
      );
      assert.equal(fixture.page.url(), origin + "/dashboard/host/");
      assert.equal(
        await fixture.page.locator("#host-management").textContent(),
        "Current organization B",
      );
      assert.equal(
        await fixture.page.locator("#dashboard-content").isVisible(),
        true,
      );
      await fixture.context.close();
    },
  );

  test(
    "a supported signed-out link preserves its query and fragment through sign-in",
    async (t) => {
      const fixture = await scenario(browser, {
        signedIn: false,
        host: "active",
      });
      t.after(() => fixture.context.close());
      const path = "/dashboard/host/?view=settings&tab=account#details";
      await fixture.page.goto(origin + path);
      await fixture.page.waitForURL((url) => url.pathname === "/login/");
      const next = new URL(fixture.page.url()).searchParams.get("next");
      assert.equal(next, path);
      await (await passGateGame(fixture.page, "google")).click();
      await fixture.page.waitForURL(origin + path);
      await fixture.page.locator("#dashboard-content").waitFor({ state: "visible" });
      assert.equal(await fixture.page.locator("body").getAttribute("data-host-view-id"), "settings");
      await fixture.page.locator('[data-settings-tab="account"][aria-selected="true"]').waitFor();
      assert.deepEqual(fixture.errors, []);
    },
  );

  test(
    "a restored login session gets a new idle watcher after sign-out and sign-in",
    async () => {
      const fixture = await scenario(browser, { unavailable: true });
      await fixture.page.clock.install();
      await fixture.page.goto(origin + "/login/");
      await fixture.page
        .locator("#login-status", { hasText: "Unable to check access" })
        .waitFor();
      await fixture.page.evaluate(async () => {
        const { signOut } = await import("/js/site-auth.js");
        await signOut();
      });
      await (
        await passGateGame(fixture.page, "google", { clock: true })
      ).click();
      await fixture.page
        .locator("#login-status", { hasText: "Unable to check access" })
        .waitFor();
      await fixture.page.clock.fastForward(24 * 60 * 60 * 1000 + 1);
      await fixture.page.waitForURL(origin + "/login/");
      await fixture.page.waitForFunction(
        () => !document.querySelector('[data-provider="google"]').disabled,
      );
      assert.equal(
        fixture.calls.filter((call) => call === "signout").length,
        2,
      );
      await fixture.context.close();
    },
  );

  test(
    "blocked Host clears workspace on403 while other product access remains",
    async () => {
      const fixture = await scenario(browser, { pay: "active" });
      await fixture.page.goto(origin + "/dashboard/host/");
      await fixture.page
        .locator("#dashboard-content")
        .waitFor({ state: "visible" });
      fixture.state.host = "blocked";
      fixture.state.deniedStatus = 403;
      await fixture.page.evaluate(() => {
        void import("/js/api/index.js")
          .then(({ getProfile }) =>
            getProfile({ getIdToken: async () => "isolated-token" }),
          )
          .catch(() => {});
      });
      await fixture.page.waitForURL(origin + "/dashboard/");
      await waitForDashboardStartup(fixture.page);
      assert.equal(await fixture.page.locator('#product-grid [data-product="host"], #home-billing [data-plan="host"]').count(), 0);
      assert.equal(await fixture.page.locator('[data-product="pay"][data-state="unavailable"] .product-open').isDisabled(), true);
      await fixture.page.locator("#home-costs").click();
      await fixture.page.locator('#home-billing [data-plan="pay"] a[href*="#get-in-touch"]').waitFor();
      assert.equal(await fixture.page.locator("#host-management").count(), 0);
      await fixture.context.close();
    },
  );

  test(
    "a full idle day and401 both end the session",
    async () => {
      const idle = await scenario(browser);
      await idle.page.clock.install();
      await idle.page.goto(origin + "/dashboard/");
      await idle.page.locator(".product-tile").first().waitFor();
      await idle.page.clock.fastForward(23 * 60 * 60 * 1000);
      assert.equal(idle.calls.includes("signout"), false);
      await idle.page.clock.fastForward(60 * 60 * 1000 + 1);
      await idle.page.waitForURL(origin + "/login/");
      assert.ok(idle.calls.includes("signout"));
      await idle.context.close();
      const expired = await scenario(browser);
      await expired.page.goto(origin + "/dashboard/host/");
      await expired.page
        .locator("#dashboard-content")
        .waitFor({ state: "visible" });
      expired.state.deniedStatus = 401;
      await expired.page.evaluate(() => {
        void import("/js/api/index.js")
          .then(({ getProfile }) =>
            getProfile({ getIdToken: async () => "isolated-token" }),
          )
          .catch(() => {});
      });
      await expired.page.waitForURL(origin + "/login/");
      assert.ok(expired.calls.includes("signout"));
      await expired.context.close();
    },
  );

  test(
    "a missing platform endpoint keeps Host closed without the old profile read",
    async () => {
      const fixture = await scenario(browser, { legacy: true });
      await fixture.page.goto(origin + "/dashboard/host/");
      await fixture.page
        .locator("#access-panel", { hasText: "Unable to check access" })
        .waitFor();
      assert.equal(
        await fixture.page.locator("#dashboard-content").isVisible(),
        false,
      );
      assert.equal(
        fixture.calls.some((call) => call.path === "/api/v1/users/me"),
        false,
      );
      assert.equal(
        fixture.calls.some((call) => call.path === "/api/v1/organizations"),
        false,
      );
      assert.deepEqual(fixture.errors, []);
      await fixture.context.close();
    },
  );

  test(
    "owner invitation is reachable and accepts only after fresh authenticator verification",
    async (t) => {
      const fixture = await scenario(browser, {
        invited: true,
        enrolled: true,
        verified: true,
      });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await page.goto(origin + "/dashboard/host/");
      await page.locator("[data-cookie-reject]").click();
      const bell = page.locator("#join-organization");
      await bell.locator("[data-invitation-count]", { hasText: "1" }).waitFor();
      await bell.click();
      await page
        .getByRole("button", { name: "Join Invited Hotel", exact: true })
        .click();
      await page.locator("#mfa-challenge").waitFor({ state: "visible" });
      assert.equal(fixture.state.accepted, undefined);
      await page.evaluate(() => window.dispatchEvent(new Event("focus")));
      await page.locator('#mfa-challenge input[name="code"]').fill("123456");
      await page.locator('#mfa-challenge button[type="submit"]').click();
      await page
        .getByText("No organization is waiting for you to join.", {
          exact: true,
        })
        .waitFor();
      assert.equal(
        await bell.locator("[data-invitation-count]").innerText(),
        "",
      );
      assert.equal(fixture.state.accepted, true);
      assert.deepEqual(fixture.errors, []);
    },
  );

  test(
    "unenrolled invited owner can reach authenticator setup and return",
    async (t) => {
      const fixture = await scenario(browser, { invited: true });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await page.goto(origin + "/dashboard/host/");
      await page.locator("[data-cookie-reject]").click();
      await page.locator("#join-organization").click();
      await page
        .getByRole("button", { name: "Join Invited Hotel", exact: true })
        .click();
      // Authenticator setup lives on the product picker, shared by every
      // product; the Host page has no copy of it.
      await page.waitForURL(origin + "/dashboard/");
      await page.locator("#platform-security").waitFor({ state: "visible" });
      assert.equal(fixture.state.accepted, undefined);
      assert.equal(fixture.calls.includes("begin-enroll"), false);
      await page.locator("#product-switcher-button").click();
      await page.locator('[data-product-option="host"]').click();
      await page.waitForURL(origin + "/dashboard/host/");
      await page.locator("#join-organization").click();
      await page
        .getByRole("button", { name: "Join Invited Hotel", exact: true })
        .waitFor();
      assert.deepEqual(fixture.errors, []);
    },
  );

  test(
    "an organization member without a Host plan reaches Host without My systems",
    async (t) => {
      const fixture = await scenario(browser, {
        hostRole: null,
        organizations: [
          {
            id: "member-org",
            name: "Member Hotel",
            timezone: "UTC",
            version: 1,
            membership: { role: "staff" },
            workspace: {
              role: "staff",
              permissions: [
                "read",
                "reservations:write",
                "invitations:write",
                "operations:write",
              ],
              service: { state: "legacy-active", available: true },
            },
          },
        ],
      });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await page.goto(origin + "/dashboard/host/?view=my-systems");
      await page.locator("#dashboard-content").waitFor({ state: "visible" });
      await page.waitForFunction(() => document.body.dataset.hostViewId === "choose-organization");
      assert.equal(fixture.calls.some(call => call.path?.startsWith("/api/v1/organizations/member-org/")), false);
      await page.locator('[data-organization="member-org"]')
        .getByRole("button", { name: "Open organization" }).click();
      await page.waitForFunction(
        () => document.body.dataset.hostViewId === "systems",
      );
      assert.equal(
        await page.locator('#host-sidebar [data-view-id="my-systems"]').isVisible(),
        false,
      );
      assert.equal(await page.locator("#host-my-systems").isVisible(), false);
      const picker = page.locator('#workspace-org-switcher .manager-organization-picker-trigger[data-organization-id="member-org"]');
      assert.match(await picker.innerText(), /Member Hotel/);
      await picker.click();
      const option = page.locator('.manager-organization-option[data-organization-id="member-org"]');
      assert.equal(await option.locator(".manager-organization-picker-identity small").innerText(), "Organization Staff");
      await page.keyboard.press("Escape");
      assert.equal(
        await page.locator('#host-sidebar [data-view-id="api-keys"]').isVisible(),
        false,
        "staff has no integrations:write",
      );
      assert.equal(
        fixture.calls.some((call) => call.path?.startsWith("/api/v1/me/")),
        false,
      );
      assert.equal(await page.locator("#account-plan .dashboard-profile-product").innerText(), "WIFIGATE Host");
      assert.equal(await page.locator("#account-plan .manager-role-badge").count(), 0, "the product identity does not grant a Host plan role");
      // A My systems call refused for want of a plan stays a local refusal.
      const refusal = await page.evaluate(async () => {
        const { portalRequest } = await import("/js/api/index.js");
        try {
          await portalRequest(
            { getIdToken: async () => "isolated-token" },
            "/api/v1/me/systems",
          );
        } catch (error) {
          return error.code;
        }
      });
      assert.equal(refusal, "HOST_PLAN_REQUIRED");
      await page.waitForTimeout(100);
      assert.equal(new URL(page.url()).pathname, "/dashboard/host/");
      assert.equal(await page.locator("#dashboard-content").isVisible(), true);
      assert.equal(fixture.calls.includes("signout"), false);
      assert.deepEqual(fixture.errors, []);
    },
  );

  for (const mobile of [false, true])
    test(
      `a pending invitation opens Host with only the join view (${mobile ? "phone, Hebrew" : "desktop"})`,
      async (t) => {
        const fixture = await scenario(browser, {
          host: "pending",
          hostRole: null,
          invited: true,
          mobile,
        });
        t.after(() => fixture.context.close());
        const page = fixture.page;
        await page.goto(origin + "/dashboard/" + (mobile ? "?lang=he" : ""));
        await waitForDashboardStartup(page);
        assert.equal(await page.locator('.product-tile[data-product="host"]').count(), 0);
        await page.goto(
          origin + "/dashboard/host/" + (mobile ? "?lang=he" : ""),
        );
        await page.locator("#dashboard-content").waitFor({ state: "visible" });
        await page.waitForFunction(
          () => document.body.dataset.hostViewId === "invitations",
        );
        await page
          .getByRole("button", {
            name: mobile ? "הצטרפות ל־Invited Hotel" : "Join Invited Hotel",
            exact: true,
          })
          .waitFor();
        assert.equal(
          await page.locator("body").evaluate((body) =>
            body.classList.contains("host-menu-empty"),
          ),
          true,
        );
        assert.equal(await page.locator("#host-tabbar").isVisible(), false);
        assert.equal(
          fixture.calls.some((call) => call.path === "/api/v1/organizations"),
          false,
          "a pending account reads no organization data",
        );
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        assert.deepEqual(fixture.errors, []);
      },
    );

  for (const [path, selected] of [
    ["/dashboard/", ""],
    ["/dashboard/manager/", "manager"],
    ["/dashboard/host/", "host"],
  ])
    for (const width of [1440, 390, 320])
      test(
        `the product switcher is reachable in the header of ${path} at ${width}px`,
        async (t) => {
          const fixture = await scenario(browser, {
            pay: "active",
            manager: "active",
          });
          t.after(() => fixture.context.close());
          const page = fixture.page;
          await page.setViewportSize({ width, height: 900 });
          await page.goto(origin + path + "?lang=he");
          const pill = page.locator("#product-switcher-button");
          await pill.waitFor();
          assert.equal(
            await pill.getAttribute("data-current-product"),
            selected || "all",
          );
          const box = await pill.boundingBox();
          const header = await page
            .locator(".platform-header, .host-topbar")
            .first()
            .boundingBox();
          assert.ok(
            box.y >= header.y && box.y + box.height <= header.y + header.height,
            "the pill is in the top bar",
          );
          // Every dashboard page puts the switcher beside the brand.
          const besideLogo = await page.locator(".platform-header .brand img").count();
          if (besideLogo) {
            const logo = await page.locator(".platform-header .brand img").boundingBox();
            const gap = logo.x - box.x - box.width;
            assert.ok(gap >= 0 && gap <= 60, `switcher next to the Hebrew logo, gap ${gap}`);
          } else if (width === 1440)
            assert.ok(
              Math.abs(box.x + box.width / 2 - (header.x + header.width / 2)) < 40,
              `the pill is centred: ${box.x + box.width / 2}`,
            );
          else
            assert.ok(
              Math.abs(box.x + box.width / 2 - width / 2) <= 4,
              `the pill is centred on the phone: ${box.x + box.width / 2}`,
            );
          assert.ok(box.height >= (besideLogo && selected === "manager" ? 40 : 44), "touch target");
          await pill.click();
          const options = page.locator("#product-switcher [role=option]");
          assert.deepEqual(
            await options.evaluateAll((items) =>
              items.map((item) => item.dataset.productOption),
            ),
            ["manager", "pay", "host"],
          );
          const tops = await options.evaluateAll((items) =>
            items.map((item) => item.getBoundingClientRect().top),
          );
          assert.ok(tops[0] < tops[1] && tops[1] < tops[2], "fixed order");
          const panel = await page
            .locator(".product-switcher__popover")
            .boundingBox();
          assert.ok(
            panel.x >= 0 && panel.x + panel.width <= width,
            "the list stays on screen",
          );
          assert.ok(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
          await page.keyboard.press("Escape");
          assert.deepEqual(fixture.errors, []);
        },
      );

  // An organization the Host workspace can open, with the permissions the
  // API returns for that role.
  const organization = (name, role = "owner") => ({
    id:
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "hebrew-org",
    name,
    timezone: "UTC",
    version: 1,
    membership: { role },
    workspace: workspaceFor(role),
  });
  const settled = (page) =>
    page.waitForFunction(
      () =>
        document.querySelector("#host-management")?.dataset.loading ===
        "false",
    );
  const noSidewaysScroll = (page) =>
    page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  // An ⓘ opens by hover, click or keyboard focus, stays inside the viewport
  // in both directions (Hebrew included) and closes on Escape and when the
  // pointer leaves; CSS alone never shows it.
  async function checkInfoTip(page, tip, width) {
    const button = tip.locator(".info-tip__button");
    const bubble = tip.locator(".info-tip__bubble");
    assert.equal(await bubble.isVisible(), false);
    await button.hover();
    await bubble.waitFor({ state: "visible" });
    await button.click();
    const box = await bubble.boundingBox();
    assert.ok(
      box.x >= 0 && box.x + box.width <= width,
      `the bubble stays on screen: ${box.x}..${box.x + box.width} of ${width}`,
    );
    assert.ok(await noSidewaysScroll(page), "no sideways scroll");
    await page.keyboard.press("Escape");
    await bubble.waitFor({ state: "hidden" });
    await button.click();
    await bubble.waitFor({ state: "visible" });
    await page.mouse.move(1, 1);
    await bubble.waitFor({ state: "hidden" });
    await button.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await bubble.waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    await bubble.waitFor({ state: "hidden" });
    assert.ok(await noSidewaysScroll(page));
  }

  for (const [language, width] of [
    ["he", 320],
    ["he", 390],
    ["en", 390],
  ])
    test(
      `ⓘ bubbles stay on screen and close at ${width}px (${language})`,
      async (t) => {
        const query = language === "he" ? "?lang=he" : "";
        const holder = await scenario(browser, {
          viewport: { width, height: 844 },
          // A viewer can see their own systems. In the system workspace
          // the disabled Link action has a tooltip explaining why.
          organizations: [organization("Grand Hotel", "viewer")],
          mySystems: [{ id: "fixture-tip-system", version: 1, type: "gate", name: "Fixture gate", systemIds: ["fixture-gate"] }],
        });
        t.after(() => holder.context.close());
        await holder.page.goto(origin + "/dashboard/host/" + query);
        await holder.page.locator("[data-cookie-reject]").click();
        await holder.page.waitForFunction(
          () => document.body.dataset.hostViewId === "my-systems",
        );
        await settled(holder.page);
        const card = holder.page.locator(
          '[data-workspace-view="my-systems"] .system-card[data-system-id="fixture-tip-system"]',
        );
        await card.locator('[data-action="workspace"]').click();
        const dialog = card.locator("dialog.system-workspace-dialog[open]");
        const blocked = dialog.locator(".system-action-blocked");
        assert.equal(await blocked.locator('[data-action="link"]').isDisabled(), true);
        await checkInfoTip(holder.page, blocked.locator(".info-tip"), width);
        assert.ok(await dialog.isVisible(), "Escape closes only the tooltip");
        assert.deepEqual(holder.errors, []);

        const pending = await scenario(browser, {
          viewport: { width, height: 844 },
          host: "pending",
          hostRole: null,
          invited: true,
        });
        t.after(() => pending.context.close());
        await pending.page.goto(origin + "/dashboard/host/" + query);
        await pending.page.locator("[data-cookie-reject]").click();
        await pending.page.locator(".join-card").waitFor();
        await checkInfoTip(
          pending.page,
          pending.page.locator(".join-view .view-heading .info-tip"),
          width,
        );
        assert.deepEqual(pending.errors, []);
      },
    );

  for (const mobile of [false, true])
    test(
      `the account menu opens on its first action, not on the plan chip (${mobile ? "phone" : "desktop"}, Hebrew)`,
      async (t) => {
        const fixture = await scenario(browser, {
          mobile,
          organizations: [organization("Grand Hotel")],
        });
        t.after(() => fixture.context.close());
        const page = fixture.page;
        await page.goto(origin + "/dashboard/host/?lang=he");
        await page.locator("[data-cookie-reject]").click();
        await settled(page);
        await page.locator("#account-button").click();
        await page.locator("#account-menu").waitFor({ state: "visible" });
        assert.equal(
          await page.evaluate(() => document.activeElement?.id),
          "account-security",
        );
        const chip = page.locator("#account-plan .manager-role-badge");
        assert.equal(await chip.innerText(), "משתמש");
        assert.equal(
          await chip.locator("[role=tooltip], .host-role-explanation").count(),
          0,
          "no tooltip covers the first action",
        );
        assert.equal(await chip.evaluate(node => node.tagName), "SPAN", "a product role is information, not a menu action");
        assert.equal(await page.locator("#account-plan .dashboard-profile-product").innerText(), "WIFIGATE Host");
        await page.keyboard.press("Escape");
        await page.locator("#account-menu").waitFor({ state: "hidden" });
        assert.equal(
          await page.evaluate(() => document.activeElement?.id),
          "account-button",
        );
        assert.deepEqual(fixture.errors, []);
      },
    );

  test(
    "a pending account's menu opens on its first visible action (phone, Hebrew)",
    async (t) => {
      const fixture = await scenario(browser, {
        mobile: true,
        host: "pending",
        hostRole: null,
        invited: true,
      });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await page.goto(origin + "/dashboard/host/?lang=he");
      await page.locator("[data-cookie-reject]").click();
      await page.locator(".join-card").waitFor();
      await page.locator("#account-button").click();
      assert.equal(
        await page.evaluate(() =>
          document.activeElement?.id === "host-profile-link",
        ),
        true,
      );
      assert.deepEqual(fixture.errors, []);
    },
  );

  test(
    "the account menu is closed before the dashboard script runs",
    async (t) => {
      const fixture = await scenario(browser, { mobile: true });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await fixture.context.route("**/js/host-dashboard.bundle.js*", (route) =>
        route.abort(),
      );
      await page.goto(origin + "/dashboard/host/");
      // Host's progress screen keeps the unfinished shell hidden and
      // inert, and says the workspace could not finish loading.
      await page
        .getByText("The workspace could not finish loading. Please reload.", { exact: true })
        .waitFor();
      assert.equal(await page.locator("#host-loading").isVisible(), true);
      assert.equal(await page.locator(".platform-shell").isVisible(), false);
      assert.equal(await page.locator(".platform-shell").evaluate((node) => node.inert), true);
      assert.equal(await page.locator("#account-menu").isVisible(), false);
      assert.ok(await noSidewaysScroll(page));
    },
  );

  // Keep the real authentication and loading stages. Only move past the
  // minimum splash duration after the app signals it is ready.
  async function openDashboard(page, path) {
    await page.goto(origin + path);
    await page.waitForFunction(() =>
      document.querySelector("#host-loading-progress, #dashboard-loading-progress, #manager-loading-progress")?.value === 4,
    );
    await page.clock.fastForward(7000);
    await waitForDashboardStartup(page);
  }

  const selectedOrganization = "#workspace-org-switcher .manager-organization-picker-trigger strong";
  test(
    "Hebrew text never asks for a weight its fonts don't have",
    async (t) => {
      const fixture = await scenario(browser, {
        admin: true,
        enrolled: true,
        verified: true,
        manager: "pending",
        organizations: [
          { ...organization("מלון גרנד"), id: "grand" },
          organization("Beach House", "viewer"),
        ],
      });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await page.clock.install();
      // Manrope has no Hebrew letters; above 700 the Windows fallback has
      // none either and Chrome draws a serif.
      const heavyHebrew = () => {
        const found = new Set();
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        );
        for (let text = walker.nextNode(); text; text = walker.nextNode()) {
          const element = text.parentElement;
          if (
            /[֐-׿]/.test(text.data) &&
            element.getClientRects().length &&
            Number(getComputedStyle(element).fontWeight) > 700
          )
            found.add(`${element.className}: ${text.data.trim()}`);
        }
        return [...found];
      };
      const fonts = async (selector) => {
        await page.locator(selector).waitFor();
        await page.evaluate(() => document.fonts.ready);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("DOM.enable");
        await cdp.send("CSS.enable");
        const { root } = await cdp.send("DOM.getDocument");
        const { nodeId } = await cdp.send("DOM.querySelector", {
          nodeId: root.nodeId,
          selector,
        });
        const result = await cdp.send("CSS.getPlatformFontsForNode", {
          nodeId,
        });
        await cdp.detach();
        assert.ok(result.fonts.length, selector);
        return result.fonts.map((font) => font.familyName).join(", ");
      };
      for (const view of [
        "",
        "&view=systems",
        "&view=calendar",
        "&view=bookings",
        "&view=settings&tab=organization",
        "&view=invitations",
      ]) {
        await openDashboard(page, "/dashboard/host/?lang=he" + (view ? "&org=grand" + view : ""));
        await settled(page);
        if (view === "&view=systems") {
          assert.equal(await page.locator(selectedOrganization).innerText(), "מלון גרנד");
          assert.doesNotMatch(await fonts(selectedOrganization + " bdi"), /Times/);
        }
        await page.locator("#account-button").click();
        assert.deepEqual(await page.evaluate(heavyHebrew), [], view || "home");
        await page.keyboard.press("Escape");
      }
      assert.doesNotMatch(await fonts("#workspace-current-view"), /Times/);
      await openDashboard(page, "/dashboard/?lang=he");
      await page.locator("#product-switcher-button").click();
      assert.deepEqual(await page.evaluate(heavyHebrew), [], "picker");
      assert.doesNotMatch(
        await fonts("#product-switcher-button .product-switcher__name"),
        /Times/,
      );
      assert.deepEqual(fixture.errors, []);
    },
  );

  test(
    "names keep their own direction but line up with the page",
    async (t) => {
      const fixture = await scenario(browser, {
        mobile: true,
        pay: "active",
        organizations: [organization("Grand Hotel")],
      });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      // How far the text of an element sits from its line's start or end.
      const gaps = (selector) =>
        page.locator(selector).first().evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const text = range.getBoundingClientRect();
          const box = element.getBoundingClientRect();
          return {
            right: Math.round(box.right - text.right),
            left: Math.round(text.left - box.left),
          };
        });
      await page.clock.install();
      await openDashboard(page, "/dashboard/host/?lang=he&org=grand-hotel&view=systems");
      await settled(page);
      assert.equal(await page.locator(selectedOrganization + " bdi").evaluate(node => getComputedStyle(node).direction), "ltr");
      for (const selector of [selectedOrganization, "#account-name"]) {
        if (selector === "#account-name")
          await page.locator("#account-button").click();
        assert.ok((await gaps(selector)).right <= 1, `${selector} on the right`);
      }
      await page.keyboard.press("Escape");
      await page.locator("#product-switcher-button").click();
      assert.ok(
        (await gaps(".product-switcher__label strong")).right <= 1,
        "product names on the right",
      );
      await page.keyboard.press("Escape");

      const pending = await scenario(browser, {
        mobile: true,
        host: "pending",
        hostRole: null,
        invited: true,
      });
      t.after(() => pending.context.close());
      await pending.page.clock.install();
      await openDashboard(pending.page, "/dashboard/host/?lang=he");
      await pending.page.locator(".join-card").waitFor();
      const joinName = await pending.page
        .locator(".join-card__details strong")
        .evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return Math.round(
            element.getBoundingClientRect().right -
              range.getBoundingClientRect().right,
          );
        });
      assert.ok(joinName <= 1, "the organization name sits over its date");

      const english = await scenario(browser, {
        organizations: [{ ...organization("מלון גרנד"), id: "grand" }],
      });
      t.after(() => english.context.close());
      await english.page.clock.install();
      await openDashboard(english.page, "/dashboard/host/?org=grand&view=systems");
      await settled(english.page);
      assert.equal(
        await english.page.locator(selectedOrganization + " bdi").evaluate(node => getComputedStyle(node).direction),
        "rtl",
      );
      const left = await english.page
        .locator(selectedOrganization)
        .evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return Math.round(
            range.getBoundingClientRect().left -
              element.getBoundingClientRect().left,
          );
        });
      assert.ok(left <= 1, "a Hebrew name on an English page sits on the left");
      assert.deepEqual(
        [...fixture.errors, ...pending.errors, ...english.errors],
        [],
      );
    },
  );

  test(
    "the phone menu supports keyboard access and restores focus when the organization menu closes",
    async (t) => {
      const fixture = await scenario(browser, {
        mobile: true,
        organizations: [organization("Grand Hotel"), organization("Beach House")],
      });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await page.clock.install();
      await openDashboard(page, "/dashboard/host/?lang=he&org=grand-hotel&view=systems");
      await page.locator("[data-cookie-reject]").click();
      const nav = page.locator("#host-section-navigation");
      const picker = nav.locator(".manager-organization-picker-trigger");
      assert.equal(await page.locator(".workspace-menu-toggle").isHidden(), true);
      assert.equal(await page.locator("#host-tabbar").isHidden(), true);
      // The organization and its screens are under "More" in the bottom bar.
      const more = page.locator("#host-sidebar .wm-more");
      const openMore = async () => {
        await more.focus();
        await page.keyboard.press("Enter");
        assert.equal(await more.getAttribute("aria-expanded"), "true");
      };
      assert.equal(await picker.isVisible(), false);
      await openMore();
      await picker.focus();
      await page.keyboard.press("Enter");
      const option = page.locator('.manager-organization-option[data-organization-id="beach-house"]');
      await option.waitFor();
      await page.keyboard.press("Escape");
      await option.waitFor({ state: "hidden" });
      assert.equal(await picker.evaluate(node => node === document.activeElement), true);
      assert.equal(await more.getAttribute("aria-expanded"), "true", "Escape closes only the organization menu");
      const calendar = nav.locator('button[data-view-id="calendar"]');
      await calendar.focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.body.dataset.hostViewId === "calendar");
      assert.equal(await more.getAttribute("aria-expanded"), "false", "choosing a screen closes the menu");
      assert.equal(new URL(page.url()).searchParams.get("view"), "calendar");
      assert.equal(await calendar.getAttribute("aria-current"), "page");
      for (const selector of [".host-topbar", "#main-content", "#host-sidebar"])
        assert.equal(await page.locator(selector).evaluate(node => node.inert), false, selector);
      assert.ok(await noSidewaysScroll(page));
      assert.deepEqual(fixture.errors, []);
    },
  );

  for (const role of ["staff", "owner"])
    test(
      `joining from a pending account opens the full workspace (${role})`,
      async (t) => {
        const fixture = await scenario(browser, {
          mobile: true,
          host: "pending",
          hostRole: null,
          invited: true,
          inviteRole: role,
          enrolled: role === "owner",
          verified: role === "owner",
          joinedOrganizations: [
            { ...organization("Invited Hotel", role), id: "fixture-org" },
          ],
        });
        t.after(() => fixture.context.close());
        const page = fixture.page;
        await page.goto(origin + "/dashboard/host/");
        await page.locator("[data-cookie-reject]").click();
        const join = page.getByRole("button", {
          name: "Join Invited Hotel",
          exact: true,
        });
        await join.waitFor();
        assert.equal(
          await page.evaluate(() =>
            document.body.classList.contains("host-menu-empty"),
          ),
          true,
        );
        await join.click();
        if (role === "owner") {
          await page.locator('#mfa-challenge input[name="code"]').fill("123456");
          await page.locator('#mfa-challenge button[type="submit"]').click();
        }
        await page.waitForFunction(
          () => document.body.dataset.hostAccess === "member",
        );
        // The menu is back at once, also while the workspace still loads.
        assert.equal(
          await page.evaluate(() =>
            document.body.classList.contains("host-menu-empty"),
          ),
          false,
        );
        await settled(page);
        assert.equal(fixture.state.accepted, true);
        await page.waitForFunction(() => document.body.dataset.hostViewId === "choose-organization");
        await page.locator('[data-organization="fixture-org"]').getByRole("button", { name: "Open organization" }).click();
        await page.waitForFunction(() => document.body.dataset.hostViewId === "systems");
        await page.locator("#host-sidebar .wm-more").click();
        await page.locator('#host-section-navigation button[data-view-id="systems"]').waitFor();
        assert.equal(await page.locator("#host-tabbar").isVisible(), false);
        const views = await page
          .locator("#host-section-navigation button:not([hidden])")
          .evaluateAll((items) => items.map((item) => item.dataset.viewId));
        assert.ok(views.includes("systems") && views.includes("bookings"));
        assert.equal(views.includes("my-systems"), false, "no My systems");
        assert.equal(
          views.includes("api-keys"),
          role === "owner",
          "Connect follows integrations:write",
        );
        assert.equal(
          await page.locator(selectedOrganization).innerText(),
          "Invited Hotel",
        );
        assert.equal(
          fixture.calls.some((call) => call.path?.startsWith("/api/v1/me/")),
          false,
        );
        assert.deepEqual(fixture.errors, []);
      },
    );

  test(
    "the join view speaks of joining in Hebrew and shows local time",
    async (t) => {
      const fixture = await scenario(browser, {
        mobile: true,
        host: "pending",
        hostRole: null,
        invited: true,
        inviteRole: "staff",
        timezoneId: "Asia/Jerusalem",
        acceptError: { status: 410, code: "INVITATION_EXPIRED" },
      });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await page.goto(origin + "/dashboard/host/?lang=he");
      const card = page.locator(".join-card");
      await card.waitFor();
      // 10:00 UTC is 13:00 in Jerusalem on 15 October.
      const until = await card.locator("small").innerText();
      assert.match(until, /13:00/);
      assert.doesNotMatch(until, /10:00|UTC/);
      await page
        .getByRole("button", { name: "הצטרפות ל־Invited Hotel", exact: true })
        .click();
      const status = page.locator(".join-view__status");
      await status
        .getByText("הבקשה להצטרף לארגון פגה. בקשו מהבעלים לשלוח בקשה חדשה.", {
          exact: true,
        })
        .waitFor();
      assert.equal(
        await page
          .locator(".join-view")
          .getByRole("button", { name: "בדיקה חוזרת", exact: true })
          .isVisible(),
        true,
      );
      // "הזמנות" means bookings: nothing in the join view uses the word.
      assert.doesNotMatch(await page.locator(".join-view").innerText(), /הזמנ/);
      assert.doesNotMatch(
        await page.locator("#join-organization").getAttribute("aria-label"),
        /הזמנ/,
      );
      assert.equal(fixture.state.accepted, undefined);
      assert.deepEqual(fixture.errors, []);
    },
  );

  test(
    "a request to join whose owner is no longer active says so and keeps the join view",
    async (t) => {
      const fixture = await scenario(browser, {
        host: "pending",
        hostRole: null,
        invited: true,
        inviteRole: "staff",
        acceptError: { status: 403, code: "INVITER_ACCESS_DENIED" },
      });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await page.goto(origin + "/dashboard/host/");
      await page.locator("[data-cookie-reject]").click();
      await page
        .getByRole("button", { name: "Join Invited Hotel", exact: true })
        .click();
      await page
        .locator(".join-view__status")
        .getByText(
          "The owner who asked you to join is no longer active. Ask an active owner to send a new request.",
          { exact: true },
        )
        .waitFor();
      // The refusal never ends Host: no return to the product picker.
      await page.waitForTimeout(300);
      assert.equal(new URL(page.url()).pathname, "/dashboard/host/");
      assert.equal(await page.locator(".join-card").count(), 1);
      assert.equal(
        await page
          .locator(".join-view")
          .getByRole("button", { name: "Check again", exact: true })
          .isVisible(),
        true,
      );
      assert.equal(
        fixture.calls.filter(
          (call) =>
            call.path === "/api/v1/auth/invitations/owner-invite/accept",
        ).length,
        1,
      );
      assert.equal(fixture.state.accepted, undefined);
      assert.deepEqual(fixture.errors, []);
    },
  );

  test(
    "a disabled product's ⓘ says why, not only its state",
    async (t) => {
      for (const language of ["en", "he"]) {
        const fixture = await scenario(browser, {
          manager: "mfa-required",
          viewport: { width: 320, height: 800 },
        });
        t.after(() => fixture.context.close());
        const page = fixture.page;
        await page.goto(
          origin + "/dashboard/" + (language === "he" ? "?lang=he" : ""),
        );
        await page.locator("#product-switcher-button").click();
        const option = page.locator('[data-product-option="manager"]');
        assert.equal(await option.getAttribute("aria-disabled"), "true");
        const state = await option
          .locator(".product-switcher__state")
          .innerText();
        const reason = await option
          .locator(".product-switcher__reason")
          .textContent();
        assert.equal(
          reason,
          language === "he"
            ? "קודם מאמתים את אפליקציית האימות בעמוד המוצרים."
            : "Verify your authenticator on the products page first.",
        );
        assert.notEqual(reason.replace(/\.$/, ""), state);
        assert.deepEqual(fixture.errors, []);
      }
    },
  );

  // The fixture keeps auth_time stale, so each write (even a retry) must
  // prompt for fresh MFA. Reject the first code before allowing a valid one.
  async function confirmFreshMfa(page, writes, expectedWrites = 0) {
    const challenge = page.locator("#mfa-challenge");
    await challenge.waitFor();
    const code = challenge.locator('input[name="code"]');
    const confirm = challenge.locator('button[type="submit"]');
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    if (!expectedWrites) {
      await code.fill("000000");
      await confirm.click();
      await challenge.locator('[data-error-code="auth/invalid-verification-code"]').waitFor();
    }
    assert.equal(writes.length, expectedWrites, "No organization change before fresh MFA");
    await code.fill("123456");
    await confirm.click();
    await challenge.waitFor({ state: "hidden" });
  }

  test(
    "Overview creates an owner-designated organization after fresh MFA",
    async (t) => {
      const { page, root, calls, organizations, errors } = await hostDirectory(t);
      const created = [];
      // Host creates for the signed-in account. Only Manager accepts an
      // existing owner's email, so exercise both paths from the same dialog.
      for (const product of ["host", "manager"]) {
        const endpoint = product === "host" ? "/api/v1/organizations"
          : "/api/v1/manager/admin/organizations";
        await page.route("**" + endpoint, (route) => {
          const request = route.request();
          const body = request.postDataJSON();
          created.push({ method: request.method(), product, body, key: request.headers()["idempotency-key"] });
          const org = {
            id: "new-" + product,
            name: body.name,
            status: "active",
            products: { [product]: "active" },
          };
          organizations.push(org);
          return route.fulfill({ status: 201, json: { organization: org } });
        });
      }
      await root.locator('button[data-role="organizations"]').click();
      const create = root.getByRole("button", { name: "Create organization", exact: true });
      const modal = page.locator('dialog[aria-labelledby="platform-create-organization-title"]');
      const product = modal.locator('select[name="product"]');
      const owner = modal.locator('input[name="email"]');
      const submit = modal.locator('button[type="submit"]');
      await create.click();
      assert.equal(await product.inputValue(), "host");
      assert.equal(await owner.isDisabled(), true);
      await modal.locator('input[name="name"]').fill("New Hotel");
      await submit.click();
      await confirmFreshMfa(page, created);
      await root.locator(".platform-admin-organization").getByText("New Hotel", { exact: true }).waitFor();
      assert.equal(created.length, 1);
      assert.equal(created[0].product, "host");
      assert.equal(created[0].method, "POST");
      assert.deepEqual(created[0].body, {
        name: "New Hotel",
        timezone: await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"),
      });
      assert.match(created[0].key, /^[a-f0-9-]{36}$/);

      await create.click();
      await product.selectOption("manager");
      await modal.locator('input[name="name"]').fill("New Building");
      assert.equal(await owner.evaluate((el) => el.required), true);
      await owner.fill("new-owner@example.test");
      await submit.click();
      await confirmFreshMfa(page, created, 1);
      await root.locator(".platform-admin-organization").getByText("New Building", { exact: true }).waitFor();
      assert.equal(created.length, 2);
      assert.equal(created[1].product, "manager");
      assert.equal(created[1].method, "POST");
      assert.equal(created[1].body.name, "New Building");
      assert.equal(created[1].body.email, "new-owner@example.test");
      assert.match(created[1].body.requestId, /^[a-f0-9-]{36}$/);
      assert.equal(calls.filter((call) => call === "reauth").length, 2);
      assert.deepEqual(errors, []);
    },
  );

  for (const mobile of [false, true])
    test(
      `administrator Overview, fresh MFA and archive confirmation (${mobile ? "mobile" : "desktop"})`,
      async (t) => {
        const { page, root, organizations, calls, errors } = await hostDirectory(t, { mobile });
        const hotel = {
          id: "fixture-org",
          name: "Fixture Hotel",
          status: "active",
          version: 4,
          products: { host: "active", manager: "active" },
        };
        organizations.push(hotel);
        const writes = [];
        let linkedSystems = true;
        await page.route("**/api/v1/platform/directory/organizations/fixture-org/delete", (route) => {
          const request = route.request();
          writes.push({
            method: request.method(),
            body: request.postDataJSON(),
            key: request.headers()["idempotency-key"],
          });
          if (linkedSystems)
            return route.fulfill({
              status: 409,
              json: { error: { code: "ORGANIZATION_HAS_SYSTEMS" } },
            });
          organizations.length = 0;
          return route.fulfill({ json: { id: hotel.id, archived: true } });
        });
        await root.locator('button[data-role="admin"]').click();
        await root.locator(".platform-admin-person-summary").click();
        await root.locator(".directory-sensitive summary").click();
        assert.equal(await root.getByRole("button", {
          name: "Permanently delete account: fixture@example.test", exact: true,
        }).isDisabled(), true);
        await root.locator(".directory-dismiss").click();
        await root.locator('button[data-role="organizations"]').click();
        await root.locator(".platform-admin-organization").click();
        await root.locator(".directory-sensitive summary").click();
        const remove = root.locator('.platform-admin-organization-delete[aria-label="Delete organization: Fixture Hotel"]');
        await remove.waitFor();
        if (process.env.WIFIGATE_SCREENSHOT_DIR)
          await page.screenshot({
            path: path.join(
              process.env.WIFIGATE_SCREENSHOT_DIR,
              `v1-overview-${mobile ? "mobile" : "desktop"}.png`,
            ),
            fullPage: true,
          });
        const modal = page.locator('dialog[aria-labelledby="platform-delete-organization-title"]');
        const name = modal.locator('input[name="confirmName"]');
        const submit = modal.locator('button[type="submit"]');
        await remove.click();
        assert.match(await modal.innerText(), /every linked WIFIGATE product/);
        assert.match(await modal.innerText(), /Linked systems must be unassigned first/);
        await name.fill("Wrong name");
        assert.equal(await submit.isDisabled(), true);
        await modal.getByRole("button", { name: "Cancel", exact: true }).click();
        await modal.waitFor({ state: "detached" });
        assert.equal(writes.length, 0);
        assert.equal(calls.includes("reauth"), false);

        await remove.click();
        await name.fill(hotel.name);
        await submit.click();
        await confirmFreshMfa(page, writes);
        await modal.getByText(/Nothing was deleted/).waitFor();
        assert.equal(writes.length, 1);
        assert.equal(await remove.count(), 1);
        assert.equal(await name.inputValue(), hotel.name);
        assert.equal(writes[0].method, "POST");
        assert.deepEqual(writes[0].body, {
          confirmName: hotel.name,
          expectedVersion: hotel.version,
        });
        assert.match(writes[0].key, /^[a-f0-9-]{36}$/);

        // Retrying the same operation after the systems were unassigned
        // must carry the original idempotency key, even with another MFA.
        linkedSystems = false;
        await submit.click();
        await confirmFreshMfa(page, writes, 1);
        await modal.waitFor({ state: "detached" });
        await root.getByText("No matching results found.", { exact: true }).waitFor();
        assert.equal(await remove.count(), 0);
        assert.equal(writes.length, 2);
        assert.deepEqual(writes[1], writes[0]);
        assert.equal(calls.filter((call) => call === "reauth").length, 2);
        assert.ok(await noSidewaysScroll(page));
        assert.deepEqual(errors, []);
      },
    );
});
