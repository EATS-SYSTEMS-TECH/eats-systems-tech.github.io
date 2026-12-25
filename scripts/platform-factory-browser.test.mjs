import test from "node:test";
import assert from "node:assert/strict";
import { startSite, scenario } from "./platform-test-fixtures.mjs";
import { passGateGame } from "./gate-game-helper.mjs";

const factoryRoute = "/dashboard/factory/?lang=he";
const permissions = {
  enrolled: true,
  verified: true,
  host: "no-plan",
  hostRole: null,
  pay: "no-plan",
  manager: "no-plan",
};

const fixtureService = {
  available: false,
  reason: "TRUSTED_FIXTURE_UNAVAILABLE",
};
const plannedBatches = [
  {
    id: "prod-batch-8",
    label: "Authorized 8 MB batch",
    releaseId: "WGREL-fixture.8.0",
    profile: "8.0",
    remaining: 4,
    enabled: true,
  },
  {
    id: "prod-batch-16",
    label: "Authorized 16 MB batch",
    releaseId: "WGREL-fixture.16.0",
    profile: "16.1",
    remaining: 3,
    enabled: true,
  },
];
const approvedStation = {
  id: "assigned-station",
  label: "Authorized test station",
  enabled: true,
  activeJobId: null,
  batches: plannedBatches,
};
const workstationField = (page, field) =>
  page.locator("#factory-workstation [data-factory=" + JSON.stringify(field) + "]");

async function mockWorkstation(context, options = {}) {
  const mock = {
    role: "founder",
    stations: [approvedStation],
    jobs: [],
    writes: [],
    unavailable: false,
    failFirstQueue: false,
    ...options,
  };
  await context.route((url) => url.pathname === "/api/v1/factory/workspace", (route) => (
    mock.unavailable
      ? route.fulfill({ status: 503, json: { error: { code: "FACTORY_SERVICE_UNAVAILABLE" } } })
      : route.fulfill({ json: { mode: "PROD", role: mock.role, provisioning: fixtureService, stations: mock.stations } })
  ));
  await context.route((url) => url.pathname === "/api/v1/factory/jobs", async (route) => {
    const req = route.request();
    if (req.method() === "GET") {
      const stationId = new URL(req.url()).searchParams.get("stationId");
      return route.fulfill({ json: { jobs: mock.jobs.filter((job) => job.stationId === stationId), nextCursor: null } });
    }
    assert.equal(req.method(), "POST");
    const body = req.postDataJSON();
    const key = req.headers()["idempotency-key"];
    mock.writes.push({ body, key });
    if (mock.failFirstQueue && mock.writes.length === 1) {
      return route.fulfill({ status: 503, json: { error: { code: "FACTORY_SERVICE_UNAVAILABLE" } } });
    }
    const batch = mock.stations.find((station) => station.id === body.stationId)?.batches.find(
      (entry) => entry.id === body.batchId,
    );
    assert.ok(batch, "The queued batch must belong to the selected station");
    const job = {
      id: "factory-job-queue-test",
      stationId: body.stationId,
      batchId: body.batchId,
      releaseId: batch.releaseId,
      profile: batch.profile,
      status: "PENDING_FIXTURE",
      createdAt: "2026-11-26T10:10:00Z",
      canCancel: true,
      canQuarantine: false,
    };
    mock.jobs.unshift(job);
    return route.fulfill({ status: 201, json: { job } });
  });
  return mock;
}

