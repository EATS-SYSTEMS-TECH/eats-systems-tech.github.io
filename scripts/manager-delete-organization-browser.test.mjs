import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { startSite } from "./platform-test-fixtures.mjs";

// Deleting an organization from My systems. Every account, organization and
// request here is synthetic: no server, sign-in or gate is contacted.
const own = [
  { id: "empty", name: "T", role: "owner", version: 1 },
  { id: "busy", name: "Garden Office", role: "owner", version: 1 },
  { id: "people", name: "Harbor Hotel", role: "owner", version: 1 },
];
const others = ["admin", "staff", "viewer"].map(role => ({ id: role, name: `Shared with a ${role}`, role, version: 1 }));

async function mySystems(t, browser, origin, { language = "he", width = 1280, ...options } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  t.after(() => page.close());
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  // The page's own stylesheets, so the row and the dialogs look as they do live.
  const source = await readFile(new URL("../dashboard/manager/index.html", import.meta.url), "utf8");
  const styles = [...source.matchAll(/<link rel="stylesheet" href="([^"]+)" media="print" data-manager-style/g)]
    .map(([, href]) => `<link rel="stylesheet" href="${href}">`).join("");
  await page.route(origin + "/delete-organization", route => route.fulfill({ contentType: "text/html",
    body: `<!doctype html><html lang="${language}" dir="${language === "he" ? "rtl" : "ltr"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${styles}<body class="platform-page" data-product="manager"><main class="platform-shell"><section id="product-workspace" class="portal-panel"><div id="manager-root"></div></section></main></body></html>` }));
  await page.goto(origin + "/delete-organization");
  await page.evaluate(async ({ language, own, others, options }) => {
    const { createManagerDashboard } = await import("/js/manager-dashboard.js");
    const { managerExampleSystems } = await import("/js/manager-example-data.js");
    const base = managerExampleSystems[0];
    const { role = "user", personal = [...own, ...others] } = options;
    const state = window.state = {
      calls: [], recent: 0, loads: 0, fail: {}, organizations: [...personal],
      counts: { busy: { administrators: 1, staff: 0, viewers: 0, users: 0, systems: 2 }, people: { administrators: 2, staff: 1, viewers: 1, users: 2, systems: 0 } },
    };
    const systems = [["s1", "Main entrance", "busy"], ["s2", "Parking", "busy"], ["s3", "Lobby", null]]
      .map(([id, name, orgId]) => ({ ...base, id, name, orgId, status: "active", version: 1 }));
    window.WebSocket = class { constructor() { throw new Error("Physical transport forbidden"); } };
    window.sessionMark = "same page";
    window.dashboard = createManagerDashboard({
      root: document.querySelector("#manager-root"), language, user: { uid: "owner" },
      management: Boolean(options.management),
      ensureRecent: async () => { state.recent++; if (state.fail.recent) throw new Error("CANCELLED"); },
      api: async (path, method = "GET", body) => {
        state.calls.push({ method, path, ...(body && { body }) });
        await new Promise(resolve => setTimeout(resolve, 5));
        const [, id, action] = /^\/(?:admin\/)?organizations\/([^/?]+)\/?([^?]*)/.exec(path) ?? [];
        // A slow answer: it waits until the test lets it through.
        if (id && state.slow === `${method} ${action ?? ""}`) await new Promise(resolve => { state.release = resolve; });
        const failure = state.fail[`${method} ${action ?? ""}`];
        if (id && failure) throw Object.assign(new Error(failure.code), failure);
        if (path === "/me") return { role, roles: [role, "user"], account: { id: "account" }, organizations: state.organizations };
        if (path === "/admin/overview") return { admins: 1, users: 1, organizations: state.organizations.length };
        const organization = state.organizations.find(org => org.id === id);
        if (id && !organization) throw Object.assign(new Error("RESOURCE_NOT_FOUND"), { status: 404, code: "RESOURCE_NOT_FOUND" });
        if (id && !action) return {
          // Newer than the row on screen: the deletion must carry this version.
          organization: { id, name: organization.name, version: 7, logoDataUrl: null },
          owner: { uid: "owner", email: "owner@example.test" }, role: organization.role,
          counts: state.counts[id] ?? { administrators: 1, staff: 0, viewers: 0, users: 0, systems: 0 },
          permissions: { managePeople: true, manageLogo: true, operateGates: true, openWorkspace: true },
        };
        if (action === "archive") { state.organizations = state.organizations.filter(org => org.id !== id); return { archived: true }; }
        if (id) return { items: action === "systems" ? systems.filter(system => system.orgId === id) : [], nextCursor: null };
        if (path.startsWith("/systems?")) return { items: systems, nextCursor: null };
        if (/^\/(admin\/)?organizations\?/.test(path)) return { items: state.organizations.map(org => ({ ...org, owner: { id: "account", email: "owner@example.test" }, administrators: [], linkedSystemCount: 0 })), nextCursor: null };
        return { items: [], nextCursor: null };
      },
    });
    await window.dashboard.ready;
  }, { language, own, others, options });
  const he = language === "he";
  const label = he ? "מחיקת ארגון" : "Delete organization";
  return {
    page, errors, he, label,
    row: id => page.locator(`[data-row="org-${id}"]`),
    remove: id => page.locator(`[data-row="org-${id}"]`).getByRole("button", { name: `${label}: ${own.find(org => org.id === id).name}`, exact: true }),
    dialog: page.getByRole("dialog"),
    status: page.locator(".manager-status"),
    writes: () => page.evaluate(() => window.state.calls.filter(call => call.method !== "GET")),
    set: values => page.evaluate(values => Object.assign(window.state.fail, values), values),
  };
}

