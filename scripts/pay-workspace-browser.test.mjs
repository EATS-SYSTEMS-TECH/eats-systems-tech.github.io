import test from "node:test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { scenario, startSite, waitForDashboardStartup } from "./platform-test-fixtures.mjs";
import { openPayPage, openPayProduct } from "./lib/pay-workspace-page.mjs";

const ID = "a".repeat(64), PUBLIC = "b".repeat(64), OTHER = "c".repeat(64), STAY = "d".repeat(64), TICKET = "e".repeat(64);
const KEY = /^[a-f0-9-]{36}$/;
// The settings the server sends for a point. It refuses a change with any other.
const config = {
  displayName: "Harbour entrance", description: "Visitor parking entrance", currency: "ILS", priceMinor: 1200,
  graceMinutes: 10, maxSessionMinutes: 1440, accessMode: "single-entry", validityMin: 15, windowMin: 60,
  hourlyRateMinor: 800, dailyCap: 5000, installationConfirmed: false, exitGraceMin: 15, capacity: null, supportPhone: "",
  enabled: false,
};
const system = () => ({ id: ID, type: "gate", name: "Harbour gate", targetId: "fixture-gate", systemIds: ["fixture-gate"], status: "active", version: 1, organization: null, permissions: { canConfigure: true, canRemove: true, canAssignOrganization: true }, capabilities: { paymentModes: ["single-entry", "metered", "timed"], paymentsEnabled: false, physicalOpening: false }, config: { ...config }, publicPoint: { id: PUBLIC, url: `/pay/point/?id=${PUBLIC}`, status: "preview_only" } });
const evidence = process.env.WIFIGATE_PAY_SCREENSHOTS;
async function shot(page, name) {
  if (!evidence) return;
  await mkdir(evidence, { recursive: true });
  await page.evaluate(() => Promise.all(document.getAnimations().filter(animation => animation.effect?.getComputedTiming().endTime !== Infinity).map(animation => animation.finished.catch(() => {}))));
  await page.screenshot({ path: path.join(evidence, name + ".png"), fullPage: true });
}
// A price estimate and a ticket check are sent as POST and change nothing.
const isChange = call => call.method !== "GET" && !/\/(?:estimate|verify)$/.test(call.path);
async function setup(t, browser, options = {}) {
  const fixture = await scenario(browser, { pay: "active", manager: "no-plan", verified: true, enrolled: true, ...options });
  t.after(() => fixture.context.close());
  const state = { system: system(), items: null, organizationItems: null, organizationRole: "owner", calls: [], conflict: false, listError: null, denied: false, next: false, loseSaveResponse: false, receipts: new Map() };
  await fixture.context.route("**/api/v1/pay/**", async route => {
    const request = route.request(), url = new URL(request.url()), method = request.method();
    const body = request.postDataJSON();
    state.calls.push({ path: url.pathname, query: url.search, method, body, headers: request.headers() });
    assert.equal(request.headers().authorization, "Bearer isolated-token");
    assert.equal(request.headers()["x-firebase-appcheck"], "browser-app-check");
    const fail = (status, code) => route.fulfill({ status, json: { error: { code } } });
    if (state.denied) return fail(403, "PAY_ACCESS_DENIED");
    // The server accepts a change only within five minutes of a sign-in.
    if (state.refusals && isChange({ path: url.pathname, method })) { state.refusals--; return fail(403, "RECENT_REAUTH_REQUIRED"); }
    if (url.pathname === "/api/v1/pay/me") return route.fulfill({ json: { user: { uid: "fixture-user", email: "fixture@example.test", name: "Fixture User" }, role: "user", personalRole: "user", canManageSystems: true, uploadEnabled: true, paymentsEnabled: false, organizations: [{ id: "fixture-org", name: "Harbour organization", role: state.organizationRole }, { id: "viewer-org", name: "Read-only organization", role: "viewer" }] } });
    if (url.pathname === "/api/v1/pay/systems") {
      if (state.listError) return fail(state.listError, "UNAVAILABLE");
      if (state.pages) return route.fulfill({ json: state.pages.shift() });
      if (url.searchParams.has("organizationId")) return route.fulfill({ json: { items: state.organizationItems ?? [], nextCursor: null, paymentsEnabled: false } });
      if (url.searchParams.has("cursor")) return route.fulfill({ json: { items: [{ ...system(), id: OTHER, name: "Second linked system" }], nextCursor: null, paymentsEnabled: false } });
      return route.fulfill({ json: { items: state.items ?? [state.system], nextCursor: state.next ? "fixture-cursor" : null, paymentsEnabled: false } });
    }
    if (url.pathname === `/api/v1/pay/systems/${ID}` && method === "GET") return route.fulfill({ json: { system: state.system, paymentsEnabled: false } });
    if (url.pathname.endsWith("/config") && method === "PATCH") {
      if (state.conflict) return fail(409, "VERSION_CONFLICT");
      const key = request.headers()["idempotency-key"];
      if (state.receipts.has(key)) return route.fulfill({ json: state.receipts.get(key) });
      assert.equal(body.version, state.system.version);
      assert.equal(body.config.enabled, false);
      assert.deepEqual(Object.keys(body.config).sort(), [...Object.keys(config),...(state.system.capabilities.stationSetup ? ["controllerIds", "activeHours"] : [])].sort());
      assert.match(request.headers()["idempotency-key"], KEY);
      state.system = { ...state.system, version: state.system.version + 1, config: body.config };
      const result = { system: state.system, paymentsEnabled: false }; state.receipts.set(key, result);
      if (state.loseSaveResponse) { state.loseSaveResponse = false; return fail(502, "RESPONSE_UNAVAILABLE"); }
      return route.fulfill({ json: result });
    }
    if (url.pathname.endsWith("/remove") && method === "POST") {
      assert.equal(body.version, state.system.version);
      assert.match(request.headers()["idempotency-key"], KEY);
      state.items = [];
      return route.fulfill({ json: { system: { id: ID, status: "removed" }, paymentsEnabled: false } });
    }
    if (url.pathname.endsWith("/organization") && method === "POST") {
      assert.equal(body.version, state.system.version);
      assert.match(request.headers()["idempotency-key"], KEY);
      state.system = { ...state.system, version: state.system.version + 1, organization: body.organizationId ? { id: body.organizationId, name: "Harbour organization" } : null };
      return route.fulfill({ json: { system: state.system, paymentsEnabled: false } });
    }
    const ticket = /^\/api\/v1\/pay\/tickets\/([a-f0-9]{64})\/(close|refund)$/.exec(url.pathname);
    if (ticket && method === "POST") {
      assert.match(request.headers()["idempotency-key"], KEY);
      const row = state.system.paymentActivity.find(item => item.id === ticket[1]);
      Object.assign(row, ticket[2] === "close" ? { status: "closed" } : { status: "refunded", refundedAt: new Date().toISOString() });
      return route.fulfill({ json: { ticket: row, paymentsEnabled: false } });
    }
    if (url.pathname === `/api/v1/pay/systems/${ID}/estimate` && method === "POST") {
      assert.equal(body.version, state.system.version);
      return route.fulfill({ json: { minutes: body.minutes, amountMinor: Math.ceil(body.minutes * state.system.config.hourlyRateMinor / 60), currency: "ILS" } });
    }
    if (url.pathname === `/api/v1/pay/systems/${ID}/verify` && method === "POST") {
      const { number, status, priceMinor, currency, validUntil, canOpen } = state.system.paymentActivity.find(item => item.id === TICKET);
      return route.fulfill({ json: { number, status, priceMinor, currency, validUntil, canOpen } });
    }
    return fail(404, "NOT_FOUND");
  });
  fixture.page.setDefaultTimeout(7000);
  return { ...fixture, state };
}
// Opens the workspace with the site's own request client, so a request that the
// client refuses to send fails here as it would for a person.
async function open(page, origin, language = "en") {
  await openPayPage(page, origin, language);
  await page.evaluate(async language => {
    const { createPayDashboard } = await import("/js/pay-dashboard.js");
    // The dashboard ends the session on this event.
    window.sessionErrors = [];
    window.addEventListener("platform:access-error", event => window.sessionErrors.push(event.detail.code));
    window.openPayAs = uid => {
      window.dashboard?.close();
      window.dashboard = createPayDashboard({ root: document.querySelector("#pay-root"), language, user: { uid, getIdToken: async () => "isolated-token" } });
    };
    window.openPayAs("fixture-user");
  }, language);
}
async function enter(page, origin, language) {
  await open(page, origin, language);
  await page.locator(`.pay-system-card[data-system-id="${ID}"]`).waitFor();
}
const visibleFields = page => page.locator(".pay-settings-form [name]").evaluateAll(fields => fields.filter(field => field.checkVisibility()).map(field => field.name));