test("only founders see the Factory tile and open its workspace; a stored operator grant opens nothing", async (t) => {
  const { origin, browser } = await startSite(t);
  const scenarios = [
    { name: "founder", options: { platformRole: "admin", host: "active" }, founder: true },
    { name: "operator grant", options: { host: "active", factoryAccess: true, mobile: true }, founder: false },
    { name: "ordinary customer", options: { host: "active", factoryAccess: false }, founder: false },
  ];
  for (const entry of scenarios) {
    const { context, page, errors } = await scenario(browser, { ...permissions, ...entry.options });
    try {
      let requests = 0;
      await mockWorkstation(context);
      page.on("request", (request) => { if (new URL(request.url()).pathname.startsWith("/api/v1/factory/")) requests += 1; });
      await page.goto(origin + "/dashboard/?lang=he");
      await page.locator('#platform-status[data-state="ready"]').waitFor({ state: "attached" });
      const tile = page.locator("#founder-tile-factory");
      assert.equal(await tile.count(), Number(entry.founder), entry.name);
      if (entry.founder) {
        assert.equal(await tile.getAttribute("href"), factoryRoute);
        await tile.click();
        await page.getByRole("heading", { name: "WIFIGATE Factory", exact: true }).waitFor();
        assert.equal(await page.locator("#product-workspace").isVisible(), true);
        assert.equal(await page.locator(".platform-header").isVisible(), true, "Factory keeps the shared dashboard bar");
      } else {
        await page.goto(origin + factoryRoute);
        await page.getByText(/אין לחשבון הזה הרשאה/).waitFor();
        assert.equal(await page.locator("#product-workspace").isVisible(), false);
        assert.equal(requests, 0, "No Factory data is requested");
      }
      assert.deepEqual(errors, [], entry.name);
    } finally {
      await context.close();
    }
  }
});

test("direct Factory navigation rejects an ordinary account and prompts for a second factor when needed", async (t) => {
  const { origin, browser } = await startSite(t);
  const scenarios = [
    { options: { host: "active", factoryAccess: false }, selector: "#platform-status", text: /אין לחשבון/ },
    { options: { platformRole: "admin", verified: false }, selector: "#platform-security", text: /אימות/ },
  ];
  for (const { options, selector, text } of scenarios) {
    const { context, page } = await scenario(browser, { ...permissions, ...options });
    try {
      await page.goto(origin + factoryRoute);
      await page.locator('#platform-status[data-state="ready"]').waitFor({ state: "attached" });
      const selected = page.locator(selector);
      assert.equal(await selected.isVisible(), true);
      assert.match(await selected.innerText(), text);
      assert.equal(await page.locator("#product-workspace").isVisible(), false);
    } finally {
      await context.close();
    }
  }
});

test("a removed founder role clears the workspace at the next access check", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page, state } = await scenario(browser, { ...permissions, host: "active", platformRole: "admin" });
  t.after(() => context.close());
  await page.goto(origin + factoryRoute);
  await page.getByRole("heading", { name: "WIFIGATE Factory", exact: true }).waitFor();
  state.platformRole = null;
  await page.evaluate(() => window.dispatchEvent(new Event("platform:refresh")));
  await page.getByText(/אין לחשבון הזה הרשאה/).waitFor();
  assert.equal(await page.locator("#product-workspace").isVisible(), false);
  assert.equal(await page.getByRole("heading", { name: "WIFIGATE Factory", exact: true }).count(), 0);
});

test("a founder without plans can sign in from the exclusive workspace link", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page, calls } = await scenario(browser, {
    ...permissions, platformRole: "admin", signedIn: false, verified: false,
  });
  t.after(() => context.close());
  await page.goto(origin + factoryRoute);
  await page.waitForURL((url) => url.pathname === "/he/login/" && url.searchParams.get("next") === factoryRoute);
  await (await passGateGame(page, "google")).click();
  const dialog = page.locator("#mfa-challenge");
  await dialog.locator("input[name=code]").fill("123456");
  await dialog.locator("button[type=submit]").click();
  await page.waitForURL(origin + factoryRoute);
  await page.getByRole("heading", { name: "WIFIGATE Factory", exact: true }).waitFor();
  assert.ok(calls.some((entry) => entry?.path === "/api/v1/platform/login" && entry.method === "POST"));
});

