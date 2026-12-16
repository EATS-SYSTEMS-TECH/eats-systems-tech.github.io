import test from "node:test";
import assert from "node:assert/strict";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

const profile = {
  user: {
    uid: "fixture-user",
    name: "Example Operator",
    email: "operator@example.test",
  },
  role: "admin",
  roles: ["admin"],
  account: null,
  organizations: [],
};
const auth = {
  manager: "active",
  enrolled: true,
  verified: true,
  authTime: Math.floor(Date.now() / 1000),
};
const screenshot = async (page, name) => {
  if (process.env.MANAGER_UX_SCREENSHOTS)
    await page.screenshot({
      path: `${process.env.MANAGER_UX_SCREENSHOTS}/${name}.png`,
      fullPage: true,
    });
};

const directoryResponse = {
  counts: { admins: 2, users: 12, total: 14 },
  productCounts: { host: 0, pay: 0, manager: 14 },
  items: [],
  nextCursor: null,
};

async function waitForDirectory(page) {
  // Counts exist as unavailable placeholders before the request completes.
  await page.waitForFunction(
    () =>
      Array.from(
        document.querySelectorAll(".platform-admin-counts strong"),
        (node) => node.textContent,
      ).join("|") === "2|12|14",
  );
}

test("Manager keeps its workspace separate from the directional shared administration entry and history", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"])
    for (const width of [390, 1440]) {
      const { page, context, errors } = await scenario(browser, {
        ...auth,
        platformRole: "admin",
        viewport: { width, height: 900 },
      });
      t.after(() => context.close());
      const managerCalls = [],
        directoryCalls = [];
      await context.route("**/api/v1/manager/**", (route) => {
        const path = new URL(route.request().url()).pathname;
        managerCalls.push(path);
        return route.fulfill({
          json: path.endsWith("/me")
            ? profile
            : { items: [], nextCursor: null },
        });
      });
      await context.route("**/api/v1/platform/directory?*", (route) => {
        directoryCalls.push(new URL(route.request().url()).searchParams);
        return route.fulfill({ json: directoryResponse });
      });
      const suffix = language === "he" ? "?lang=he" : "";
      await page.goto(origin + "/dashboard/manager/" + suffix);
      await page.locator(".manager-nav").waitFor();
      assert.equal(await page.locator(".manager-platform-entry").count(), 0);
      assert.equal(
        await page.locator(".manager-platform-header").isHidden(),
        true,
      );
      assert.equal(
        managerCalls.some((path) => path.includes("/admin/")),
        false,
      );
      assert.equal(directoryCalls.length, 0);
      await screenshot(page, "manager-workspace-" + language + "-" + width);

      await page.goto(origin + "/dashboard/" + suffix);
      const entry = page.locator("#platform-management-entry");
      await entry.waitFor();
      // The shared founder entry now lives inside the profile tools card.
      // Check the actual path into administration, in either direction.
      assert.ok(await entry.evaluate(node => node.closest("#platform-admin-tools-content") !== null));
      await entry.scrollIntoViewIfNeeded();
      const box = await entry.boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= 900);
      assert.ok(box.x >= 0 && box.x + box.width <= width);
      assert.equal(await entry.evaluate(node => getComputedStyle(node).direction), language === "he" ? "rtl" : "ltr");
      assert.equal(
        directoryCalls.length,
        0,
        "the personal dashboard does not read the directory",
      );
      await entry.click();
      await page.waitForURL(origin + "/dashboard/platform/" + suffix);
      await waitForDirectory(page);
      await page.goto(origin + "/dashboard/manager/platform/" + suffix);
      await page.waitForURL(
        (url) =>
          url.pathname === "/dashboard/platform/" &&
          url.searchParams.get("product") === "manager",
      );
      await page.waitForFunction(
        () =>
          document
            .querySelector('.platform-admin-business [data-product="manager"]')
            ?.getAttribute("aria-pressed") === "true",
      );
      await waitForDirectory(page);
      assert.equal(directoryCalls.at(-1).get("product"), "manager");
      assert.deepEqual(
        await page.locator(".platform-admin-counts strong").allTextContents(),
        ["2", "12", "14"],
      );
      assert.equal(
        await page
          .locator(".manager-platform-entry, .manager-platform-tabs")
          .count(),
        0,
      );
      const fits = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
      if (!fits) {
        await screenshot(page, `manager-directory-overflow-${language}-${width}`);
        console.log(await page.evaluate(() => ({ viewport:innerWidth,documentWidth:document.documentElement.scrollWidth,body:document.body.getBoundingClientRect().toJSON(),scrolling:[...document.querySelectorAll("body *")].filter(el => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === "visible").slice(0,12).map(el => ({tag:el.tagName,class:el.className,scroll:el.scrollWidth,client:el.clientWidth,rect:el.getBoundingClientRect().toJSON()}))})));
      }
      assert.equal(fits, true);
      await screenshot(
        page,
        "manager-administration-" + language + "-" + width,
      );
      await page.locator(".platform-management-back").click();
      await page.waitForURL(origin + "/dashboard/" + suffix);
      await entry.waitFor();
      await page.goBack();
      await waitForDirectory(page);
      assert.equal(new URL(page.url()).searchParams.get("product"), "manager");
      assert.equal(
        new URL(page.url()).searchParams.get("lang"),
        language === "he" ? "he" : null,
      );
      assert.equal(directoryCalls.at(-1).get("product"), "manager");
      assert.deepEqual(errors, []);
    }
});