test("Pay real workspace saves versioned metadata, rejects conflicts and shows QR preview without charging", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, errors } = await setup(t, browser);
  await enter(page, origin);
  assert.equal(await page.locator(".pay-system-card").count(), 1);
  assert.equal(await page.locator(`[data-system-id="${ID}"] button`).count(), 1);
  assert.equal(await page.locator(".pay-content").getByText(/revenue|transactions/i).count(), 0);
  await shot(page, "pay-workspace-en-desktop");
  await page.locator(`[data-system-id="${ID}"] button`).click();
  await page.locator('[data-pay-tab="settings"]').click();
  assert.deepEqual(await visibleFields(page), ["displayName", "description", "accessMode", "currency", "price", "validityMin"]);
  await page.getByLabel("Point name shown to the visitor").fill("Updated harbour entrance");
  state.conflict = true;
  await page.getByRole("button", { name: "Save settings", exact: true }).click();
  await page.getByText("These details changed in another session.", { exact: false }).waitFor();
  assert.equal(state.system.version, 1);
  assert.equal(await page.getByLabel("Point name shown to the visitor").inputValue(), "Updated harbour entrance");
  state.conflict = false;
  await page.getByRole("button", { name: "Load latest details" }).click();
  await page.locator('[data-pay-tab="settings"]').click();
  await page.getByLabel("Point name shown to the visitor").fill("Updated harbour entrance");
  await page.getByRole("button", { name: "Save settings", exact: true }).click();
  await page.getByText("Settings saved.", { exact: true }).waitFor();
  assert.equal(state.system.version, 2);
  await page.locator('[data-pay-tab="preview"]').click();
  const inactive = page.locator('[data-pay-tab="overview"]');
  await inactive.hover();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-pay-tab="overview"]')).backgroundColor === "rgb(248, 250, 252)");
  const hover = await inactive.evaluate(node => {
    const style = getComputedStyle(node);
    const luminance = color => {
      const values = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => { value /= 255; return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4; });
      return values[0] * .2126 + values[1] * .7152 + values[2] * .0722;
    };
    const foreground = luminance(style.color), background = luminance(style.backgroundColor);
    return { background: style.backgroundColor, color: style.color, contrast: (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05) };
  });
  assert.equal(hover.background, "rgb(248, 250, 252)", "inactive workspace tabs use the shared Manager hover surface");
  assert.ok(hover.contrast >= 4.5, "hover text remains readable on the shared surface");
  await page.mouse.move(0, 0);
  await page.locator(".pay-sharing img").waitFor();
  const link = `https://wifigate.io/pay/point/?id=${PUBLIC}`;
  assert.equal(await page.getByLabel("Preview link", { exact: true }).inputValue(), link);
  assert.equal(await page.locator(".pay-sharing img").getAttribute("src"), await page.evaluate(async link => {
    const { default: qrcode } = await import("/js/vendor/qrcode-generator.js");
    const code = qrcode(0, "M"); code.addData(link); code.make();
    return code.createDataURL(5, 20);
  }, link), "the code holds the same address as the link");
  assert.equal(await page.getByRole("link", { name: "Save QR code", exact: true }).getAttribute("download"), "WIFIGATE-Pay.gif");
  assert.equal(await page.locator(".pay-customer-preview").getByRole("button").count(), 0, "the preview offers no payment");
  assert.equal(state.calls.filter(call => call.method !== "GET").length, 2);
  assert.equal(state.calls.some(call => /charge|checkout|open|session|redeem/.test(call.path)), false);
  assert.deepEqual(await page.evaluate(() => window.sessionErrors), []);
  assert.deepEqual(errors, []);
  await shot(page, "pay-point-preview-en-desktop");
});