test("the approved desktop and mobile workstation reproduces the flasher layout and its tabs", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const mobile of [false, true]) {
    const { context, page, errors } = await scenario(browser, {
      ...permissions, platformRole: "admin", mobile,
    });
    try {
      const historyJob = {
        id: "factory-journal-test",
        stationId: approvedStation.id,
        batchId: plannedBatches[0].id,
        releaseId: plannedBatches[0].releaseId,
        profile: "8.0",
        status: "CANCELLED",
        createdAt: "2026-11-26T10:10:00Z",
        canCancel: false,
        canQuarantine: false,
      };
      await mockWorkstation(context, { jobs: [historyJob] });
      await page.addInitScript(() => {
        const device = new EventTarget();
        device.name = "Fixture NIIMBOT";
        device.gatt = {
          connect: async () => ({ getPrimaryService: async () => ({}) }),
          disconnect: () => {},
        };
        Object.defineProperty(navigator, "bluetooth", {
          configurable: true,
          value: { requestDevice: async () => device },
        });
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: { writeText: async (value) => { window.fixtureClipboard = value; } },
        });
      });
      await page.goto(origin + (mobile ? factoryRoute : "/dashboard/factory/"));
      await page.locator("#factory-workstation").waitFor();
      await workstationField(page, "station").selectOption(approvedStation.id);
      await workstationField(page, "latest-id").filter({ hasText: /^factory-journal-test$/ }).waitFor();
      const tabs = page.getByRole("tab");
      assert.equal(await tabs.count(), 4);
      assert.deepEqual(
        await tabs.evaluateAll((nodes) => nodes.map((node) => node.dataset.view)),
        ["programming", "printer", "logger", "wfb-table"],
      );
      const style = await page.locator("#factory-workstation").evaluate((workstation) => ({
        sidebar: getComputedStyle(workstation.querySelector(".sidebar")).backgroundColor,
        grid: getComputedStyle(workstation.querySelector(".workspace")).display,
        tabs: getComputedStyle(workstation.querySelector(".tabs")).flexDirection,
        pageFits: document.documentElement.scrollWidth <= window.innerWidth + 1,
      }));
      assert.deepEqual(style, {
        sidebar: "rgb(10, 10, 10)",
        grid: mobile ? "block" : "grid",
        tabs: mobile ? "row" : "column",
        pageFits: true,
      });
      assert.equal(await page.locator("#factory-programming").isVisible(), true);
      assert.equal(await page.locator("#factory-printer").isVisible(), false);
      assert.equal(await page.locator("#factory-logger").isVisible(), false);

      await workstationField(page, "printer-settings").click();
      await page.locator("#factory-printer").waitFor();
      await workstationField(page, "connect").click();
      await workstationField(page, "printer-detail").filter({ hasText: /^(Printer connected|המדפסת מחוברת)$/ }).waitFor();
      await workstationField(page, "disconnect").click();
      assert.equal(await workstationField(page, "disconnect").isDisabled(), true);

      await page.locator("#factory-logger-tab").click();
      await page.locator("#factory-logger").waitFor();
      const log = workstationField(page, "log");
      assert.match(await log.innerText(), /CANCELLED.*factory-journal-test/);
      await workstationField(page, "copy-log").click();
      assert.match(await page.evaluate(() => window.fixtureClipboard), /factory-journal-test/);
      await workstationField(page, "follow-log").uncheck();
      assert.equal(await workstationField(page, "follow-log").isChecked(), false);
      await page.locator("#factory-logger-tab").press("Home");
      await page.locator("#factory-programming").waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await context.close();
    }
  }
});