test("an owner deletes an empty organization from My systems and it leaves the list in place", async t => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"]) for (const width of [320, 390, 1280]) await t.test(`${language} ${width}px`, async t => {
    const { page, errors, he, label, row, remove, dialog, status, writes } = await mySystems(t, browser, origin, { language, width });
    // Only the owner sees it: not an administrator, staff or a viewer, and
    // the No organization row is not an organization.
    assert.deepEqual(await page.locator(".manager-systems-row").evaluateAll(rows => rows.filter(row => row.querySelector(".manager-systems-row-delete")).map(row => row.dataset.row)),
      ["org-empty", "org-busy", "org-people"]);
    assert.equal(await page.locator(".manager-systems-row").count(), 7);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, true, "no sideways scroll");
    const box = await remove("empty").boundingBox();
    assert.ok(box.width >= 24 && box.height >= 24 && box.x >= 0 && box.x + box.width <= width, "a target that can be pressed");
    // The words are on a computer; a phone shows the icon with the same name.
    assert.equal(await remove("empty").locator("span").isVisible(), width === 1280);

    await remove("empty").click();
    await dialog.waitFor();
    assert.equal(await dialog.getByRole("heading").innerText(), he ? "למחוק את הארגון ״T״?" : "Delete the organization “T”?");
    const text = await dialog.innerText();
    for (const part of he ? ["הארגון, הלוגו שלו וסביבת העבודה שלו יוסרו", "הזמנות פתוחות", "שום מערכת לא נמחקת", "אי אפשר לבטל את המחיקה"]
      : ["The organization, its logo and its workspace will be removed", "Open invitations", "No system is deleted", "This cannot be undone"]) assert.ok(text.includes(part), part);
    const cancel = dialog.getByRole("button", { name: he ? "ביטול" : "Cancel", exact: true });
    assert.equal(await cancel.evaluate(button => button === document.activeElement), true, "the safe choice has the focus");
    assert.deepEqual(await page.evaluate(() => [window.state.recent, window.state.calls.filter(call => call.method !== "GET").length]), [0, 0], "nothing is sent before the confirmation");

    // Cancelling, by the button or the keyboard, leaves everything as it was.
    await cancel.click();
    await remove("empty").evaluate(async button => { while (button.disabled) await new Promise(requestAnimationFrame); });
    assert.equal(await remove("empty").evaluate(button => button === document.activeElement), true, "focus returns to the row");
    await remove("empty").click();
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual(await writes(), []);
    assert.equal(await row("empty").count(), 1);
    assert.equal(await status.innerText(), "");

    await remove("empty").click();
    await dialog.getByRole("button", { name: label, exact: true }).click();
    await row("empty").waitFor({ state: "detached" });
    await status.getByText(he ? "הארגון ״T״ נמחק." : "The organization “T” was deleted.", { exact: true }).waitFor();
    assert.deepEqual(await writes(), [{ method: "POST", path: "/organizations/empty/archive", body: { name: "T", expectedVersion: 7 } }]);
    assert.equal(await page.evaluate(() => window.state.recent), 1, "the person is verified again first");
    assert.equal(await page.evaluate(() => window.sessionMark), "same page", "no reload");
    assert.equal(await page.locator(".manager-systems-row").count(), 6);
    assert.equal(await page.locator('.manager-organization-option[data-organization-id="empty"]').count(), 0, "it leaves the organization menu too");
    assert.deepEqual(errors, []);
  });
});