test("Pay Hebrew mobile settings show only the fields of the chosen tariff and keep the hidden ones", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, errors } = await setup(t, browser, { mobile: true });
  await enter(page, origin, "he");
  await page.locator(`[data-system-id="${ID}"] button`).click();
  await page.locator('[data-pay-tab="settings"]').click();
  const common = ["displayName", "description", "accessMode", "currency"];
  const rate = page.locator(".pay-live-rate");
  await page.getByLabel("סוג תעריף").selectOption("metered");
  assert.deepEqual(await visibleFields(page), [...common, "hourlyRate", "dailyCap", "graceMinutes", "installationConfirmed", "exitGraceMin", "capacity", "supportPhone", "maxSessionMinutes"]);
  assert.equal(await page.getByLabel("תעריף לשעה", { exact: true }).isVisible(), true);
  assert.match(await rate.textContent(), /8\.00.*לשעה/);
  await page.getByLabel("סוג תעריף").selectOption("timed");
  assert.deepEqual(await visibleFields(page), [...common, "price", "windowMin"]);
  assert.equal(await page.getByLabel("חלון גישה בדקות", { exact: true }).isVisible(), true);
  assert.match(await rate.textContent(), /12\.00.*60 דקות/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  await shot(page, "pay-settings-he-mobile");
  assert.equal(state.calls.some(call => call.method !== "GET"), false, "choosing a tariff changes nothing before it is saved");
  await page.getByRole("button", { name: "שמירת ההגדרות", exact: true }).click();
  await page.getByText("ההגדרות נשמרו.", { exact: true }).waitFor();
  assert.deepEqual(state.system.config, { ...config, accessMode: "timed" }, "the other tariffs keep their stored values");
  await page.locator('[data-pay-tab="preview"]').click();
  assert.match(await page.locator(".pay-customer-preview").textContent(), /60 דקות/);
  assert.equal(await page.getByLabel("קישור לתצוגה מקדימה", { exact: true }).inputValue(), `https://wifigate.io/pay/point/?id=${PUBLIC}&lang=he`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  assert.deepEqual(errors, []);
  await shot(page, "pay-preview-he-mobile");
});

test("Pay prices a stay, checks a ticket, closes a stay and refunds a ticket, without opening or charging", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, errors } = await setup(t, browser);
  const ticket = (id, number, details) => ({
    id, number, paymentMode: "mock", chargedMinor: 0, currency: "ILS", canOpen: false,
    verifiedAt: new Date().toISOString(), validUntil: new Date(Date.now() + 600_000).toISOString(), ...details,
  });
  state.system = {
    ...system(), organization: { id: "fixture-org", name: "Harbour organization" }, config: { ...config, accessMode: "metered" },
    paymentActivity: [
      ticket(STAY, "WGT-8KY2-4CVR", { accessMode: "metered", status: "inside", priceMinor: 0, entryAt: new Date().toISOString() }),
      ticket(TICKET, "WGT-3KY2-4CVR", { accessMode: "single-entry", status: "payment_verified", priceMinor: 1500 }),
    ],
  };
  await enter(page, origin);
  await page.locator(`[data-system-id="${ID}"] button`).click();
  await page.getByLabel("Duration in minutes", { exact: true }).fill("90");
  await page.getByRole("button", { name: "Calculate price", exact: true }).click();
  await page.locator(".pay-estimate output").getByText("₪12.00", { exact: true }).waitFor();

  await page.locator('[data-pay-tab="activity"]').click();
  const row = number => page.locator(".pay-ledger-row").filter({ hasText: number });
  await page.locator(".pay-staff summary").click();
  const token = `WGT1.${"t".repeat(40)}.${"s".repeat(86)}`;
  await page.getByLabel("Ticket code", { exact: true }).fill(token);
  await page.getByRole("button", { name: "Check ticket", exact: true }).click();
  await page.locator(".pay-staff output").getByText("Valid · WGT-3KY2-4CVR · ₪15.00", { exact: true }).waitFor();
  assert.equal(await page.getByLabel("Ticket code", { exact: true }).inputValue(), "", "the ticket code does not stay on the screen");

  for (const [number, action, label, confirm, message, status] of [
    ["WGT-8KY2-4CVR", "Close stay", "Reason for closure after checking the exit", "Confirm closure", "Stay closed without a command to the controller.", "closed"],
    ["WGT-3KY2-4CVR", "Refund", "Refund reason", "Confirm refund", "Ticket refunded and invalidated.", "refunded"],
  ]) {
    await row(number).getByRole("button", { name: action, exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(label, { exact: true }).fill("Checked at the exit");
    await dialog.getByRole("button", { name: confirm, exact: true }).click();
    await page.getByText(message, { exact: true }).waitFor();
    assert.equal(await dialog.count(), 0);
    assert.equal(await row(number).locator(".pay-state").getAttribute("data-state"), status);
    assert.equal(await row(number).getByRole("button").count(), 0, "a finished ticket offers no further action");
  }
  const changes = state.calls.filter(call => call.method !== "GET");
  assert.deepEqual(changes.map(call => [call.path.replace("/api/v1/pay/", ""), call.body]), [
    [`systems/${ID}/estimate`, { minutes: 90, version: 1 }],
    [`systems/${ID}/verify`, { token }],
    [`tickets/${STAY}/close`, { reason: "Checked at the exit" }],
    [`tickets/${TICKET}/refund`, { reason: "Checked at the exit" }],
  ]);
  assert.equal(state.calls.some(call => call.path.includes(token) || call.query.includes(token)), false, "a ticket code never enters an address");
  assert.deepEqual(errors, []);
});