test("a station and approved batch queue PROD with one idempotency key across a retry", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page, errors } = await scenario(browser, {
    ...permissions, platformRole: "admin",
  });
  t.after(() => context.close());
  const mock = await mockWorkstation(context, {
    failFirstQueue: true,
    stations: [approvedStation, { ...approvedStation, id: "spare-station", label: "Second test station" }],
  });
  await page.goto(origin + "/dashboard/factory/");
  await page.locator("#factory-workstation").waitFor();
  const submit = workstationField(page, "submit");
  const station = workstationField(page, "station");
  await station.locator("option[value=assigned-station]").waitFor({ state: "attached" });
  assert.equal(await submit.isDisabled(), true);
  await station.selectOption(approvedStation.id);
  assert.equal(await submit.isDisabled(), true);
  await workstationField(page, "batch").selectOption(plannedBatches[1].id);
  await page.getByRole("button", { name: "Queue PROD job" }).waitFor();
  assert.match(await workstationField(page, "profile").locator("option").innerText(), /16\.1\s*\/\s*16 MB/);
  assert.equal(await submit.isEnabled(), true);
  await submit.click();
  await workstationField(page, "error").waitFor();
  await submit.click();
  await workstationField(page, "latest-id").filter({ hasText: /^factory-job-queue-test$/ }).waitFor();
  assert.equal(mock.writes.length, 2);
  assert.deepEqual(mock.writes[0].body, { stationId: approvedStation.id, batchId: plannedBatches[1].id });
  assert.match(mock.writes[0].key ?? "", /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
  assert.deepEqual(mock.writes[1], mock.writes[0]);
  assert.equal(await submit.isDisabled(), true);
  assert.equal(await workstationField(page, "cancel-job").isVisible(), true);
  assert.equal(await workstationField(page, "quarantine-job").isVisible(), false);
  assert.equal(await workstationField(page, "progress").getAttribute("value"), "0");
  assert.deepEqual(errors, []);
});

test("disabled stations, active station jobs and disabled batches prevent another PROD queue request", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page } = await scenario(browser, { ...permissions, platformRole: "admin" });
  t.after(() => context.close());
  const unavailableStations = [
    { ...approvedStation, id: "disabled", enabled: false, batches: [plannedBatches[0]] },
    { ...approvedStation, id: "busy", activeJobId: "current-job", batches: [plannedBatches[0]] },
    { ...approvedStation, id: "stopped-batch", batches: [{ ...plannedBatches[0], enabled: false }] },
  ];
  const mock = await mockWorkstation(context, { stations: unavailableStations });
  await page.goto(origin + "/dashboard/factory/");
  const station = workstationField(page, "station");
  await station.locator("option[value=disabled]").waitFor({ state: "attached" });
  for (const stationId of unavailableStations.map(({ id }) => id)) {
    const history = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === "/api/v1/factory/jobs" && url.searchParams.get("stationId") === stationId;
    });
    await station.selectOption(stationId);
    await history;
    assert.equal(await workstationField(page, "submit").isDisabled(), true, stationId);
    await workstationField(page, "program-form").dispatchEvent("submit");
  }
  assert.equal(mock.writes.length, 0);
});

test("workspace API failure clears stale workstation data and keeps all PROD actions unavailable", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page, errors } = await scenario(browser, {
    ...permissions, platformRole: "admin",
  });
  t.after(() => context.close());
  const mock = await mockWorkstation(context);
  await page.goto(origin + "/dashboard/factory/");
  await workstationField(page, "station").locator("option[value=assigned-station]").waitFor({ state: "attached" });
  await workstationField(page, "station").selectOption(approvedStation.id);
  await workstationField(page, "batch").selectOption(plannedBatches[0].id);
  await page.getByRole("button", { name: "Queue PROD job" }).waitFor();

  mock.unavailable = true;
  await workstationField(page, "refresh").click();
  await workstationField(page, "phase").filter({ hasText: /Factory service is unavailable/ }).waitFor();
  assert.equal(await workstationField(page, "station").isDisabled(), true);
  assert.equal(await workstationField(page, "batch").isDisabled(), true);
  assert.equal(await workstationField(page, "submit").isDisabled(), true);
  assert.equal(await page.getByText(approvedStation.label, { exact: true }).count(), 0);
  assert.equal(await page.getByText(plannedBatches[0].releaseId, { exact: true }).count(), 0);
  await workstationField(page, "program-form").dispatchEvent("submit");
  assert.equal(mock.writes.length, 0);
  assert.deepEqual(errors, []);
});