test("legacy Manager administration links preserve language and require verified global authority without product-role escalation", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const options of [
    { managerRole: "admin", platformRole: "admin" },
    { managerRole: "admin" },
    { managerRole: "user" },
    { managerRole: "admin", platformRole: "admin", verified: false },
  ]) {
    const { page, context, calls, errors } = await scenario(browser, {
      ...auth,
      ...options,
    });
    t.after(() => context.close());
    const directoryCalls = [];
    await context.route("**/api/v1/platform/directory?*", (route) => {
      directoryCalls.push(new URL(route.request().url()).searchParams);
      return route.fulfill({ json: directoryResponse });
    });
    await page.goto(origin + "/dashboard/manager/platform/?lang=he");
    await page.waitForURL(
      (url) =>
        url.pathname === "/dashboard/platform/" &&
        url.searchParams.get("product") === "manager",
    );
    await page.locator("#product-switcher-button").waitFor();
    assert.equal(new URL(page.url()).searchParams.get("lang"), "he");
    if (options.platformRole === "admin" && options.verified !== false) {
      await waitForDirectory(page);
      assert.equal(directoryCalls.at(-1).get("product"), "manager");
    } else {
      if (options.platformRole === "admin")
        await page.locator("#platform-security").waitFor();
      else
        assert.match(
          await page.locator("#platform-status").textContent(),
          /WIFIGATE/,
        );
      assert.equal(
        await page.locator("#platform-admin-management").isHidden(),
        true,
      );
      assert.equal(directoryCalls.length, 0);
    }
    assert.equal(
      calls.some((call) => call.path?.startsWith("/api/v1/manager/")),
      false,
      "the retired route does not mount a Manager administration workspace",
    );
    assert.equal(await page.locator(".manager-platform-entry").count(), 0);
    assert.deepEqual(errors, []);
  }

  const signedOut = await scenario(browser, {
    ...auth,
    platformRole: "admin",
    signedIn: false,
  });
  t.after(() => signedOut.context.close());
  await signedOut.page.goto(origin + "/dashboard/manager/platform/?lang=he");
  await signedOut.page.waitForURL((url) => url.pathname === "/he/login/");
  const next = new URL(
    new URL(signedOut.page.url()).searchParams.get("next"),
    origin,
  );
  assert.equal(next.pathname, "/dashboard/platform/");
  assert.equal(next.searchParams.get("product"), "manager");
  assert.equal(next.searchParams.get("lang"), "he");
  assert.equal(
    signedOut.calls.some((call) =>
      call.path?.startsWith("/api/v1/platform/directory"),
    ),
    false,
  );
  assert.deepEqual(signedOut.errors, []);
});

// Exercise the retained Manager administration component directly; public legacy
// URLs intentionally redirect to the shared global console before it can mount.
async function mountManagement(page, origin) {
  await page.route(origin + "/manager-progress-fixture", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><link rel="stylesheet" href="/css/host-portal.css"><link rel="stylesheet" href="/css/platform.css"><link rel="stylesheet" href="/css/manager-dashboard.css"><link rel="stylesheet" href="/css/dashboard-header.css"></head><body class="platform-page" data-product="manager"><main class="platform-shell"><div id="root"></div></main></body></html>',
    }),
  );
  await page.goto(origin + "/manager-progress-fixture");
  await page.evaluate(async () => {
    const { createManagerDashboard } = await import("/js/manager-dashboard.js");
    window.dashboard = createManagerDashboard({
      root: document.querySelector("#root"),
      user: { uid: "fixture-user", getIdToken: async () => "isolated-token" },
      management: true,
      language: "he",
    });
  });
}