const minutesAgo = minutes => Math.floor(Date.now() / 1000) - minutes * 60;
/** Pay on its own page, with the site's own sign-in code; opens the settings of the one system. */
async function openSettings(page, origin, language) {
  await openPayProduct(page, origin, language);
  await page.locator(`[data-system-id="${ID}"] button`).click();
  await page.locator('[data-pay-tab="settings"]').click();
}
async function enterCode(page) {
  const challenge = page.locator("#mfa-challenge");
  await challenge.locator('input[name="code"]').fill("123456");
  await challenge.locator('button[type="submit"]').click();
  await challenge.waitFor({ state: "hidden" });
}

test("Pay verifies the person again before every change once the sign-in is older than the server accepts", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, calls, errors } = await setup(t, browser, { authTime: minutesAgo(10) });
  const verifications = () => calls.filter(call => call === "reauth").length;
  Object.assign(state.system.config, { accessMode: "metered", installationConfirmed: true, supportPhone: "+972500000000" });
  await openPayProduct(page, origin);
  await page.locator(`[data-system-id="${ID}"] button`).click();
  await page.getByLabel("Duration in minutes", { exact: true }).fill("90");
  await page.getByRole("button", { name: "Calculate price", exact: true }).click();
  await page.locator(".pay-estimate output").getByText("₪12.00", { exact: true }).waitFor();
  assert.equal(verifications(), 0, "looking and calculating need no new verification");

  await page.locator('[data-pay-tab="settings"]').click();
  await page.getByLabel("Point name shown to the visitor").fill("Updated harbour entrance");
  await page.getByRole("button", { name: "Save settings", exact: true }).click();
  await page.locator("#mfa-challenge").waitFor();
  assert.equal(await page.locator(".manager-activity-label").textContent(), "Verifying your identity…");
  assert.deepEqual(state.calls.filter(isChange), [], "nothing is sent before the person verified");
  await enterCode(page);
  await page.getByText("Settings saved.", { exact: true }).waitFor();
  assert.equal(state.system.config.displayName, "Updated harbour entrance");

  // The window for the code opens above Pay's own dialog.
  await page.locator(".pay-system-actions summary").click();
  await page.getByRole("button", { name: "Unlink from Pay", exact: true }).click();
  await page.getByRole("button", { name: "Unlink system", exact: true }).click();
  await enterCode(page);
  await page.getByText("System unlinked from Pay.", { exact: true }).waitFor();
  assert.deepEqual(state.calls.filter(isChange).map(call => call.path), [`/api/v1/pay/systems/${ID}/config`, `/api/v1/pay/systems/${ID}/remove`], "each change is sent once");
  assert.equal(verifications(), 2);
  assert.deepEqual(errors, []);
});

test("Pay saves without a question after a recent sign-in, and asks once if the server still refuses", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, calls, errors } = await setup(t, browser, { authTime: minutesAgo(1) });
  const verifications = () => calls.filter(call => call === "reauth").length;
  const save = page.getByRole("button", { name: "Save settings", exact: true });
  const name = page.getByLabel("Point name shown to the visitor");
  const saved = page.getByText("Settings saved.", { exact: true });
  await openSettings(page, origin);
  await name.fill("First name");
  await save.click();
  await saved.waitFor();
  assert.equal(verifications(), 0);

  // This computer's clock is wrong: only the server knows that the sign-in is old.
  state.calls.length = 0;
  state.refusals = 1;
  await name.fill("Second name");
  await save.click();
  await enterCode(page);
  await saved.waitFor();
  const [refused, repeated, ...more] = state.calls.filter(isChange);
  assert.deepEqual(more, []);
  assert.deepEqual(repeated.body, refused.body);
  assert.equal(repeated.headers["idempotency-key"], refused.headers["idempotency-key"], "the same change, not another one");
  assert.equal(state.system.config.displayName, "Second name");

  // It never asks in a circle, and the typed text stays.
  state.calls.length = 0;
  state.refusals = 2;
  await name.fill("Third name");
  await save.click();
  await enterCode(page);
  await page.getByText("A new account verification is required. Try again and complete verification.", { exact: true }).waitFor();
  assert.equal(state.calls.filter(isChange).length, 2);
  assert.equal(verifications(), 2);
  assert.equal(await name.inputValue(), "Third name");
  assert.equal(await save.isEnabled(), true);
  assert.deepEqual(errors, []);
});