test("signing out removes the private workstation and prevents a late API response from restoring it", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page, state } = await scenario(browser, {
    ...permissions, platformRole: "admin",
  });
  t.after(() => context.close());
  await mockWorkstation(context);
  await page.goto(origin + "/dashboard/factory/");
  const station = workstationField(page, "station");
  await station.locator("option[value=assigned-station]").waitFor({ state: "attached" });
  let sendReply;
  let confirmRequest;
  const pendingRequest = new Promise((resolve) => { confirmRequest = resolve; });
  const deferredReply = new Promise((resolve) => { sendReply = resolve; });
  await context.route((url) => url.pathname === "/api/v1/factory/workspace", async (route) => {
    confirmRequest();
    await deferredReply;
    await route.fulfill({
      json: {
        mode: "PROD",
        role: "founder",
        provisioning: fixtureService,
        stations: [{ ...approvedStation, label: "Late only data" }],
      },
    }).catch(() => {});
  });
  try {
    await workstationField(page, "refresh").click();
    await pendingRequest;
    await workstationField(page, "sign-out").click();
    await page.waitForURL((url) => url.pathname === "/login/");
  } finally {
    sendReply();
  }
  assert.equal(state.signedIn, false);
  assert.equal(await page.locator("#factory-workstation").count(), 0);
  assert.equal(await page.getByText("Late only data", { exact: true }).count(), 0);
  assert.equal(await page.getByText(approvedStation.label, { exact: true }).count(), 0);
});

