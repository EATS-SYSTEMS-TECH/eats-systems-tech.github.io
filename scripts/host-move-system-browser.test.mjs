import assert from "node:assert/strict";
import { test } from "node:test";
import { installAppCheckFixture } from "./app-check-browser-fixture.mjs";
import { hostShell, workspaceFor } from "./host-test-shell.mjs";
import { startSite } from "./platform-test-fixtures.mjs";

// My systems in Host: a system changes its organization by dragging its card
// to another row, or from its workspace. Host has no single request for a
// move, so a system that is already linked is unlinked first and then linked;
// nothing may be left unsaid when the second request fails.
const organization = (id, name, role, service) => ({
  id, name, timezone: "UTC", version: 1, membership: { role },
  workspace: workspaceFor(role, service),
});
const system = (id, name, linkedOrganization = null) => ({
  id, name, linkedOrganization, type: "gate", targetId: `${id}-target`, systemIds: [`${id}-gate`],
  iconId: "door-small", status: "active", version: 2,
  createdAt: "2026-10-01T10:00:00.000Z", updatedAt: "2026-10-01T10:00:00.000Z",
});
const state = {
  organizations: [
    organization("grand", "Grand Hotel", "owner"),
    organization("seaside", "Seaside Rooms", "admin"),
    organization("city", "City Stay", "staff"),
    organization("paused", "Paused House", "owner", { state: "suspended", available: false }),
  ],
  systems: [system("room", "Room 101"), system("parking", "Parking", { id: "grand", name: "Grand Hotel" })],
  refusals: {},
  writes: [],
};
const fixture = () => `
  import { initializeHostLocale } from "/js/host-locale.js";
  import { profileApi } from "/js/api/index.js";
  import "/js/host-dashboard-navigation.js";
  initializeHostLocale();
  import { loadHostManagement } from "/js/host-management.js";
  const state = window.state = ${JSON.stringify(state)};
  const answer = (config, data) => ({ status: 200, statusText: "OK", headers: {}, config, data });
  profileApi.defaults.adapter = async config => {
    const { pathname } = new URL(config.url, location.origin);
    const change = /^\\/api\\/v1\\/me\\/systems\\/([^/]+)\\/(link|unlink)$/.exec(pathname);
    if (pathname === "/api/v1/organizations") return answer(config, { organizations: state.organizations, nextCursor: null });
    if (pathname === "/api/v1/me/systems") return answer(config, { items: structuredClone(state.systems), nextCursor: null });
    if (!change) return answer(config, { items: [], nextCursor: null });
    const [, id, action] = change, body = JSON.parse(config.data), item = state.systems.find(each => each.id === id);
    state.writes.push([action, id, body]);
    const refusal = state.refusals[action] ?? (item.version !== body.version ? { status: 409, code: "VERSION_CONFLICT" } : undefined);
    if (refusal) throw Object.assign(new Error(refusal.code), { isAxiosError: true, config, response: { status: refusal.status, headers: {}, config, data: { error: { ...refusal, message: refusal.code } } } });
    const target = state.organizations.find(each => each.id === body.organizationId);
    item.linkedOrganization = target ? { id: target.id, name: target.name } : null;
    item.version++;
    return answer(config, { system: structuredClone(item) });
  };
  window.ready = loadHostManagement(
    { uid: "holder", getIdToken: async () => "isolated-token" },
    { user: { uid: "holder", email: "holder@example.test", displayName: "Example", emailVerified: true }, role: "user", access: { state: "active" }, mfa: { required: false, enrolled: true, verified: true } },
  );
`;