test("Pay sends nothing when the verification is not finished, says why and keeps what was typed", { concurrency: true }, async t => {
  const { origin, browser } = await startSite(t);
  await Promise.all([
    ["auth/popup-closed-by-user", "en", "Identity verification was not completed. Nothing was changed."],
    ["auth/popup-blocked", "en", "The browser blocked the verification window. Allow pop-ups for this site and try again."],
    ["auth/user-mismatch", "he", "בחלון האימות נבחר חשבון אחר. בחרו את החשבון שמחובר לאתר. לא בוצע שינוי."],
    [null, "he", "אימות הזהות לא הושלם. לא בוצע שינוי."],
  ].map(([reauthError, language, message]) => t.test(reauthError ?? "the window for the code is closed", async t => {
    const { page, state, errors } = await setup(t, browser, { authTime: minutesAgo(10), reauthError, mobile: language === "he" });
    page.setDefaultTimeout(15_000);
    await openSettings(page, origin, language);
    const name = page.locator('.pay-settings-form [name="displayName"]'), save = page.locator('.pay-settings-form [type="submit"]');
    await name.fill("Kept name");
    await save.click();
    if (!reauthError) {
      await page.locator("#mfa-challenge").waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, "the page behind the window fits the phone too");
      await page.locator("#mfa-challenge [data-cancel]").click();
    }
    await page.locator('.pay-settings-form [role="alert"]').getByText(message, { exact: true }).waitFor();
    assert.deepEqual(state.calls.filter(isChange), []);
    assert.equal(await name.inputValue(), "Kept name");
    assert.equal(await save.isEnabled(), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
    await shot(page, `pay-not-verified-${language}-${reauthError?.slice(5) ?? "code"}`);
    if (!reauthError) {
      await save.click();
      await enterCode(page);
      await page.getByText("ההגדרות נשמרו.", { exact: true }).waitFor();
      assert.equal(state.system.config.displayName, "Kept name");
    }
    assert.deepEqual(errors, []);
  })));
});

test("Pay drops a change when the person leaves the system while verifying", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, errors } = await setup(t, browser, { authTime: minutesAgo(10) });
  page.on("dialog", dialog => void dialog.accept());
  await openPayProduct(page, origin);
  await page.getByRole("button", { name: "My organizations", exact: true }).click();
  await page.locator(".pay-organization-card").first().waitFor();
  await page.getByRole("button", { name: "My systems", exact: true }).click();
  await page.locator(`[data-system-id="${ID}"] button`).click();
  await page.locator('[data-pay-tab="settings"]').click();
  await page.getByLabel("Point name shown to the visitor").fill("Left behind");
  await page.getByRole("button", { name: "Save settings", exact: true }).click();
  await page.locator("#mfa-challenge").waitFor();
  await page.evaluate(() => history.back());
  await page.locator(".pay-organization-card").first().waitFor({ state: "attached" });
  await enterCode(page);
  await page.waitForTimeout(300);
  assert.deepEqual(state.calls.filter(isChange), []);
  assert.equal(await page.locator(".pay-organization-card").first().isVisible(), true);
  assert.equal(await page.locator(".pay-live").textContent(), "");
  assert.deepEqual(errors, []);
});

test("Pay unlink requires confirmation and changes only its selected product link", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, errors } = await setup(t, browser);
  await enter(page, origin);
  await page.locator(`[data-system-id="${ID}"] button`).click();
  await page.locator(".pay-system-actions summary").click();
  await page.getByRole("button", { name: "Unlink from Pay", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  assert.equal(await page.getByRole("dialog").getByText(/Host and Manager links stay/).count(), 1);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.equal(await page.locator(".pay-system-actions summary").evaluate(node => node === document.activeElement), true, "dialog returns focus to the visible actions trigger");
  assert.equal(state.calls.some(call => call.path.endsWith("/remove")), false);
  await page.locator(".pay-system-actions summary").click();
  await page.getByRole("button", { name: "Unlink from Pay", exact: true }).click();
  await page.getByRole("button", { name: "Unlink system", exact: true }).click();
  await page.getByText("System unlinked from Pay.", { exact: true }).waitFor();
  assert.equal(await page.locator(`[data-system-id="${ID}"]`).count(), 0);
  assert.equal(state.calls.filter(call => call.path.endsWith("/remove")).length, 1);
  assert.deepEqual(errors, []);
});

test("Pay organization scope uses live membership context and keeps staff and viewer configuration read-only", async t => {
  const { origin, browser } = await startSite(t);
  for (const role of ["staff", "viewer"]) await t.test(role, async t => {
    const { page, state, errors } = await setup(t, browser);
    state.organizationRole = role;
    state.system = { ...system(), organization: { id: "fixture-org", name: "Harbour organization" }, permissions: { canConfigure: false, canRemove: false, canAssignOrganization: false } };
    state.organizationItems = [state.system];
    await enter(page, origin);
    await page.getByRole("button", { name: "My organizations", exact: true }).click();
    await page.locator(".pay-organization-card").filter({ hasText: "Harbour organization" }).getByRole("button", { name: "Open organization" }).click();
    await page.locator(`[data-system-id="${ID}"] button`).waitFor();
    assert.equal(await page.locator(".pay-organization-header h2").textContent(), "Harbour organization");
    assert.equal(state.calls.some(call => call.path === "/api/v1/pay/systems" && call.query.includes("organizationId=fixture-org")), true);
    await page.locator(`[data-system-id="${ID}"] button`).click();
    await page.locator('[data-pay-tab="settings"]').click();
    assert.equal(await page.getByLabel("Point name shown to the visitor").isDisabled(), true);
    assert.equal(await page.getByRole("button", { name: "Save settings", exact: true }).count(), 0);
    assert.equal(await page.locator(".pay-system-actions").count(), 0);
    await page.getByText("Your account has view access.", { exact: false }).waitFor();
    await page.locator('[data-pay-tab="preview"]').click();
    await page.locator(".pay-sharing img").waitFor();
    assert.equal(state.calls.some(call => call.method !== "GET"), false);
    assert.deepEqual(errors, []);
  });
});