test("Google founders can open the WFB deep link, page through results, and clear the table on sign-out", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page, errors, state } = await scenario(browser, {
    ...permissions, platformRole: "admin", mobile: true, signedIn: false, verified: false,
  });
  t.after(() => context.close());
  await mockWorkstation(context, { role: "founder" });
  const nextCursor = "a".repeat(64);
  const requestedCursors = [];
  await context.route((url) => url.pathname === "/api/v1/factory/wfb-table", (route) => {
    const request = route.request();
    const { searchParams } = new URL(request.url());
    const cursor = searchParams.get("cursor");
    requestedCursors.push(cursor);
    assert.equal(request.method(), "GET");
    assert.equal(request.headers().authorization, "Bearer isolated-token");
    assert.equal(request.headers()["x-firebase-appcheck"], "browser-app-check");
    assert.equal(searchParams.get("limit"), "50");
    return route.fulfill({ json: cursor === null ? { items: [], nextCursor } : {
      // A legacy code (WG, BU, WO) reads exactly as its current line.
      items: [{ systemId: "17825", productLine: "WG", hardwareType: "16.1",
        firmwareVersion: "W.12.26.4", mode: "prod", updatedAt: "2026-12-08T10:10:00Z",
        devicePublicKey: "must-never-appear" },
      { systemId: "17826", productLine: "BS", hardwareType: "8.0",
        firmwareVersion: "W.12.26.9", mode: "prod", updatedAt: "2026-12-17T10:10:00Z" },
      { systemId: "17827", productLine: "BL", hardwareType: "16.1",
        firmwareVersion: "W.12.26.9", mode: "prod", updatedAt: "2026-12-17T10:11:00Z" },
      ...["WL", "RL", "AL"].map((productLine, index) => ({
        systemId: String(17828 + index), productLine, hardwareType: "16.1",
        firmwareVersion: "W.12.26.9", mode: "dev", updatedAt: "2026-12-17T10:12:00Z",
      })),
      // The S lines fit the 8 MB board; a former shutter size reads as Roller shutter.
      ...[["WS", "8.0"], ["AS", "8.0"], ["RM", "16.0"], ["AM", "16.0"]].map(([productLine, hardwareType], index) => ({
        systemId: String(17860 + index), productLine, hardwareType,
        firmwareVersion: "W.12.26.9", mode: "prod", updatedAt: "2026-12-19T10:10:00Z",
      })),
      // Lines the board cannot carry: L lines before 16.1, M lines on 8.0
      // (also under a legacy code).
      ...[["BL", "16.0"], ["AL", "16.0"], ["WG", "8.0"], ["BU", "8.0"], ["WO", "8.0"], ["WL", "16.0"], ["BM", "8.0"]].map(([productLine, hardwareType], index) => ({
        systemId: String(17840 + index), productLine, hardwareType,
        firmwareVersion: "W.12.26.9", mode: "prod", updatedAt: "2026-12-17T10:13:00Z",
      })),
      { systemId: "17850", productLine: "WO", hardwareType: "16.0",
        firmwareVersion: "W.12.26.9", mode: "prod", updatedAt: "2026-12-17T10:14:00Z" }],
      nextCursor: null,
    } });
  });
  const deepLink = factoryRoute + "#wfb-table";
  await page.goto(origin + deepLink);
  await page.waitForURL((url) => url.pathname === "/he/login/" && url.searchParams.get("next") === deepLink);
  await (await passGateGame(page, "google")).click();
  const dialog = page.locator("#mfa-challenge");
  await dialog.locator("input[name=code]").fill("123456");
  await dialog.locator("button[type=submit]").click();
  await page.waitForURL(origin + deepLink);
  const tab = page.getByRole("tab", { name: "WFB Table", exact: true });
  await tab.waitFor();
  assert.equal(await tab.getAttribute("aria-selected"), "true");
  await page.getByText("אין מערכות זמינות בעמוד הזה.", { exact: true }).waitFor();
  await workstationField(page, "wfb-more").click();
  const body = workstationField(page, "wfb-rows");
  await body.getByText("17825", { exact: true }).waitFor();
  assert.deepEqual(await body.getByRole("cell").allTextContents().then((cells) => cells.slice(0, 5)),
    ["17825", "ALL M", "16.1", "W.12.26.4", "PROD"]);
  assert.deepEqual(await body.getByRole("row").evaluateAll((rows) => rows.map((row) => row.cells[1].textContent)),
    ["ALL M", "Building S", "Building L", "Work L", "Roller shutter", "ALL L", "Work S", "ALL S", "Roller shutter", "ALL M", "Work M"],
    "The WFB table names current lines, reads legacy codes as their line and leaves out lines the board cannot carry");
  for (const systemId of ["17840", "17841", "17842", "17843", "17844", "17845", "17846"])
    assert.equal(await body.getByText(systemId, { exact: true }).count(), 0, `${systemId} is not eligible on its board`);
  assert.equal(await page.getByText("must-never-appear").count(), 0);
  assert.equal(await workstationField(page, "wfb-more").isVisible(), false);
  assert.deepEqual(requestedCursors, [null, nextCursor]);
  await workstationField(page, "sign-out").click();
  await page.waitForURL((url) => url.pathname === "/he/login/");
  assert.equal(state.signedIn, false);
  assert.equal(await body.count(), 0);
  assert.deepEqual(errors, []);
});

test("Apple founder sessions cannot open or request the WFB Table", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const account of [{ platformRole: "admin", signInProvider: "apple.com" }]) {
    const { context, page } = await scenario(browser, { ...permissions, ...account });
    try {
      let requests = 0;
      await context.route((url) => url.pathname === "/api/v1/factory/wfb-table", (route) => {
        requests += 1;
        return route.fulfill({ status: 403 });
      });
      await mockWorkstation(context);
      await page.goto(origin + "/dashboard/factory/");
      await page.getByRole("heading", { name: "WIFIGATE Factory", exact: true }).waitFor();
      assert.equal(await page.getByRole("tab", { name: "WFB Table" }).count(), 0);
      await page.goto(origin + factoryRoute + "#wfb-table");
      await page.getByText("יש להתחבר באמצעות חשבון Google מורשה של מייסד WIFIGATE.").waitFor();
      assert.equal(await page.locator("#factory-wfb-table").count(), 0);
      assert.equal(requests, 0);
    } finally {
      await context.close();
    }
  }
});