test("slow API reads show accessible progress, fence stale content and offer a safe reload after failure", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context, errors } = await scenario(browser, auth);
  t.after(() => context.close());
  let release,
    attempts = 0;
  await context.route("**/api/v1/manager/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/me")) return route.fulfill({ json: profile });
    if (path.endsWith("/admin/overview")) {
      attempts++;
      if (attempts === 1) {
        await new Promise((resolve) => {
          release = resolve;
        });
        return route.fulfill({
          status: 503,
          json: { error: { code: "DEPENDENCY_UNAVAILABLE" } },
        });
      }
      return route.fulfill({ json: { admins: 1, users: 2, organizations: 3 } });
    }
    return route.fulfill({ json: { items: [], nextCursor: null } });
  });
  await mountManagement(page, origin);
  await page
    .locator(".manager-progress")
    .getByText("טוען את תמונת המצב…", { exact: true })
    .waitFor();
  assert.equal(
    await page.locator(".manager-view").getAttribute("aria-busy"),
    "true",
  );
  assert.equal(await page.locator(".manager-view").evaluate(view => view.inert), true);
  assert.equal(await page.locator(".manager-progress.is-page").isVisible(), true);
  await screenshot(page, "manager-overview-loading-he");
  release();
  await page.locator(".manager-status[role=alert]").waitFor();
  assert.equal(await page.locator(".manager-progress").isHidden(), true);
  assert.equal(await page.locator(".manager-loading-panel").count(), 0);
  await page.locator(".manager-retry").click();
  await page.locator(".manager-overview-card").last().waitFor();
  assert.equal(attempts, 2);
  assert.equal(await page.locator(".manager-retry").isHidden(), true);
  assert.deepEqual(errors, []);
});

test("a late failure cannot clear a new view's loading state or replace its content", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context, errors } = await scenario(browser, auth);
  t.after(() => context.close());
  let releaseOverview, releaseOrganizations;
  let finishOverviewResponse;
  const overviewResponseFinished = new Promise(resolve => { finishOverviewResponse = resolve; });
  await context.route("**/api/v1/manager/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/me")) return route.fulfill({ json: profile });
    if (path.endsWith("/admin/overview")) {
      await new Promise((resolve) => {
        releaseOverview = resolve;
      });
      try { return await route.fulfill({ status: 503, json: {} }); }
      finally { finishOverviewResponse(); }
    }
    if (path.endsWith("/admin/organizations"))
      await new Promise((resolve) => {
        releaseOrganizations = resolve;
      });
    return route.fulfill({ json: { items: [], nextCursor: null } });
  });
  await mountManagement(page, origin);
  await page
    .locator(".manager-progress")
    .getByText("טוען את תמונת המצב…", { exact: true })
    .waitFor();
  await page
    .locator(".manager-platform-tabs")
    .getByRole("button", { name: "ארגונים", exact: true })
    .click();
  await page
    .locator(".manager-progress")
    .getByText("טוען ארגונים…", { exact: true })
    .waitFor();
  releaseOverview();
  // Navigation may abort the old fetch, so it need not emit a response event.
  // Release the controlled old handler, then verify the newer view still owns UI.
  await overviewResponseFinished;
  assert.equal(await page.locator(".manager-progress").isVisible(), true);
  assert.equal(
    await page.locator(".manager-view").getAttribute("aria-busy"),
    "true",
  );
  releaseOrganizations();
  await page.locator(".manager-empty-organizations").waitFor();
  assert.equal(await page.locator(".manager-progress").isHidden(), true);
  assert.equal(await page.locator(".manager-status[role=alert]").count(), 0);
  assert.equal(await page.locator(".manager-overview-card").count(), 0);
  assert.deepEqual(errors, []);
});