test("Pay owner assignment is confirmed in a dialog, uses a version and excludes viewer organizations", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, errors } = await setup(t, browser);
  await enter(page, origin);
  await page.locator(`[data-system-id="${ID}"] button`).click();
  await page.locator(".pay-system-actions summary").click();
  await page.getByRole("button", { name: "Assign to organization", exact: true }).click();
  const dialog = page.getByRole("dialog"); await dialog.waitFor();
  assert.equal(await dialog.locator('option[value="viewer-org"]').count(), 0);
  await dialog.getByLabel("Organization", { exact: true }).selectOption("fixture-org");
  await dialog.getByRole("button", { name: "Save assignment", exact: true }).click();
  await page.getByText("System assignment saved.", { exact: true }).waitFor();
  assert.equal(state.system.organization.id, "fixture-org");
  assert.equal(state.system.version, 2);
  assert.deepEqual(state.calls.find(call => call.path.endsWith("/organization")).body, { version: 1, organizationId: "fixture-org" });
  await page.locator(".pay-system-actions summary").click();
  await page.getByRole("button", { name: "Assign to organization", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Organization", { exact: true }).selectOption("");
  await page.getByRole("dialog").getByRole("button", { name: "Save assignment", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(state.system.organization, null);
  assert.equal(state.system.version, 3);
  assert.deepEqual(errors, []);
});

test("Pay respects server payment modes and displays tariff amount with the correct billing unit", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, errors } = await setup(t, browser);
  state.system.config.accessMode = "metered";
  await enter(page, origin);
  const card = page.locator(`[data-system-id="${ID}"]`);
  assert.match(await card.locator(".pay-card-rate").textContent(), /Pay on exit.*8\.00.*per hour/);
  await card.getByRole("button").click();
  assert.match(await page.locator(".pay-desk .pay-rate").textContent(), /8\.00.*per hour/);
  await page.locator('[data-pay-tab="settings"]').click();
  await page.getByText("The name and instructions appear when the code is scanned.", { exact: true }).waitFor();
  assert.equal(await page.getByLabel("Point name shown to the visitor").getAttribute("maxlength"), "80");
  assert.equal(await page.getByLabel("Visitor instructions").getAttribute("maxlength"), "300");
  state.system.config.accessMode = "timed";
  state.system.capabilities.paymentModes = ["timed"];
  await page.getByRole("button", { name: "My systems", exact: true }).click();
  await page.locator(`[data-system-id="${ID}"] button`).click();
  assert.match(await page.locator(".pay-desk .pay-rate").textContent(), /12\.00.*60 minutes/);
  await page.locator('[data-pay-tab="settings"]').click();
  await page.locator('select[name="accessMode"] option[value="timed"]').waitFor({ state: "attached" });
  assert.deepEqual(await page.getByLabel("Tariff type", { exact: true }).locator("option").evaluateAll(options => options.map(option => option.value)), ["timed"]);
  state.system.capabilities.paymentModes = [];
  await page.getByRole("button", { name: "My systems", exact: true }).click();
  await page.locator(`[data-system-id="${ID}"] button`).click();
  await page.locator('[data-pay-tab="settings"]').click();
  await page.getByText("Payment point configuration is not currently supported for this system.", { exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Save settings", exact: true }).count(), 0);
  assert.equal(state.calls.some(call => call.method !== "GET"), false);
  assert.deepEqual(errors, []);
});

test("Pay retries an uncertain save with the same idempotency key and never applies the change twice", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, errors } = await setup(t, browser);
  await enter(page, origin);
  await page.locator(`[data-system-id="${ID}"] button`).click();
  await page.locator('[data-pay-tab="settings"]').click();
  await page.getByLabel("Point name shown to the visitor").fill("Updated once");
  state.loseSaveResponse = true;
  await page.getByRole("button", { name: "Save settings", exact: true }).click();
  await page.getByText("We could not complete the action.", { exact: false }).waitFor();
  assert.equal(state.system.version, 2, "the first change reached the server");
  await page.getByRole("button", { name: "Save settings", exact: true }).click();
  await page.getByText("Settings saved.", { exact: true }).waitFor();
  const saves = state.calls.filter(call => call.path.endsWith("/config"));
  assert.equal(saves.length, 2);
  assert.equal(saves[0].headers["idempotency-key"], saves[1].headers["idempotency-key"]);
  assert.deepEqual(saves[0].body, saves[1].body);
  assert.equal(state.system.version, 2, "receipt replay did not change the system again");
  assert.deepEqual(errors, []);
});

test("Pay request errors keep account signed in, support retry and give an honest empty state", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, errors } = await setup(t, browser);
  state.listError = 503;
  await open(page, origin);
  await page.getByRole("button", { name: "Try again", exact: true }).waitFor();
  state.listError = null; state.items = [];
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await page.getByText("Your first system starts here", { exact: true }).waitFor();
  assert.equal(await page.locator(".pay-system-card").count(), 0);
  state.denied = true;
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await page.getByText("Access to this action is unavailable.", { exact: false }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.sessionErrors), [], "a refusal by Pay does not end the session");
  assert.deepEqual(errors, []);
});

test("Pay paginates systems, counts only the loaded ones and filters them", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state } = await setup(t, browser);
  state.next = true;
  await enter(page, origin);
  const row = page.locator('.manager-systems-row[data-row="none"]');
  assert.equal(await page.locator(".pay-system-card").count(), 1);
  assert.equal(await row.locator("header .manager-muted").textContent(), "1 system");
  const more = page.getByRole("button", { name: "Load more systems", exact: true });
  await more.click();
  await page.locator(`[data-system-id="${OTHER}"]`).waitFor();
  assert.equal(await page.locator(".pay-system-card").count(), 2);
  assert.equal(await row.locator("header .manager-muted").textContent(), "2 systems");
  assert.equal(await more.count(), 0, "nothing more to load");
  assert.equal(state.calls.some(call => call.path === "/api/v1/pay/systems" && call.query.includes("cursor=fixture-cursor")), true);
  await page.getByRole("searchbox", { name: "Search systems in No organization", exact: true }).fill("Second");
  assert.equal(await page.locator(`[data-system-id="${ID}"]`).isVisible(), false);
  assert.equal(await page.locator(`[data-system-id="${OTHER}"]`).isVisible(), true);
  assert.equal(await row.locator("header .manager-muted").textContent(), "1 of 2");
});