test("WFB access denial clears displayed systems and returns to the profile", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page, state } = await scenario(browser, { ...permissions, platformRole: "admin" });
  t.after(() => context.close());
  await mockWorkstation(context, { role: "founder" });
  let denied = false;
  await context.route((url) => url.pathname === "/api/v1/factory/wfb-table", (route) => denied
    ? route.fulfill({ status: 403, json: { error: { code: "WFB_ADMIN_REQUIRED" } } })
    : route.fulfill({ json: { items: [{ systemId: "17825", productLine: "PH", hardwareType: "8.0",
      firmwareVersion: "W.12.26.4", mode: "dev", updatedAt: "2026-12-08T10:10:00Z" }], nextCursor: null } }));
  await page.goto(origin + "/dashboard/factory/#wfb-table");
  const rows = workstationField(page, "wfb-rows");
  await rows.getByText("17825", { exact: true }).waitFor();
  denied = true;
  await workstationField(page, "wfb-refresh").click();
  await page.waitForURL((url) => url.pathname === "/dashboard/");
  assert.equal(await rows.count(), 0);
  assert.equal(await workstationField(page, "wfb-table").count(), 0);
  assert.equal(state.signedIn, true);
  assert.equal(new URL(page.url()).hash, "");
});

const desktopState = Buffer.alloc(32, 1).toString("base64url");
const desktopChallenge = Buffer.alloc(32, 2).toString("base64url");
const desktopCode = Buffer.alloc(32, 3).toString("base64url");
const desktopPort = "48197";
const desktopLink = (language = "he") => `/dashboard/factory/?${new URLSearchParams({
  desktop_wfb: desktopPort, state: desktopState, challenge: desktopChallenge, lang: language,
})}`;

test("Flasher connection survives Google and TOTP then returns only a one-time code to the local window", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page, errors } = await scenario(browser, {
    ...permissions, platformRole: "admin", signedIn: false, verified: false,
  });
  t.after(() => context.close());
  let authorizations = 0;
  let callbacks = 0;
  await context.route((url) => url.pathname === "/api/v1/factory/wfb-desktop/authorize", (route) => {
    authorizations += 1;
    const request = route.request();
    assert.equal(request.method(), "POST");
    assert.deepEqual(request.postDataJSON(), { challenge: desktopChallenge });
    assert.equal(request.headers().authorization, "Bearer isolated-token");
    assert.equal(request.headers()["x-firebase-appcheck"], "browser-app-check");
    return route.fulfill({ status: 201, json: { code: desktopCode } });
  });
  await context.route((url) => url.origin === `http://127.0.0.1:${desktopPort}`, (route) => {
    callbacks += 1;
    const request = route.request();
    const url = new URL(request.url());
    assert.equal(url.pathname, "/desktop/admin/callback");
    assert.deepEqual([...url.searchParams], [["code", desktopCode], ["state", desktopState]]);
    assert.equal(request.headers().authorization, undefined);
    assert.equal(request.headers()["x-firebase-appcheck"], undefined);
    assert.equal(request.headers().referer, undefined);
    return route.fulfill({ body: "Callback received" });
  });

  const deepLink = desktopLink();
  await page.goto(origin + deepLink);
  await page.waitForURL((url) => url.pathname === "/he/login/" && url.searchParams.get("next") === deepLink);
  await (await passGateGame(page, "google")).click();
  const dialog = page.locator("#mfa-challenge");
  await dialog.locator("input[name=code]").fill("123456");
  await dialog.locator("button[type=submit]").click();
  await page.waitForURL(origin + deepLink);
  const connect = page.getByRole("button", { name: "חיבור ל־Flasher", exact: true });
  await connect.waitFor();
  assert.equal(authorizations, 0, "an unsolicited link never pairs automatically");
  assert.equal(await page.getByRole("tab", { name: "WFB Table" }).count(), 0);
  await connect.click();
  await page.waitForURL((url) => url.pathname === "/desktop/admin/callback");
  assert.equal(authorizations, 1);
  assert.equal(callbacks, 1);
  assert.deepEqual(errors, []);
});