test("saving forms show pending state, block duplicate submits and retain input after a failure", async (t) => {
  const { origin, browser } = await startSite(t);
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route(origin + "/manager-saving-fixture", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="he" dir="rtl"><head><link rel="stylesheet" href="/css/manager-dashboard.css"></head><body class="platform-page" data-product="manager"></body></html>',
    }),
  );
  await page.goto(origin + "/manager-saving-fixture");
  await page.evaluate(async () => {
    const { createManagerDialog } = await import("/js/manager-dialog.js");
    window.saved = [];
    window.dialogs = createManagerDialog({ language: "he" });
    window.result = window.dialogs.form({
      title: "ארגון חדש",
      message: "",
      fields: [["name", "שם ארגון"]],
      submitLabel: "שמירה",
      errorText: () => "השמירה נכשלה. נסו שוב.",
      onSubmit: async (values) => {
        window.saved.push(values);
        await new Promise((resolve, reject) => {
          window.finishSave = resolve;
          window.failSave = () => reject(new Error("NETWORK_ERROR"));
        });
      },
    });
  });
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("שם ארגון", { exact: true }).fill("Example Hotel");
  await dialog.getByRole("button", { name: "שמירה", exact: true }).click();
  await dialog.locator(".manager-dialog-progress").waitFor();
  assert.equal(await dialog.locator("form").getAttribute("aria-busy"), "true");
  assert.equal(
    await dialog
      .getByRole("button", { name: "שמירה", exact: true })
      .isDisabled(),
    true,
  );
  await page.keyboard.press("Escape");
  assert.equal(await dialog.isVisible(), true);
  await dialog.locator("form").evaluate((form) => form.requestSubmit());
  assert.equal(await page.evaluate(() => window.saved.length), 1);
  await page.evaluate(() => window.failSave());
  await dialog.getByRole("alert").waitFor();
  assert.equal(
    await dialog.getByLabel("שם ארגון", { exact: true }).inputValue(),
    "Example Hotel",
  );
  assert.equal(
    await dialog.locator(".manager-dialog-progress").isHidden(),
    true,
  );
  await dialog.getByRole("button", { name: "שמירה", exact: true }).click();
  await page.evaluate(() => window.finishSave());
  await dialog.waitFor({ state: "detached" });
  assert.deepEqual(await page.evaluate(() => window.saved), [
    { name: "Example Hotel" },
    { name: "Example Hotel" },
  ]);
});