test("Pay rejects an unsafe public link and fits a narrow RTL phone without horizontal overflow", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, errors } = await setup(t, browser, { viewport: { width: 320, height: 780 } });
  state.system.publicPoint.url = "https://malicious.example/point";
  await enter(page, origin, "he");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  await page.locator(`[data-system-id="${ID}"] button`).click();
  await page.locator('[data-pay-tab="preview"]').click();
  assert.equal(await page.locator(".pay-sharing :is(img,a,input)").count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
  assert.deepEqual(errors, []);
});

test("Pay clears private content on account change and ignores the previous account's late detail response", async t => {
  const { origin, browser } = await startSite(t);
  const { page, context, errors } = await setup(t, browser);
  await enter(page, origin);
  let release;
  const held = new Promise(resolve => { release = resolve; });
  let requested;
  const reached = new Promise(resolve => { requested = resolve; });
  await context.route(`**/api/v1/pay/systems/${ID}`, async route => {
    requested(); await held;
    return route.fulfill({ json: { system: { ...system(), name: "Previous account private name" }, paymentsEnabled: false } });
  });
  await page.locator(`[data-system-id="${ID}"] button`).click(); await reached;
  await page.evaluate(() => window.openPayAs("second-account"));
  await page.locator(".pay-error").waitFor();
  release();
  await page.waitForTimeout(100);
  assert.equal(await page.getByText("Previous account private name", { exact: true }).count(), 0);
  assert.equal(await page.locator(".pay-detail-header").count(), 0);
  assert.deepEqual(errors, []);
});

test("Pay's closed addresses open the dashboard for every account and never reach Pay", { concurrency: true }, async t => {
  const { origin, browser } = await startSite(t);
  await Promise.all([{ platformRole: null, verified: true }, { platformRole: "admin", verified: false }, { platformRole: "admin", verified: true }].map(options =>
    t.test(JSON.stringify(options), async t => {
      const { page, state, errors } = await setup(t, browser, options);
      page.setDefaultTimeout(15_000);
      for (const address of ["/dashboard/pay/", "/dashboard/pay/platform/"]) {
        await page.goto(origin + address);
        await page.waitForURL(origin + "/dashboard/");
        await waitForDashboardStartup(page);
        assert.equal(await page.locator("#pay-root, .pay-dashboard").count(), 0);
        assert.equal(await page.locator("#platform-admin-management").isVisible(), false);
      }
      assert.deepEqual(state.calls, [], "nothing is asked of Pay's server");
      assert.deepEqual(errors, []);
    })));
});

// The public point's page is closed too, and its script is still built. This is
// the part of the former page that the script fills.
const servePublicPoint = (context, origin) => context.route(
  url => url.origin === origin && url.pathname === "/pay/point/",
  route => route.fulfill({ contentType: "text/html", body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/pay-dashboard.css"><script type="module" src="/js/pay-point.bundle.js"></script></head><body class="pay-public"><main id="main-content"><section id="pay-point" class="pay-panel" aria-live="polite" aria-busy="true"></section><p class="pay-public-footer"></p></main></body></html>` }),
);

test("Pay public point is an unauthenticated safe informational preview with no payment or opening control", async t => {
  const { origin, browser } = await startSite(t);
  for (const [language, mobile] of [["en", false], ["he", true]]) {
    await t.test(language, async t => {
      const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 950 } });
      t.after(() => context.close());
      const calls = [], errors = [];
      await servePublicPoint(context, origin);
      await context.route("**/api/v1/pay/points/**", route => {
        calls.push(route.request());
        return route.fulfill({ json: { point: { id: PUBLIC, ...config, accessMode: language === "en" ? "metered" : "timed", displayName: '<img src=x onerror="alert(1)">', status: "preview_only", paymentsEnabled: false, canPay: false }, paymentsEnabled: false } });
      });
      const page = await context.newPage(); page.on("pageerror", error => errors.push(error.message));
      await page.goto(origin + `/pay/point/?id=${PUBLIC}&lang=${language}`);
      await page.getByText('<img src=x onerror="alert(1)">', { exact: true }).waitFor();
      assert.equal(await page.locator("#pay-point img").count(), 0);
      assert.equal(await page.locator("#pay-point button,#pay-point a,#pay-point form").count(), 0);
      assert.match(await page.locator(".pay-preview-price").textContent(), language === "en" ? /8\.00/ : /12\.00/);
      assert.match(await page.locator("#pay-point").textContent(), language === "en" ? /Planned hourly tariff/ : /60 דקות/);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].headers().authorization, undefined);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false);
      assert.deepEqual(errors, []);
      await shot(page, `pay-public-${language}`);
    });
  }
});

test("Pay public preview rejects an invalid link and fails closed if the server enables a payment claim", async t => {
  const { origin, browser } = await startSite(t);
  const context = await browser.newContext(); t.after(() => context.close());
  const page = await context.newPage(); let calls = 0;
  await servePublicPoint(context, origin);
  await context.route("**/api/v1/pay/points/**", route => { calls++; return route.fulfill({ json: { point: { id: PUBLIC, ...config, canPay: true, paymentsEnabled: true }, paymentsEnabled: true } }); });
  await page.goto(origin + "/pay/point/?id=invalid");
  await page.getByRole("heading", { name: "Point unavailable", exact: true }).waitFor();
  assert.equal(calls, 0);
  await page.goto(origin + `/pay/point/?id=${PUBLIC}`);
  await page.getByRole("heading", { name: "Unable to load this point", exact: true }).waitFor();
  assert.equal(await page.locator("#pay-point button").count(), 1);
  // The point offers no payment action (the accessibility menu button is not one).
  assert.equal(await page.locator("#pay-point").getByRole("button", { name: /pay|open|charge/i }).count(), 0);
});