test("an organization with systems or people is explained, never deleted, and opens where the obstacle is", async t => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"]) for (const width of [320, 1280]) await t.test(`${language} ${width}px`, async t => {
    const { page, errors, he, row, remove, dialog, writes } = await mySystems(t, browser, origin, { language, width });
    const open = he ? "כניסה לארגון" : "Open organization", close = he ? "סגירה" : "Close";
    await remove("busy").click();
    await dialog.waitFor();
    assert.equal(await dialog.getByRole("heading").innerText(), he ? "עדיין אי אפשר למחוק את ״Garden Office״" : "“Garden Office” cannot be deleted yet");
    assert.deepEqual(await dialog.locator("li").allInnerTexts(), [he
      ? "מערכות בארגון: 2. אפשר לנתק אותן במסך ״מערכות הארגון״. הניתוק לא מוחק אותן."
      : "Systems in the organization: 2. Unlink them in “Organization systems”; this does not delete them."]);
    assert.deepEqual(await dialog.getByRole("button").allInnerTexts(), [close, open], "there is nothing to confirm");
    assert.equal(await page.evaluate(() => { const box = document.querySelector("dialog[open]").getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }), true);
    await dialog.getByRole("button", { name: close, exact: true }).click();
    assert.equal(await row("busy").locator(".manager-system").count(), 2);

    await remove("people").click();
    await dialog.waitFor();
    assert.deepEqual(await dialog.locator("li").allInnerTexts(), [he
      ? "אנשים מלבד הבעלים: 3. אפשר להסיר אותם במסך ״אנשי הארגון״."
      : "People besides the owner: 3. Remove them in “Organization people”."]);
    await dialog.getByRole("button", { name: open, exact: true }).click();
    await page.locator(".manager-view h3").getByText(he ? "אנשי הארגון" : "Organization people", { exact: true }).first().waitFor();
    assert.equal(await page.evaluate(() => window.state.calls.some(call => call.path.startsWith("/organizations/people/systems?"))), true);
    assert.deepEqual(await writes(), []);
    assert.equal(await page.evaluate(() => window.state.recent), 0);
    assert.deepEqual(errors, []);
  });
});

test("a refused, abandoned or late deletion keeps the list true", async t => {
  const { origin, browser } = await startSite(t);
  for (const [name, failure, message] of [
    ["a system was added meanwhile", { status: 409, code: "ORGANIZATION_HAS_SYSTEMS" }, "יש לנתק את המערכות מהארגון לפני המחיקה."],
    ["a person joined meanwhile", { status: 409, code: "ORGANIZATION_HAS_MEMBERS" }, "יש להסיר את האנשים מהארגון לפני המחיקה."],
    ["the server denies the person", { status: 403, code: "MANAGER_ACCESS_DENIED" }, null],
    ["the connection failed", { code: "NETWORK_ERROR" }, null],
  ]) await t.test(name, async t => {
    const { page, errors, label, row, remove, dialog, status, set } = await mySystems(t, browser, origin);
    await set({ "POST archive": failure });
    await remove("empty").click();
    await dialog.getByRole("button", { name: label, exact: true }).click();
    await page.locator('.manager-status[role="alert"]').waitFor();
    const said = await status.innerText();
    assert.ok(message ? said === message : said.length > 10 && !said.includes("נמחק"), said);
    assert.equal(await row("empty").count(), 1);
    assert.equal(await remove("empty").isEnabled(), true, "it can be tried again");
    assert.deepEqual(errors, []);
  });

  await t.test("the identity check was abandoned", async t => {
    const { page, errors, label, row, remove, dialog, status, writes, set } = await mySystems(t, browser, origin);
    await set({ recent: true });
    await remove("empty").click();
    await dialog.getByRole("button", { name: label, exact: true }).click();
    await page.waitForFunction(() => window.state.recent === 1 && !document.querySelector(".manager-systems-row-delete").disabled);
    assert.deepEqual(await writes(), []);
    assert.equal(await row("empty").count(), 1);
    assert.equal(await status.innerText(), "");
    assert.deepEqual(errors, []);
  });

  for (const late of ["GET ", "POST archive"]) await t.test(`already deleted elsewhere (${late.trim()})`, async t => {
    const { page, errors, label, row, remove, dialog, status, set } = await mySystems(t, browser, origin);
    await set({ [late]: { status: 404, code: "RESOURCE_NOT_FOUND" } });
    await page.evaluate(() => { window.state.organizations = window.state.organizations.filter(org => org.id !== "empty"); });
    if (late.startsWith("POST")) await page.evaluate(() => {
      // Still there when the dialog opens, gone when the deletion arrives.
      const kept = window.state.organizations; let reads = 0;
      Object.defineProperty(window.state, "organizations", { get: () => reads++ ? kept : [{ id: "empty", name: "T", role: "owner" }, ...kept] });
    });
    await remove("empty").click();
    if (late.startsWith("POST")) await dialog.getByRole("button", { name: label, exact: true }).click();
    await row("empty").waitFor({ state: "detached" });
    await status.getByText("הארגון ״T״ נמחק.", { exact: true }).waitFor();
    assert.deepEqual(errors, []);
  });

  await t.test("renamed elsewhere: the dialog, the request and the report use the current name", async t => {
    const { page, row, remove, dialog, label, status, writes } = await mySystems(t, browser, origin);
    await page.evaluate(() => { window.state.organizations = window.state.organizations.map(org => org.id === "empty" ? { ...org, name: "New name" } : org); });
    await remove("empty").click();
    await dialog.getByRole("heading").getByText("למחוק את הארגון ״New name״?").waitFor();
    await dialog.getByRole("button", { name: label, exact: true }).click();
    await row("empty").waitFor({ state: "detached" });
    await status.getByText("הארגון ״New name״ נמחק.", { exact: true }).waitFor();
    assert.deepEqual((await writes()).map(call => call.body), [{ name: "New name", expectedVersion: 7 }]);
  });

  for (const slow of ["GET ", "POST archive"]) await t.test(`opening another screen while waiting (${slow.trim()})`, async t => {
    const { page, errors, label, row, remove, dialog, status, writes } = await mySystems(t, browser, origin);
    await page.evaluate(slow => { window.state.slow = slow; }, slow);
    await remove("empty").click();
    if (slow.startsWith("POST")) await dialog.getByRole("button", { name: label, exact: true }).click();
    await page.waitForFunction(() => window.state.release);
    await page.locator(".manager-nav").getByRole("button", { name: "הארגונים שלי", exact: true }).click();
    const heading = page.locator(".manager-view h3").getByText("הארגונים שלי", { exact: true });
    await heading.waitFor();
    await page.evaluate(() => window.state.release());
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)));
    assert.equal(await heading.count(), 1, "the person stays on the screen they opened");
    assert.equal(await row("empty").count(), 0);
    assert.equal(await dialog.count(), 0, "no dialog opens over another screen");
    assert.equal(await status.getAttribute("data-state") === "error", false);
    assert.equal((await writes()).length, slow.startsWith("POST") ? 1 : 0);
    assert.deepEqual(errors, []);
  });

  await t.test("a second press while the first is running sends nothing more", async t => {
    const { page, row, remove, dialog, label, writes } = await mySystems(t, browser, origin);
    await remove("empty").evaluate(button => { button.click(); button.click(); });
    await dialog.getByRole("button", { name: label, exact: true }).click();
    await row("empty").waitFor({ state: "detached" });
    assert.equal((await writes()).length, 1);
    assert.equal(await page.evaluate(() => window.state.calls.filter(call => call.path === "/organizations/empty").length), 1);
  });
});