async function gateFixture(t, browser, origin, language = "he", width = 390) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  t.after(() => page.close());
  await page.route(origin + "/manager-feedback-fixture", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html lang="${language}" dir="${language === "he" ? "rtl" : "ltr"}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/host-portal.css"><link rel="stylesheet" href="/css/platform.css"><link rel="stylesheet" href="/css/manager-dashboard.css"></head><body class="platform-page" data-product="manager"><main class="platform-shell"><div id="root"></div></main></body></html>`,
    }),
  );
  await page.goto(origin + "/manager-feedback-fixture");
  await page.evaluate(async (language) => {
    const { createManagerDashboard } = await import("/js/manager-dashboard.js");
    window.connections = [];
    window.commands = [];
    class Connection {
      constructor({ onState }) {
        this.onState = onState;
        window.connections.push(this);
      }
      async open() {
        this.onState("waiting");
        await new Promise((resolve, reject) => {
          this.finish = () => {
            this.session = {};
            this.onState("active");
            resolve();
          };
          this.fail = (code = "NO_COMMUNICATION") =>
            reject(
              typeof code === "object"
                ? Object.assign(new Error("Connection failed"), code)
                : new Error(code),
            );
          this.cancel = () => reject(new Error("CANCELLED"));
        });
      }
      close() {
        this.session = null;
        if (!this.deferCancellation) this.cancel?.();
      }
      async command(cmd) {
        window.commands.push(cmd);
        if (cmd === "ADMIN_GET_OVERVIEW")
          return new Promise((resolve, reject) => {
            this.failRead = () => reject(new Error("NO_COMMUNICATION"));
            this.finishRead = () =>
              resolve({ data: { users: 12, admins: 1, state: "OK" } });
          });
        return { data: { accepted: true } };
      }
    }
    const api = async (path) =>
      path === "/me"
        ? { role: "user", account: { id: "owner" }, organizations: [] }
        : {
            items: [
              {
                id: "test",
                name: "שער לדוגמה בבדיקה",
                type: "gate",
                systemIds: ["synthetic-gate"],
                status: "active",
                version: 1,
                accessNote: {
                  residentName: "Example Resident",
                  note: "Have a good day ;)",
                  address: "123 Example Avenue, Example City",
                  floorNumber: "0",
                },
              },
            ],
            nextCursor: null,
          };
    window.dashboard = createManagerDashboard({
      root: document.querySelector("#root"),
      user: { uid: "test" },
      language,
      api,
      Connection,
    });
    await window.dashboard.ready;
  }, language);
  return page;
}

async function assertCleanConnectionPage(
  page,
  { returnedToSystems = false } = {},
) {
  if (returnedToSystems) {
    await page
      .getByRole("heading", { name: /^(?:המערכות שלי|My systems)$/ })
      .waitFor();
    await page.waitForFunction(
      () =>
        document.querySelector(".manager-view")?.getAttribute("aria-busy") ===
        "false",
    );
  }
  assert.equal(
    await page.locator(".manager-status").innerText(),
    "",
    "the page does not repeat a connection error or stale connected status",
  );
  assert.notEqual(
    await page.locator(".manager-status").getAttribute("data-state"),
    "error",
  );
  assert.equal(
    await page
      .locator(
        ".manager-connection-recovery h3, .manager-connection-recovery p",
      )
      .count(),
    0,
    "recovery keeps controls without a second explanation",
  );
  if (returnedToSystems) {
    assert.equal(
      await page
        .locator(
          ".manager-workspace-head, #manager-content, #manager-tabs, .manager-connection-recovery",
        )
        .count(),
      0,
      "dismissal returns directly to system cards without a system-details intermediary",
    );
    assert.equal(
      (await page
        .getByRole("button", {
          name: /^(?:פתיחת סביבת ניהול|Open workspace)$/,
          exact: true,
        })
        .count()) > 0,
      true,
    );
    assert.equal(await page.locator(".manager-progress").isHidden(), true);
    assert.equal(await page.locator(".manager-loading-panel").count(), 0);
    assert.equal(
      await page.locator(".manager-view").getAttribute("aria-busy"),
      "false",
    );
  }
}

test("gate connection exposes waiting, verification, success and live-data loading without issuing a gate action", async (t) => {
  const { origin, browser } = await startSite(t);
  const page = await gateFixture(t, browser, origin);
  await page
    .getByRole("button", { name: "פתיחת סביבת ניהול", exact: true })
    .click();
  await page
    .locator('.manager-connection-dialog[data-stage="waiting"]')
    .waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "ביטול וחזרה", exact: true })
      .isEnabled(),
    true,
  );
  await screenshot(page, "manager-connection-waiting-he-390");
  await page.evaluate(() => window.connections[0].onState("connecting"));
  await page
    .locator('.manager-connection-dialog[data-stage="connecting"]')
    .waitFor();
  await page.evaluate(() => window.connections[0].finish());
  await page
    .locator('.manager-connection-dialog[data-stage="loading"]')
    .waitFor();
  await page.waitForFunction(
    () => typeof window.connections[0].finishRead === "function",
  );
  assert.equal(await page.locator(".manager-progress").isHidden(), true);
  assert.equal(await page.locator(".manager-loading-panel").count(), 0);
  assert.equal(
    await page.getByRole("progressbar").getAttribute("aria-valuenow"),
    "2",
  );
  assert.equal(
    await page.locator("#manager-content").evaluate((el) => el.inert),
    true,
  );
  await page.evaluate(() => window.connections[0].finishRead());
  await page
    .locator(".manager-connection-dialog")
    .waitFor({ state: "detached" });
  await page.getByRole("button", { name: "פתיחת שער", exact: true }).waitFor();
  assert.equal(await page.locator(".manager-progress").isHidden(), true);
  assert.equal(
    await page.locator("#manager-content").evaluate((el) => el.inert),
    false,
  );
  assert.deepEqual(await page.evaluate(() => window.commands), [
    "ADMIN_GET_OVERVIEW",
  ]);
  await screenshot(page, "manager-connection-success-he-390");
});

test("failed and cancelled connections stop their spinners and offer recovery without replaying commands", async (t) => {
  const { origin, browser } = await startSite(t);
  const page = await gateFixture(t, browser, origin);
  await page
    .getByRole("button", { name: "פתיחת סביבת ניהול", exact: true })
    .click();
  await page
    .locator('.manager-connection-dialog[data-stage="waiting"]')
    .waitFor();
  await page.evaluate(() => window.connections[0].fail());
  await page
    .locator('.manager-connection-dialog[data-state="error"]')
    .waitFor();
  assert.equal(await page.locator(".manager-progress").isHidden(), true);
  await screenshot(page, "manager-connection-failure-he-390");
  await page
    .getByRole("button", { name: "ניסיון חיבור נוסף", exact: true })
    .click();
  await page
    .locator('.manager-connection-dialog[data-stage="waiting"]')
    .waitFor();
  await page.getByRole("button", { name: "ביטול וחזרה", exact: true }).click();
  await page
    .getByRole("heading", { name: "המערכות שלי", exact: true })
    .waitFor();
  assert.equal(await page.locator(".manager-progress").isHidden(), true);
  assert.equal(await page.locator(".manager-connection-dialog").count(), 0);
  assert.deepEqual(await page.evaluate(() => window.commands), []);
});

test("first data failure stays in the connection popup and never reports a ready workspace", async (t) => {
  const { origin, browser } = await startSite(t);
  const page = await gateFixture(t, browser, origin);
  await page
    .getByRole("button", { name: "פתיחת סביבת ניהול", exact: true })
    .click();
  await page.evaluate(() => window.connections[0].finish());
  await page.waitForFunction(
    () => typeof window.connections[0].failRead === "function",
  );
  await page.evaluate(() => window.connections[0].failRead());
  const failure = page.locator(
    '.manager-connection-dialog[data-state="error"]',
  );
  await failure.waitFor();
  await assertCleanConnectionPage(page);
  assert.equal(
    await failure.getByRole("progressbar").getAttribute("aria-valuenow"),
    "2",
  );
  assert.equal(
    await page
      .locator('.manager-connection-dialog[data-state="complete"]')
      .count(),
    0,
  );
  assert.equal(await page.locator(".manager-progress").isHidden(), true);
  assert.deepEqual(await page.evaluate(() => window.commands), [
    "ADMIN_GET_OVERVIEW",
  ]);
  await page.evaluate(() => window.dashboard.close());
  assert.equal(await page.locator(".manager-connection-dialog").count(), 0);
});

test("cancelling during initial data loading fences late reads and removes the modal", async (t) => {
  const { origin, browser } = await startSite(t);
  const page = await gateFixture(t, browser, origin);
  await page
    .getByRole("button", { name: "פתיחת סביבת ניהול", exact: true })
    .click();
  await page.evaluate(() => window.connections[0].finish());
  await page.waitForFunction(
    () => typeof window.connections[0].finishRead === "function",
  );
  await page.keyboard.press("Escape");
  await page
    .getByRole("heading", { name: "המערכות שלי", exact: true })
    .waitFor();
  await page.evaluate(() => window.connections[0].finishRead());
  assert.equal(
    await page.locator(".manager-connection-dialog, #manager-content").count(),
    0,
  );
  assert.equal(await page.locator(".manager-progress").isHidden(), true);
  assert.deepEqual(await page.evaluate(() => window.commands), [
    "ADMIN_GET_OVERVIEW",
  ]);
});

test("a revoked local Manager authorization explains the failure and dismissal returns directly to system cards", async (t) => {
  const { origin, browser } = await startSite(t);
  const page = await gateFixture(t, browser, origin);
  await page
    .getByRole("button", { name: "פתיחת סביבת ניהול", exact: true })
    .click();
  await page
    .locator('.manager-connection-dialog[data-stage="waiting"]')
    .waitFor();
  await page.evaluate(() => window.connections[0].fail("CREDENTIAL_REVOKED"));
  const failure = page.locator(
    '.manager-connection-dialog[data-state="error"]',
  );
  await failure.waitFor();
  assert.match(await failure.innerText(), /השער דחה את הרשאת Manager/);
  assert.match(await failure.innerText(), /ייתכן שאישור זמני פג/);
  assert.match(
    (
      await failure
        .locator(".manager-connection-dialog__recovery li")
        .allTextContents()
    )[0],
    /נסו תחילה חיבור נוסף/,
  );
  assert.match(await failure.innerText(), /כמנהל מקומי שהרשאתו עדיין תקפה/);
  assert.match(await failure.innerText(), /תפריט החשבון דרך תמונת הפרופיל/);
  assert.match(
    await failure.innerText(),
    /WIFIGATE Manager ולחצו ״סנכרון״ בכרטיס המערכת/,
  );
  assert.match(await failure.innerText(), /האתר אינו יכול לחדש אותה מרחוק/);
  await assertCleanConnectionPage(page);
  await failure
    .getByRole("button", { name: "סגירה וחזרה", exact: true })
    .click();
  await assertCleanConnectionPage(page, { returnedToSystems: true });
  assert.doesNotMatch(
    await page.locator(".manager-shell").innerText(),
    /השער דחה את הרשאת Manager|כמנהל מקומי שהרשאתו עדיין תקפה|CREDENTIAL_REVOKED/,
  );
  assert.equal(await page.locator(".manager-workspace-head").count(), 0);
  assert.deepEqual(await page.evaluate(() => window.commands), []);
});

test("connection errors give localized recovery steps and safe optional diagnostics without exposing backend details", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["en", "he"]) {
    const page = await gateFixture(
      t,
      browser,
      origin,
      language,
      language === "he" ? 390 : 1440,
    );
    await page
      .getByRole("button", {
        name: language === "he" ? "פתיחת סביבת ניהול" : "Open workspace",
        exact: true,
      })
      .click();
    const failure = page.locator(
      '.manager-connection-dialog[data-state="error"]',
    );
    const cases = [
      [
        "CREDENTIAL_REVOKED",
        language === "he" ? /ליד המערכת/ : /near the system/,
      ],
      [
        "CREDENTIAL_UNKNOWN",
        language === "he"
          ? /שהרשאתו עדיין תקפה/
          : /whose access is still valid/,
      ],
      [
        "NO_COMMUNICATION",
        language === "he" ? /מופעלת ומחוברת לאינטרנט/ : /powered on and online/,
      ],
      [
        "BUSY",
        language === "he" ? /חיבור ניהול אחר/ : /Another management session/,
      ],
      ["STORAGE_BUSY", language === "he" ? /המתינו מעט/ : /Wait a moment/],
      [
        "MANAGER_ACCESS_DENIED",
        language === "he" ? /מנהל הארגון/ : /organization administrator/,
      ],
      [
        "RESPONSE_TIMEOUT",
        language === "he"
          ? /בדקו את המצב העדכני ואת ההיסטוריה/
          : /check the current state and history/,
      ],
      [
        "VERSION_UNSUPPORTED",
        language === "he"
          ? /לעדכן את קושחת המערכת/
          : /update the system firmware/,
      ],
      [
        "PRIVATE_UNKNOWN_FAILURE",
        language === "he" ? /מזהה המערכת והזמן/ : /system ID and the time/,
      ],
    ];
    for (const [index, [code, expected]] of cases.entries()) {
      await page.waitForFunction(
        (index) => typeof window.connections[index]?.fail === "function",
        index,
      );
      await page.evaluate(
        ({ index, code }) =>
          window.connections[index].fail({
            code,
            message: "PRIVATE_BACKEND_MESSAGE token=SECRET_SAMPLE",
            reason: "PRIVATE_SERVER_REASON",
          }),
        { index, code },
      );
      await failure.waitFor();
      await assertCleanConnectionPage(page);
      const text = await failure.innerText();
      assert.match(text, expected);
      assert.doesNotMatch(
        text,
        /PRIVATE_BACKEND_MESSAGE|SECRET_SAMPLE|PRIVATE_SERVER_REASON|PRIVATE_UNKNOWN_FAILURE/,
      );
      assert.equal(
        (await failure
          .locator(".manager-connection-dialog__recovery ol li")
          .count()) > 0,
        true,
      );
      const diagnostics = failure.locator(
        ".manager-connection-dialog__diagnostics",
      );
      if (code === "PRIVATE_UNKNOWN_FAILURE") {
        assert.ok(await diagnostics.count() <= 1);
        if (await diagnostics.count()) {
          assert.doesNotMatch(await diagnostics.textContent(), /PRIVATE_|SECRET_SAMPLE/);
          assert.equal(await diagnostics.getAttribute("open"), null, "safe timing diagnostics stay collapsed");
        }
      }
      else {
        assert.doesNotMatch(
          text,
          new RegExp(code),
          "technical code is collapsed by default",
        );
        await diagnostics.locator("summary").click();
        assert.equal(await diagnostics.locator("code").innerText(), code);
      }
      assert.equal(
        await failure.evaluate(
          (dialog) => dialog.scrollWidth <= dialog.clientWidth,
        ),
        true,
      );
      const dismiss = await failure
        .getByRole("button", {
          name: language === "he" ? "סגירה וחזרה" : "Close and return",
          exact: true,
        })
        .boundingBox();
      assert.ok(
        dismiss &&
          dismiss.y >= 0 &&
          dismiss.y + dismiss.height <= 900 &&
          dismiss.height >= 44,
        "recovery actions stay visible and touch sized",
      );
      await failure
        .getByRole("button", {
          name: language === "he" ? "סגירה וחזרה" : "Close and return",
          exact: true,
        })
        .click();
      await assertCleanConnectionPage(page, { returnedToSystems: true });
      assert.equal(await failure.count(), 0);
      assert.doesNotMatch(
        await page.locator(".manager-shell").innerText(),
        expected,
        "dismissed recovery guidance does not remain on the page",
      );
      assert.doesNotMatch(
        await page.locator(".manager-shell").innerText(),
        new RegExp(code),
      );
      await page.evaluate(
        ({ index, code }) => window.connections[index].onState(code),
        { index, code },
      );
      assert.equal(
        await failure.count(),
        0,
        "a repeated failure notification cannot reopen a dismissed error",
      );
      await assertCleanConnectionPage(page, { returnedToSystems: true });
      if (index < cases.length - 1)
        await page
          .getByRole("button", {
            name: language === "he" ? "פתיחת סביבת ניהול" : "Open workspace",
            exact: true,
          })
          .click();
    }
    assert.deepEqual(await page.evaluate(() => window.commands), []);
    await page.evaluate(() => window.dashboard.close());
  }
});

test("disconnects during completion or after a ready workspace show one popup and return to system cards after dismissal", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const completionFinished of [false, true]) {
    const page = await gateFixture(t, browser, origin, "en");
    await page.clock.install();
    await page
      .getByRole("button", { name: "Open workspace", exact: true })
      .click();
    await page.evaluate(() => window.connections[0].finish());
    await page.waitForFunction(
      () => typeof window.connections[0].finishRead === "function",
    );
    await page.evaluate(() => window.connections[0].finishRead());
    await page
      .locator('.manager-connection-dialog[data-state="complete"]')
      .waitFor();
    if (completionFinished) {
      await page.clock.fastForward(500);
      await page
        .locator(".manager-connection-dialog")
        .waitFor({ state: "detached" });
    }
    await page.evaluate(() => {
      window.connections[0].onState("DISCONNECTED");
      window.connections[0].close();
    });
    const failure = page.locator(
      '.manager-connection-dialog[data-state="error"]',
    );
    await failure.waitFor();
    assert.match(
      await failure.innerText(),
      /active connection ended|system disconnected/i,
    );
    await assertCleanConnectionPage(page);
    await page.clock.fastForward(1000);
    assert.equal(
      await failure.count(),
      1,
      "the old completion timer cannot remove the failure popup",
    );
    await failure
      .getByRole("button", { name: "Close and return", exact: true })
      .click();
    await assertCleanConnectionPage(page, { returnedToSystems: true });
    await page.evaluate(() => window.connections[0].onState("DISCONNECTED"));
    assert.equal(await failure.count(), 0);
    assert.deepEqual(await page.evaluate(() => window.commands), [
      "ADMIN_GET_OVERVIEW",
    ]);
    await page.evaluate(() => window.dashboard.close());
  }
});

test("a late open rejection after error dismissal cannot repeat the popup or page explanation", async (t) => {
  const { origin, browser } = await startSite(t);
  const page = await gateFixture(t, browser, origin, "en");
  await page
    .getByRole("button", { name: "Open workspace", exact: true })
    .click();
  await page.waitForFunction(
    () => typeof window.connections[0]?.fail === "function",
  );
  await page.evaluate(() => {
    window.connections[0].deferCancellation = true;
    window.connections[0].onState("NO_COMMUNICATION");
  });
  const failure = page.locator(
    '.manager-connection-dialog[data-state="error"]',
  );
  await failure.waitFor();
  assert.match(await failure.innerText(), /system did not respond/i);
  await assertCleanConnectionPage(page);
  await failure
    .getByRole("button", { name: "Close and return", exact: true })
    .click();
  await page.evaluate(() => window.connections[0].fail("NO_COMMUNICATION"));
  await page.waitForFunction(
    () =>
      document.querySelector(".manager-view").getAttribute("aria-busy") ===
      "false",
  );
  await assertCleanConnectionPage(page, { returnedToSystems: true });
  assert.equal(
    await failure.count(),
    0,
    "the still-pending open catch is fenced by the first failure",
  );
  await page.evaluate(() => window.connections[0].onState("NO_COMMUNICATION"));
  assert.equal(await failure.count(), 0);
  assert.deepEqual(await page.evaluate(() => window.commands), []);
});