test("Pay names Roller Shutter as the reason a system has no payment point", async t => {
  const { origin, browser } = await startSite(t);
  for (const [language, size, reason] of [
    ["en", "2 controllers", "Payment point configuration is not supported for a Roller Shutter."],
    ["he", "2 בקרים", "תריס חשמלי אינו תומך בהגדרת נקודת תשלום."],
  ]) {
    const { page, state, errors } = await setup(t, browser);
    // The server offers no payment mode for a push-button system.
    state.system = { ...system(), type: "dual-control", category: "ROLLER_SHUTTER", systemIds: ["fixture-up", "fixture-down"], capabilities: { paymentModes: [], paymentsEnabled: false, physicalOpening: false } };
    await enter(page, origin, language);
    const card = page.locator(`[data-system-id="${ID}"]`);
    // The type keeps its product name in Hebrew too, as in Manager.
    assert.deepEqual(await card.locator(".manager-system-meta > span").allTextContents(), ["Roller Shutter", size]);
    assert.equal(await card.locator(".manager-icon img").getAttribute("src"), "/assets/host-icons/dual-control-roller-shutter-small.svg");
    await card.locator("button").click();
    await page.locator('[data-pay-tab="settings"]').click();
    assert.equal(await page.locator(".pay-read-only").textContent(), reason);
    assert.equal(state.calls.some(call => call.method !== "GET"), false);
    assert.deepEqual(errors, []);
  }
});

test("Pay station saves an ordered controller pair and local hours, reopens and supports one shared controller", async t => {
  const {browser,origin} = await startSite(t);
  const {page,state,errors} = await setup(t,browser);
  const ids = ["exit-02","entry-01"];
  Object.assign(state.system, {type:"group",systemIds:ids});
  Object.assign(state.system.capabilities,{
    stationSetup:true, connectedGates:ids,
    paymentModes:["metered","single-entry"],
    gates:ids.map(systemId=>({systemId,command:"PULSE"})),
  });
  await page.setViewportSize({width:390,height:850});
  const open = async () => {
    await enter(page,origin,"he");
    await page.locator('.pay-system-card[data-system-id="'+ID+'"] button').first().click();
    await page.locator('[data-pay-tab="settings"]').click();
  };
  const field = name => page.locator('[name="'+name+'"]');
  const save = async () => {
    const response = page.waitForResponse(r=>r.request().method()==="PATCH" && r.url().endsWith("/config"));
    await page.locator('.pay-settings-form [type="submit"]').click();
    assert.equal((await response).status(),200);
  };
  await open();
  await field("accessMode").selectOption("metered");
  await field("payController").selectOption("entry-01");
  await field("payExit").selectOption("exit-02");
  await field("installationConfirmed").check();
  await field("supportPhone").fill("+15555550102");
  await page.locator(".pay-hours > button").click();
  await page.locator(".pay-hours-row input").first().fill("08:10");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
  await save();
  assert.deepEqual(state.system.config.controllerIds,["entry-01","exit-02"]);
  assert.deepEqual(state.system.config.activeHours,[{day:0,from:490,to:1080}]);
  await open();
  assert.equal(await field("payController").inputValue(),"entry-01");
  assert.equal(await field("payExit").inputValue(),"exit-02");
  assert.equal(await page.locator(".pay-hours-row input").first().inputValue(),"08:10");
  await field("payExit").selectOption("");
  await page.locator(".pay-hours-row button").click();
  await save();
  assert.deepEqual(state.system.config.controllerIds,["entry-01"]);
  assert.deepEqual(state.system.config.activeHours,[]);
  assert.deepEqual(errors,[]);
});

test("Pay keeps the search, rejects a cycling cursor and can retry the page without duplicate cards", async t => {
  const { origin, browser } = await startSite(t);
  const { page, state, errors } = await setup(t, browser);
  const second = { ...system(), id: OTHER, name: "Destination" };
  const records = Array.from({ length: 101 }, (_, i) => ({
    ...system(), id: String(i).padStart(64, "0"), name: "Inventory " + i,
  }));
  state.pages = [
    { items: [system(), ...records.slice(0, 49)], nextCursor: "a", paymentsEnabled: false },
    { items: records.slice(49, 99), nextCursor: "b", paymentsEnabled: false },
    { items: records.slice(99), nextCursor: "c", paymentsEnabled: false },
    { items: [second], nextCursor: "a", paymentsEnabled: false },
    { items: [records.at(-1), second, second], nextCursor: null, paymentsEnabled: false },
  ];
  await enter(page, origin);
  const more = page.getByRole("button", { name: "Load more systems", exact: true });
  const row = page.locator('.manager-systems-row[data-row="none"]');
  await more.click();
  await row.getByText("100 systems", { exact: true }).waitFor();
  await more.click();
  await row.getByText("102 systems", { exact: true }).waitFor();
  assert.equal(await row.locator(".system-pages bdi").innerText(), "101–102 / 102");
  const search = row.locator("input[type=search]");
  await search.fill("Destination");
  await more.click();
  await page.waitForFunction(() => !document.querySelector("button[aria-busy=true]"));
  assert.equal(await row.locator(".pay-system-card").count(), 0);
  await more.click();
  await row.locator(`[data-system-id="${OTHER}"]`).waitFor();
  assert.equal(await search.inputValue(), "Destination");
  assert.equal(await row.locator("header .manager-muted").innerText(), "1 of 103");
  assert.equal(await row.locator(".pay-system-card").count(), 1);
  assert.equal(await more.count(), 0);
  assert.equal(state.calls.filter(call => call.query.includes("cursor=c")).length, 2);
  assert.deepEqual(errors, []);
});