test("Host systems move between organizations", async (t) => {
  const { origin, browser } = await startSite(t);
  async function open(viewport = { width: 1280, height: 2300 }) {
    const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
    t.after(() => context.close());
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/move-fixture.js") return route.fulfill({ contentType: "application/javascript", body: fixture() });
      if (url.pathname === "/dashboard/host/") return route.fulfill({ contentType: "text/html", body: hostShell("/move-fixture.js") });
      return route.continue();
    });
    await installAppCheckFixture(page);
    await page.goto(origin + "/dashboard/host/?org=grand");
    await page.waitForFunction(() => window.ready);
    await page.evaluate(() => window.ready);
    await page.locator('.my-systems [data-system-id="parking"]').waitFor();
    return { page, errors, dialog: page.locator("dialog.system-dialog[open]") };
  }
  const row = (page, key) => page.locator(`.manager-systems-row[data-row="${key}"]`);
  const names = (page, key) => row(page, key).locator(".manager-system h4").allTextContents();
  const writes = (page) => page.evaluate(() => window.state.writes);
  async function drag(page, id, key) {
    const heading = page.locator(`.my-systems [data-system-id="${id}"] h4`);
    await heading.scrollIntoViewIfNeeded();
    const from = await heading.boundingBox();
    await page.mouse.move(from.x + 8, from.y + 8);
    await page.mouse.down();
    await page.mouse.move(from.x + 30, from.y + 30, { steps: 3 });
    const to = await row(page, key).boundingBox();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 5 });
    const state = await row(page, key).getAttribute("data-drop");
    if (process.env.MOVE_SHOT_DIR) await page.screenshot({ path: `${process.env.MOVE_SHOT_DIR}/host-${id}-${key}.png` });
    await page.mouse.up();
    return state;
  }

  await t.test("from no organization, the drop asks and then links", async () => {
    const { page, errors, dialog } = await open();
    assert.equal(await drag(page, "room", "org-seaside"), "over");
    assert.equal(await dialog.locator("h2").innerText(), "Link Room 101 to Seaside Rooms?");
    assert.equal(await dialog.locator("input").count(), 0, "the row already chose the organization");
    assert.deepEqual(await writes(page), [], "a drop alone changes nothing");
    await dialog.getByRole("button", { name: "Link", exact: true }).click();
    await row(page, "org-seaside").locator('[data-system-id="room"]').waitFor();
    assert.deepEqual(await writes(page), [["link", "room", { version: 2, organizationId: "seaside" }]]);
    assert.deepEqual(errors, []);
  });

  await t.test("to no organization, the drop asks the unlink question", async () => {
    const { page, dialog } = await open();
    await drag(page, "parking", "none");
    assert.equal(await dialog.locator("h2").innerText(), "Unlink Parking from Grand Hotel?");
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    assert.deepEqual([await writes(page), await names(page, "org-grand")], [[], ["Parking"]], "Cancel keeps the system where it is");
    await drag(page, "parking", "none");
    await dialog.getByRole("button", { name: "Unlink", exact: true }).click();
    await row(page, "none").locator('[data-system-id="parking"]').waitFor();
    assert.deepEqual(await writes(page), [["unlink", "parking", { version: 2 }]]);
  });

  await t.test("between organizations, one answer unlinks and then links", async () => {
    const { page, dialog } = await open();
    await drag(page, "parking", "org-seaside");
    assert.equal(await dialog.locator("h2").innerText(), "Move Parking to Seaside Rooms?");
    assert.match(await dialog.innerText(), /It leaves Grand Hotel\. Guests who already have a link can still enter/);
    await dialog.getByRole("button", { name: "Move", exact: true }).click();
    await row(page, "org-seaside").locator('[data-system-id="parking"]').waitFor();
    assert.deepEqual(await writes(page), [["unlink", "parking", { version: 2 }], ["link", "parking", { version: 3, organizationId: "seaside" }]]);
    assert.deepEqual(await names(page, "org-grand"), []);
  });

  await t.test("when the second request fails, it says where the system is and tries only that again", async () => {
    const { page, dialog } = await open();
    await page.evaluate(() => { window.state.refusals.link = { status: 409, code: "SYSTEM_ALREADY_CLAIMED" }; });
    await drag(page, "parking", "org-seaside");
    const submit = dialog.getByRole("button", { name: "Move", exact: true });
    await submit.click();
    await dialog.getByText("Parking is in no organization now. Try again, or close and link it later.").waitFor();
    assert.match(await dialog.innerText(), /Another organization already uses this system's controllers\./);
    await page.evaluate(() => { window.state.refusals = {}; });
    await submit.click();
    await row(page, "org-seaside").locator('[data-system-id="parking"]').waitFor();
    assert.deepEqual((await writes(page)).map(([action, , body]) => [action, body.version]), [["unlink", 2], ["link", 3], ["link", 3]]);
  });

  await t.test("closing after that failure shows the system in no organization", async () => {
    const { page, dialog } = await open();
    await page.evaluate(() => { window.state.refusals.link = { status: 403, code: "SUBSCRIPTION_UNAVAILABLE" }; });
    await drag(page, "parking", "org-seaside");
    await dialog.getByRole("button", { name: "Move", exact: true }).click();
    await dialog.getByText("Parking is in no organization now.").waitFor();
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await row(page, "none").locator('[data-system-id="parking"]').waitFor();
  });

  await t.test("upcoming bookings stop the move before anything changes", async () => {
    const { page, dialog } = await open();
    await page.evaluate(() => { window.state.refusals.unlink = { status: 409, code: "SYSTEM_HAS_BOOKINGS", details: { count: 2 } }; });
    await drag(page, "parking", "org-seaside");
    await dialog.getByRole("button", { name: "Move", exact: true }).click();
    await dialog.getByText("2 upcoming bookings use this system. Move or cancel them first.").waitFor();
    assert.equal(await dialog.locator("h2").innerText(), "Can't unlink Parking yet");
    assert.deepEqual((await writes(page)).map(([action]) => action), ["unlink"]);
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    assert.deepEqual(await names(page, "org-grand"), ["Parking"]);
  });

  await t.test("a row that cannot take systems says why and refuses the drop", async () => {
    const { page, dialog } = await open();
    assert.match(await row(page, "org-city").innerText(), /Only an owner or admin of an organization can link systems to it\./);
    assert.match(await row(page, "org-paused").innerText(), /Service is unavailable for this organization right now\./);
    assert.equal(await drag(page, "room", "org-city"), "closed");
    assert.equal(await drag(page, "room", "org-paused"), "closed");
    assert.deepEqual([await dialog.count(), await writes(page)], [0, []]);
  });

  await t.test("the same move without dragging, from the system's workspace", async () => {
    const { page, dialog } = await open();
    await page.locator('.my-systems [data-system-id="parking"] [data-action="workspace"]').click();
    await page.locator('dialog.system-workspace-dialog[open] [data-action="move"]').click();
    assert.equal(await dialog.locator("h2").innerText(), "Move Parking to another organization");
    assert.deepEqual(await dialog.locator(".choice__name").allTextContents(), ["Seaside Rooms", "Paused House"], "not the organization it is in");
    await dialog.locator('input[value="seaside"]').check();
    await dialog.getByRole("button", { name: "Move", exact: true }).click();
    await row(page, "org-seaside").locator('[data-system-id="parking"]').waitFor();
    assert.deepEqual((await writes(page)).map(([action]) => action), ["unlink", "link"]);
  });
});