test("Flasher rejects malformed callback requests, Factory operators and Apple founders", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const [account, route, message] of [
    [{ platformRole: "admin" }, desktopLink("en") + "&return=https://example.com", /connection request is invalid/],
    [{ platformRole: "admin" }, desktopLink("en").replace(desktopPort, "65536"), /connection request is invalid/],
    [{ platformRole: "admin" }, desktopLink("en") + "&state=" + desktopState, /connection request is invalid/],
    [{ factoryAccess: true, manager: "active" }, desktopLink("en"), /does not have access to this page/],
    [{ platformRole: "admin", signInProvider: "apple.com" }, desktopLink("en"), /account with Founder access/],
  ]) {
    const { context, page } = await scenario(browser, { ...permissions, ...account });
    try {
      let requests = 0;
      await context.route((url) => url.pathname === "/api/v1/factory/wfb-desktop/authorize", (entry) => {
        requests += 1;
        return entry.fulfill({ status: 403 });
      });
      await page.goto(origin + route);
      await page.locator("#platform-status").filter({ hasText: message }).waitFor();
      assert.equal(await page.getByRole("button", { name: "Connect to Flasher" }).count(), 0);
      assert.equal(requests, 0);
    } finally {
      await context.close();
    }
  }
});

test("Flasher cannot be connected from an embedded confirmation page", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page } = await scenario(browser, { ...permissions, platformRole: "admin" });
  t.after(() => context.close());
  let authorizations = 0;
  await context.route((url) => url.pathname === "/api/v1/factory/wfb-desktop/authorize", (route) => {
    authorizations += 1;
    return route.fulfill({ status: 201, json: { code: desktopCode } });
  });
  await page.setContent(`<iframe title="Flasher" src="${origin}${desktopLink("en").replaceAll("&", "&amp;")}"></iframe>`);
  const frame = page.frameLocator('iframe[title="Flasher"]');
  await frame.getByText(/connection request is invalid/).waitFor();
  assert.equal(await frame.getByRole("button", { name: "Connect to Flasher" }).count(), 0);
  assert.equal(authorizations, 0);
});

test("Flasher leaves invalid or denied authorization responses on the browser confirmation", async (t) => {
  const { origin, browser } = await startSite(t);
  const { context, page } = await scenario(browser, { ...permissions, platformRole: "admin" });
  t.after(() => context.close());
  let authorizations = 0;
  await context.route((url) => url.pathname === "/api/v1/factory/wfb-desktop/authorize", (route) => {
    authorizations += 1;
    return authorizations === 1
      ? route.fulfill({ status: 201, json: { code: "https://example.com" } })
      : route.fulfill({ status: 403, json: { error: { code: "WFB_ADMIN_REQUIRED" } } });
  });
  const deepLink = desktopLink("en");
  await page.goto(origin + deepLink);
  const connect = page.getByRole("button", { name: "Connect to Flasher", exact: true });
  await connect.click();
  await page.getByText("The connection did not complete. Try again from the Flasher window.", { exact: true }).waitFor();
  assert.equal(page.url(), origin + deepLink);
  await connect.click();
  await page.getByText("Connecting requires a verified Google account with Founder access.", { exact: true }).waitFor();
  assert.equal(page.url(), origin + deepLink);
  assert.equal(authorizations, 2);
});