test("My organizations and the Founders' organization list delete through the same dialog", async t => {
  const { origin, browser } = await startSite(t);
  await t.test("My organizations", async t => {
    const { page, errors, label, dialog, status, writes } = await mySystems(t, browser, origin, { role: "admin" });
    await page.locator(".manager-nav").getByRole("button", { name: "הארגונים שלי", exact: true }).click();
    const card = page.locator('[data-organization="empty"]');
    await card.getByRole("button", { name: label, exact: true }).click();
    await dialog.getByRole("heading").getByText("למחוק את הארגון ״T״?").waitFor();
    assert.equal(await page.locator('[data-organization="viewer"]').getByRole("button", { name: label, exact: true }).count(), 0);
    await dialog.getByRole("button", { name: label, exact: true }).click();
    await card.waitFor({ state: "detached" });
    await status.getByText("הארגון ״T״ נמחק.", { exact: true }).waitFor();
    // A Founder's own organization is deleted as its owner, not as an operator.
    assert.deepEqual((await writes()).map(call => call.path), ["/organizations/empty/archive"]);
    assert.deepEqual(errors, []);
  });
  await t.test("organization management", async t => {
    const { page, errors, label, dialog, writes } = await mySystems(t, browser, origin, { role: "admin", management: true, personal: [{ id: "customer", name: "Customer", role: "viewer", version: 1 }, ...own.slice(1)] });
    await page.locator(".manager-platform-tabs").getByRole("button", { name: "ארגונים", exact: true }).click();
    const card = page.locator('[data-organization="customer"]');
    await card.getByRole("button", { name: label, exact: true }).click();
    await dialog.getByRole("button", { name: label, exact: true }).click();
    await card.waitFor({ state: "detached" });
    assert.deepEqual((await writes()).map(call => call.path), ["/admin/organizations/customer/archive"]);
    // An organization in use opens as the operator view.
    await page.locator('[data-organization="busy"]').getByRole("button", { name: label, exact: true }).click();
    await dialog.getByRole("button", { name: "כניסה לארגון", exact: true }).click();
    await page.waitForFunction(() => window.state.calls.some(call => call.path.startsWith("/admin/organizations/busy/systems?")));
    assert.deepEqual(errors, []);
  });
});
