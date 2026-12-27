import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { startSite } from "./platform-test-fixtures.mjs";

// What each Manager role sees and may do (owner decision, 2026-12-25): an
// organization's admins and staff open its gates, manage people and manage
// systems as its owner does. Only the owner and the admins change the name and
// logo, and staff give and take away only the staff and viewer roles. The
// server decides and answers with permissions; these tests hold a synthetic
// server with the same rules, and one from before them. No server, sign-in or
// gate is reached.
const grantable = { owner: ["admin", "staff", "viewer"], admin: ["admin", "staff", "viewer"], staff: ["staff", "viewer"], viewer: [] };
const permissionsOf = (role) => ({
  managePeople: role !== "viewer", grantableRoles: grantable[role],
  manageLogo: ["owner", "admin"].includes(role), manageSystems: role !== "viewer",
  operateGates: role !== "viewer", openWorkspace: role !== "viewer",
  administerGates: ["owner", "admin"].includes(role),
});
// The answers of the server that is live before the new roles are deployed.
const formerPermissionsOf = (role) => ({
  managePeople: ["owner", "admin"].includes(role), manageLogo: ["owner", "admin"].includes(role),
  openWorkspace: ["owner", "admin"].includes(role),
});

// Dana owns two organizations, Noa owns one, and "mine" is the visitor's own.
const organizations = {
  beach: { id: "beach", name: "Beach House", accountId: "dana" },
  tower: { id: "tower", name: "City Tower", accountId: "dana" },
  orchard: { id: "orchard", name: "Orchard", accountId: "noa" },
  home: { id: "home", name: "My home", accountId: "mine" },
};
const systems = [
  ["entrance", "Main entrance", "beach", "dana"], ["parking", "Parking", "beach", "dana"],
  ["lobby", "Lobby", "tower", "dana"], ["barrier", "Orchard barrier", "orchard", "noa"],
  ["garage", "My garage", "home", "mine"], ["shed", "My shed", null, "mine"],
];
const people = [
  { uid: "me", email: "me@example.test", role: "me", status: "active" },
  { uid: "amit", email: "amit@example.test", role: "admin", status: "active" },
  { uid: "sapir", email: "sapir@example.test", role: "staff", status: "active" },
  { uid: "vered", email: "vered@example.test", role: "viewer", status: "active" },
];
const invitations = [
  { id: "invited-admin", email: "new-admin@example.test", role: "admin" },
  { id: "invited-viewer", email: "new-viewer@example.test", role: "viewer" },
];

test("each Manager role sees what it may do", async t => {
  const { origin, browser } = await startSite(t);
  const source = await readFile(new URL("../dashboard/manager/index.html", import.meta.url), "utf8");
  // The page's own stylesheets, so everything is laid out as it is live.
  const styles = [...source.matchAll(/<link rel="stylesheet" href="([^"]+)" media="print" data-manager-style/g)]
    .map(([, href]) => `<link rel="stylesheet" href="${href}">`).join("");

  // `roles` is the visitor's role in each organization, for example {beach: "staff"}.
  async function open(t, { roles, account = null, former = false, language = "en", viewport = { width: 1280, height: 3000 } }) {
    const he = language === "he";
    const context = await browser.newContext({ viewport, hasTouch: viewport.width < 600, isMobile: viewport.width < 600, reducedMotion: "reduce" });
    t.after(() => context.close());
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route(origin + "/roles", route => route.fulfill({ contentType: "text/html",
      body: `<!doctype html><html lang="${language}" dir="${he ? "rtl" : "ltr"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${styles}<body class="platform-page" data-product="manager"><main class="platform-shell"><section class="pay-workspace platform-card"><div id="manager-root"></div></section></main>` }));
    await page.goto(origin + "/roles");
    const mine = Object.entries(roles).map(([id, role]) => ({
      ...organizations[id], role, permissions: (former ? formerPermissionsOf : permissionsOf)(role), version: 1,
    }));
    await page.evaluate(async ({ language, mine, account, former, systems, people, invitations }) => {
      const { createManagerDashboard } = await import("/js/manager-dashboard.js");
      const { ManagerExampleConnection } = await import("/js/manager-example-connection.js");
      const { createManagerExampleData, managerExampleSystems } = await import("/js/manager-example-data.js");
      const base = managerExampleSystems[0];
      const refuse = (status, code) => { throw Object.assign(new Error(code), { status, code }); };
      const state = window.state = {
        writes: [], reads: [], opened: 0,
        systems: systems.map(([id, name, orgId, accountId]) => ({ ...base, id, name, orgId, accountId, status: "active", version: 1 })),
        invitations: structuredClone(invitations),
      };
      window.WebSocket = class { constructor() { throw new Error("Physical transport forbidden"); } };
      const roleIn = id => mine.find(org => org.id === id);
      const page = items => ({ items: structuredClone(items), nextCursor: null });
      window.dashboard = createManagerDashboard({
        root: document.querySelector("#manager-root"), language, user: { uid: "me", email: "me@example.test" },
        Connection: class extends ManagerExampleConnection {
          constructor(options) { super({ data: createManagerExampleData(), system: base, onState: options.onState }); state.opened++; }
          open() { return super.open("DEMO-24980"); }
          // What a gate with grant V2 answers a staff session (gate message 213).
          command(cmd, ...rest) {
            const refused = window.gateRefuses?.[cmd];
            return refused ? Promise.reject(Object.assign(new Error("FORBIDDEN"), { code: "FORBIDDEN", reasonCode: 213, command: cmd, ...refused })) : super.command(cmd, ...rest);
          }
        },
        api: async (path, method = "GET", body) => {
          (method === "GET" ? state.reads : state.writes).push(method === "GET" ? path : [path, body]);
          // The former server names neither the owner's account nor the permissions in the profile.
          if (path === "/me") return { role: "user", roles: ["user"], account: account && { id: account },
            organizations: mine.map(({ accountId, permissions, ...org }) => former ? org : { ...org, accountId, permissions }) };
          if (path.startsWith("/systems?")) return account ? page(state.systems.filter(s => s.accountId === account)) : refuse(403, "MANAGER_ACCESS_DENIED");
          if (path.startsWith("/organizations?")) return page(mine.map(org => ({ id: org.id, name: org.name, version: 1,
            owner: { uid: "owner", email: "owner@example.test" }, administrators: [], linkedSystemCount: 1 })));
          const system = /^\/systems\/([^/]+)\/(assign|remove)$/.exec(path);
          if (system) {
            const item = state.systems.find(s => s.id === system[1]);
            const may = s => s.accountId === account || roleIn(s.orgId)?.permissions.manageSystems;
            if (!may(item)) return refuse(403, "MANAGER_ACCESS_DENIED");
            if (system[2] === "remove") { state.systems = state.systems.filter(s => s !== item); return { removed: true }; }
            if (body.expectedVersion !== item.version) return refuse(409, "CONFLICT");
            if (body.orgId && (roleIn(body.orgId)?.accountId !== item.accountId || !roleIn(body.orgId).permissions.manageSystems)) return refuse(403, "MANAGER_ACCESS_DENIED");
            item.orgId = body.orgId;
            item.version++;
            return { system: structuredClone(item) };
          }
          const [, id, rest] = /^\/organizations\/([^/?]+)\/?(.*)$/.exec(path) ?? [];
          const org = roleIn(id);
          if (!org) return path.startsWith("/invitations?") ? page([]) : refuse(404, "RESOURCE_NOT_FOUND");
          if (!rest) return { organization: { id, name: org.name, version: 1, logoDataUrl: null }, owner: { uid: "owner", email: "owner@example.test" },
            counts: { administrators: 2, staff: 1, viewers: 1, users: 2, systems: 1 }, role: org.role, permissions: org.permissions };
          if (rest.startsWith("systems?")) return page(state.systems.filter(s => s.orgId === id));
          if (rest.startsWith("members?")) return page(people.map(person => ({ ...person, role: person.role === "me" ? org.role : person.role })));
          if (rest.startsWith("invitations?")) return page(state.invitations.map(each => ({ ...each, status: "pending" })));
          // The server reads the names from before the shared roles too.
          const role = rest === "invitations" ? { "organization-admin": "admin", "organization-user": "staff" }[body.role] ?? body.role
            : people.find(person => rest === `members/${person.uid}/remove`)?.role
              ?? state.invitations.find(each => rest === `invitations/${each.id}/cancel`)?.role;
          if (!org.permissions.managePeople) return refuse(403, "MANAGER_ACCESS_DENIED");
          if (org.permissions.grantableRoles && !org.permissions.grantableRoles.includes(role)) return refuse(403, "MANAGER_ROLE_PROTECTED");
          if (window.refuseRole) return refuse(403, "MANAGER_ROLE_PROTECTED");
          if (rest === "invitations") return { invitation: { id: "new", ...body } };
          return { done: true };
        },
      });
      await window.dashboard.ready;
    }, { language, mine, account, former, systems, people, invitations });

    const phrase = (hebrew, english) => he ? hebrew : english;
    const nav = page.locator(".manager-nav");
    const row = key => page.locator(`.manager-systems-row[data-row="${key}"]`);
    const card = id => page.locator(`.manager-system[data-system-id="${id}"]:not(.manager-system-dragged)`);
    const center = async locator => {
      const box = await locator.boundingBox();
      return [box.x + box.width / 2, box.y + box.height / 2];
    };
    return {
      page, errors, he, phrase, nav, row, card,
      dialog: page.locator("dialog[open]"),
      state: key => page.evaluate(key => window.state[key], key),
      navigation: () => nav.getByRole("button").evaluateAll(buttons => buttons.map(each => each.textContent.trim())),
      rows: () => page.locator(".manager-systems-row").evaluateAll(rows => Object.fromEntries(rows.map(row =>
        [row.dataset.row, [...row.querySelectorAll(".manager-system h4")].map(title => title.textContent)]))),
      drops: () => page.locator(".manager-systems-row").evaluateAll(rows => Object.fromEntries(rows.map(row => [row.dataset.row, row.dataset.drop]))),
      mySystems: () => nav.getByRole("button", { name: phrase("המערכות שלי", "My systems"), exact: true }).click(),
      async organization(id, section) {
        // On a phone the sidebar is a bar whose “More” button opens the rest.
        const reach = async button => {
          await button.waitFor({ state: "attached" });
          if (!await button.isVisible()) await nav.locator(".wm-more").click();
        };
        const choose = nav.getByRole("button", { name: phrase("בחירת ארגון", "Choose organization"), exact: true, includeHidden: true });
        await reach(choose);
        await choose.click();
        await page.locator(`.manager-organization-option[data-organization-id="${id}"]`).click();
        await page.locator(".manager-organization-person-column").first().waitFor({ state: "attached" });
        const views = nav.locator(`[data-organization-view="${section}"]`);
        await reach(views);
        if (section !== "systems") await views.click();
      },
      async over(id, key) {
        await page.mouse.move(...await center(card(id).locator("h4")));
        await page.mouse.down();
        await page.mouse.move(...await center(row(key)), { steps: 5 });
      },
      drop: () => page.mouse.up(),
      async menu(id) {
        await card(id).locator("summary").click();
        return card(id).locator(".manager-system-menu button").evaluateAll(buttons => buttons.map(each => each.textContent.trim()));
      },
      choose: (id, name) => card(id).locator(".manager-system-menu button", { hasText: name }).click(),
      overflow: () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    };
  }
  const answer = (dialog, name) => dialog.getByRole("button", { name, exact: true }).click();

  for (const language of ["en", "he"]) await t.test(`staff manage the systems of their organizations, ${language}`, async t => {
    const { page, errors, phrase, nav, row, card, dialog, state, navigation, rows, drops, mySystems, over, drop, menu } =
      await open(t, { language, roles: { beach: "staff", tower: "staff", orchard: "viewer" } });
    assert.equal((await navigation()).includes(phrase("המערכות שלי", "My systems")), true);
    assert.equal((await navigation()).includes(phrase("מערכות לדוגמה", "Example systems")), false, "examples belong to a customer's own account");
    assert.deepEqual(await nav.locator(".manager-help-navigation button").allTextContents(),
      [phrase("איך משייכים לארגון?", "How do I assign a system to an organization?"), phrase("למה צריך ארגון?", "Why use an organization?")]);

    await mySystems();
    await card("entrance").waitFor();
    assert.deepEqual(await rows(), { "org-beach": ["Main entrance", "Parking"], "org-tower": ["Lobby"], "org-orchard": [], none: [] });
    assert.equal((await state("reads")).some(path => path.startsWith("/systems?")), false, "there is no account of their own to read");
    assert.equal(await page.locator(".wm-hero .manager-button.primary").count(), 0, "adding a system needs an account");
    assert.match(await row("org-orchard").innerText(), phrase(/המערכות של הארגון הזה שייכות לבעלים שלו/, /This organization's systems belong to its owner/));
    assert.match(await row("none").innerText(), phrase(/היא תחזור לבעל הארגון ולא תופיע יותר ברשימה שלכם/, /It returns to the organization's owner and leaves your list/));
    assert.deepEqual(await menu("entrance"), [phrase("שיוך לארגון", "Assign organization"), phrase("הסרת מערכת", "Remove system")]);
    await page.keyboard.press("Escape");
    await page.locator("h3").first().click();

    // Between two organizations of the same owner.
    await over("parking", "org-tower");
    assert.deepEqual(await drops(), { "org-beach": "from", "org-tower": "over", "org-orchard": "closed", none: "open" });
    await drop();
    await dialog.waitFor();
    assert.deepEqual(await dialog.locator("dd").allTextContents(), ["Beach House", "City Tower"]);
    await answer(dialog, phrase("שיוך לארגון", "Assign organization"));
    await row("org-tower").locator('[data-system-id="parking"]').waitFor();
    assert.deepEqual(await state("writes"), [["/systems/parking/assign", { orgId: "tower", expectedVersion: 1 }]]);

    // Out of the organization, back to its owner: it leaves this person's list.
    await over("parking", "none");
    await drop();
    await dialog.waitFor();
    assert.match(await dialog.innerText(), phrase(/לנתק את Parking מהארגון\? המערכת תחזור לבעל הארגון ולא תופיע יותר ברשימה שלכם/, /Unlink Parking from the organization\? It returns to the organization's owner and leaves your list/));
    assert.match(await dialog.innerText(), phrase(/ימחק את רשתות ה־Wi-Fi השמורות בו/, /deletes its saved Wi-Fi networks/));
    await answer(dialog, phrase("ניתוק מהארגון", "Unlink from organization"));
    await card("parking").waitFor({ state: "detached" });
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual((await state("writes")).at(-1), ["/systems/parking/assign", { orgId: null, expectedVersion: 2 }]);
    assert.deepEqual(await rows(), { "org-beach": ["Main entrance"], "org-tower": ["Lobby"], "org-orchard": [], none: [] });
    assert.match(await row("org-tower").locator(".manager-status").innerText(), phrase(/Parking יצאה מהארגון וחזרה לבעלים שלו/, /Parking left the organization and returned to its owner/), "said in the row it left");
    assert.deepEqual(errors, []);
  });

  await t.test("a system moves only between organizations of its own owner", async t => {
    const { page, errors, card, dialog, state, rows, drops, mySystems, over, drop, menu, choose } =
      await open(t, { account: "mine", roles: { home: "owner", beach: "admin", tower: "admin", orchard: "staff" } });
    await mySystems();
    await card("barrier").waitFor();
    assert.deepEqual(await rows(), { "org-home": ["My garage"], "org-beach": ["Main entrance", "Parking"], "org-tower": ["Lobby"], "org-orchard": ["Orchard barrier"], none: ["My shed"] });
    assert.equal(await page.locator(".wm-hero .manager-button.primary").count(), 1, "an account of their own adds systems");

    await over("lobby", "org-orchard");
    assert.deepEqual(await drops(), { "org-home": "closed", "org-beach": "open", "org-tower": "from", "org-orchard": "closed", none: "open" });
    await drop();
    assert.equal(await dialog.count(), 0, "a closed row takes nothing");
    await over("shed", "org-beach");
    assert.deepEqual(await drops(), { "org-home": "open", "org-beach": "closed", "org-tower": "closed", "org-orchard": "closed", none: "from" });
    await drop();
    assert.deepEqual([await dialog.count(), await state("writes")], [0, []]);

    // The menu offers the same organizations.
    await menu("lobby");
    await choose("lobby", "Assign organization");
    await dialog.waitFor();
    assert.deepEqual(await dialog.locator(".manager-place bdi").allTextContents(), ["Beach House", "City Tower", "No organization"]);
    await answer(dialog, "Cancel");

    // One's own system stays in the list without an organization.
    await over("garage", "none");
    await drop();
    await dialog.waitFor();
    assert.match(await dialog.innerText(), /It will remain in My systems and its subscription will stay active/);
    await answer(dialog, "Cancel");
    assert.deepEqual([await state("writes"), errors], [[], []]);
  });

  for (const language of ["en", "he"]) await t.test(`an empty organization of someone else says which systems it takes, ${language}`, async t => {
    const { page, phrase, row, mySystems, over, drops, drop, state, errors } =
      await open(t, { language, account: "mine", roles: { home: "owner", orchard: "staff" } });
    await page.evaluate(() => { window.state.systems = window.state.systems.filter(system => system.id === "shed"); });
    await mySystems();
    await row("org-orchard").waitFor();
    assert.match(await row("org-orchard").innerText(), phrase(/לכאן אפשר לגרור רק מערכות של בעל הארגון הזה/, /Only systems of this organization's owner can be dragged here/));
    assert.match(await row("org-home").innerText(), phrase(/גררו לכאן מערכת כדי לשייך אותה לארגון הזה/, /Drag a system here to assign it to this organization/), "one's own organization takes any system in the list");
    await over("shed", "org-orchard");
    assert.deepEqual(await drops(), { "org-home": "open", "org-orchard": "closed", none: "from" });
    await drop();
    assert.deepEqual([await state("writes"), errors], [[], []]);
  });

  await t.test("removing someone else's system says whose it is", async t => {
    const { card, dialog, state, mySystems, menu, choose, errors } = await open(t, { account: "mine", roles: { home: "owner", beach: "staff" } });
    await mySystems();
    await card("entrance").waitFor();
    await menu("garage");
    await choose("garage", "Remove system");
    await dialog.waitFor();
    assert.match(await dialog.innerText(), /\$1\.90/, "the price concerns the account's owner");
    await answer(dialog, "Cancel");
    await menu("entrance");
    await choose("entrance", "Remove system");
    await dialog.waitFor();
    assert.match(await dialog.innerText(), /Remove Main entrance from Manager\? It is removed for the organization's owner and for everyone in the organization/);
    assert.doesNotMatch(await dialog.innerText(), /\$/);
    await answer(dialog, "Confirm");
    await card("entrance").waitFor({ state: "detached" });
    assert.deepEqual((await state("writes")).map(([path]) => path), ["/systems/entrance/remove"]);
    assert.deepEqual(errors, []);
  });

  await t.test("staff invite and remove staff and viewers only", async t => {
    const { page, errors, dialog, state, organization } = await open(t, { roles: { beach: "staff" } });
    await organization("beach", "people");
    const remove = email => page.getByRole("button", { name: `Remove ${email}`, exact: true }).count();
    assert.deepEqual(await page.locator(".manager-people-add").allTextContents(), ["Add staff", "Add viewer"]);
    assert.deepEqual([await remove("amit@example.test"), await remove("sapir@example.test"), await remove("vered@example.test"), await remove("me@example.test")], [0, 1, 1, 0]);
    const pending = page.locator(".manager-organization-pending-body > .manager-organization-person");
    assert.deepEqual(await pending.evaluateAll(rows => rows.map(row => [row.querySelector("strong").textContent, row.querySelectorAll("button").length])),
      [["new-admin@example.test", 0], ["new-viewer@example.test", 1]], "an admin's invitation is the owner's and the admins'");

    await page.getByRole("button", { name: "Invite to organization", exact: true }).click();
    assert.deepEqual(await dialog.locator("select option").evaluateAll(options => options.map(option => option.value)), ["viewer", "staff"]);
    await dialog.locator("select").selectOption("staff");
    assert.match(await dialog.innerText(), /People, systems and daily operations\./);
    await dialog.locator('input[type="email"]').fill("resident@example.test");
    await dialog.locator('button[type="submit"]').click();
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual((await state("writes")).at(-1), ["/organizations/beach/invitations", { email: "resident@example.test", role: "organization-user" }]);

    // A role that changed meanwhile: the server refuses and the page says why.
    await page.evaluate(() => { window.refuseRole = true; });
    await page.getByRole("button", { name: "Remove sapir@example.test", exact: true }).click();
    await dialog.locator("button.primary,button.danger").last().click();
    await page.getByText("Only the organization's owner and admins can change this role.").first().waitFor();
    assert.deepEqual(errors, []);
  });

  await t.test("the name and logo belong to the owner and the admins", async t => {
    for (const [role, count] of [["staff", 0], ["admin", 1]]) {
      const { page, organization } = await open(t, { roles: { beach: role } });
      await organization("beach", "settings");
      await page.locator(".manager-settings-brand-card").waitFor();
      const controls = [page.getByRole("button", { name: "Rename organization", exact: true }), page.getByRole("button", { name: "Upload logo", exact: true })];
      assert.deepEqual(await Promise.all(controls.map(each => each.count())), [count, count], role);
    }
  });

  await t.test("the gate's own administration is not offered to staff", async t => {
    for (const [role, offered] of [["staff", false], ["admin", true]]) {
      const { page, card, state, mySystems, errors } = await open(t, { roles: { beach: role } });
      await mySystems();
      await card("entrance").locator(".manager-system-actions > button").last().click();
      await page.locator('[data-workspace-ready="true"]').waitFor();
      const tabs = await page.locator("#manager-tabs [data-tab]").evaluateAll(tabs => tabs.map(tab => tab.dataset.tab));
      assert.deepEqual(["overview", "users", "guests", "auto", "events", "history", "settings", "firmware"].filter(tab => !tabs.includes(tab)), [], `${role} runs the gate`);
      assert.deepEqual(["admins", "qr", "reset"].map(tab => tabs.includes(tab)), [offered, offered, offered], role);
      assert.equal(await page.getByRole("button", { name: "QR Code label", exact: true }).count() > 0, offered);
      await page.locator('#manager-tabs [data-tab="settings"]').click();
      await page.locator(".wm-setting-links").waitFor();
      const links = await page.locator(".wm-setting-links button").allInnerTexts();
      assert.equal(links.some(link => /Factory reset|QR Code/.test(link)), offered, links.join(", "));
      assert.deepEqual([await state("opened"), errors], [1, []]);
    }
  });

  // The page hides these from staff. The gate answers here as it does when the
  // page still offers them, for example after an admin became staff.
  for (const language of ["en", "he"]) await t.test(`a command the gate refuses to staff says who may give it, ${language}`, async t => {
    const { page, card, mySystems, phrase, errors } = await open(t, { roles: { beach: "admin" }, language });
    await mySystems();
    await card("entrance").locator(".manager-system-actions > button").last().click();
    await page.locator('[data-workspace-ready="true"]').waitFor();
    for (const [answer, expected] of [
      [{ firmwareRefusal: true }, phrase("הבקר דחה את הפעולה. רק בעל הארגון ומנהלי הארגון יכולים לנהל את הבקר עצמו.", "The controller refused this action. Only the organization's owner and admins can administer the controller itself.")],
      [{ firmwareRefusal: true, command: "ADMIN_FOTA_BEGIN" }, phrase("הבקר דחה את ההתקנה. רק בעל הארגון ומנהלי הארגון יכולים להתקין גרסה ישנה מזו שבבקר.", "The controller refused the installation. Only the organization's owner and admins can install a version older than the one on the controller.")],
      // An answer that did not come from the gate says nothing about it.
      [{}, phrase("לא ניתן להשלים את הפעולה. בדקו את החיבור וההרשאות.", "Unable to complete this action. Check connection and permissions.")],
    ]) {
      await page.evaluate(answer => { window.gateRefuses = { ADMIN_LIST_ADMINS: answer }; }, answer);
      await page.locator('#manager-tabs [data-tab="admins"]').click();
      await page.locator('.manager-status[role="alert"]', { hasText: expected }).waitFor();
    }
    assert.deepEqual(errors, []);
  });

  await t.test("a viewer only looks", async t => {
    const { page, navigation, organization, state, errors } = await open(t, { roles: { beach: "viewer" } });
    assert.equal((await navigation()).includes("My systems"), false);
    assert.deepEqual(await page.locator(".manager-help-navigation button").allTextContents(), ["Why use an organization?"]);
    await organization("beach", "systems");
    await page.getByText("View only. The organization's owner, admins and staff can operate and manage its systems remotely.").waitFor();
    assert.equal(await page.locator(".manager-system-menu").count(), 0);
    await organization("beach", "people");
    assert.equal(await page.locator(".manager-people-add").count(), 0);
    assert.equal(await page.getByRole("button", { name: /^Remove / }).count(), 0);
    assert.deepEqual([await state("writes"), errors], [[], []]);
  });

  await t.test("a server from before the new roles keeps its own rules", async t => {
    const staff = await open(t, { former: true, roles: { beach: "staff" } });
    assert.equal((await staff.navigation()).includes("My systems"), false);
    assert.deepEqual(await staff.page.locator(".manager-help-navigation button").allTextContents(), ["Why use an organization?"]);
    await staff.organization("beach", "people");
    assert.equal(await staff.page.locator(".manager-people-add").count(), 0);
    const admin = await open(t, { former: true, account: "mine", roles: { home: "owner", beach: "admin" } });
    await admin.mySystems();
    await admin.card("garage").waitFor();
    assert.deepEqual(await admin.rows(), { "org-home": ["My garage"], "org-beach": [], none: ["My shed"] });
    await admin.organization("beach", "people");
    assert.equal(await admin.page.locator(".manager-people-add").count(), 3, "admins gave every role there");
    assert.equal((await admin.state("reads")).some(path => path.startsWith("/organizations/beach/systems") && !path.includes("limit")), false);
    assert.deepEqual([staff.errors, admin.errors], [[], []]);
  });

  for (const language of ["en", "he"]) await t.test(`the roles window shows who may do what, ${language}`, async t => {
    const { page, phrase, organization } = await open(t, { language, roles: { beach: "staff" } });
    await organization("beach", "people");
    const table = page.locator(".role-guide-matrix-card").first();
    await table.scrollIntoViewIfNeeded();
    const matrix = await table.locator("tbody tr").evaluateAll(rows => rows.map(row => [row.querySelector("th").innerText.trim(), row.querySelectorAll('[data-allowed="true"]').length]));
    assert.deepEqual(matrix, phrase([
      ["צפייה: הארגון, האנשים והמערכות", 4], ["פתיחה והפעלה של מערכות מרחוק, הגדרת Wi-Fi", 3], ["קישורי אורח", 3],
      ["הזמנה והסרה של אנשים", 3], ["הוספה, שיוך והסרה של מערכות", 3], ["שינוי שם הארגון והלוגו", 2],
      ["איפוס להגדרות יצרן, מדבקת QR Code ומנהלי המערכת", 2], ["מחיקת הארגון", 1],
    ], [
      ["View the organization, people and systems", 4], ["Open and operate systems remotely, Wi-Fi setup", 3], ["Guest links", 3],
      ["Invite and remove people", 3], ["Add, assign and remove systems", 3], ["Change the organization's name and logo", 2],
      ["Factory reset, QR Code label and the system's administrators", 2], ["Delete the organization", 1],
    ]));
    assert.equal(await table.locator('thead [data-current="true"]').count(), 1, "the visitor's own role is marked");
  });

  for (const language of ["en", "he"]) await t.test(`staff on a phone, ${language}`, async t => {
    const { page, errors, card, rows, mySystems, organization, overflow } =
      await open(t, { language, viewport: { width: 390, height: 844 }, roles: { beach: "staff", tower: "staff" } });
    await mySystems();
    await card("entrance").waitFor();
    assert.deepEqual(await rows(), { "org-beach": ["Main entrance", "Parking"], "org-tower": ["Lobby"], none: [] });
    assert.equal(await overflow() <= 0, true, "My systems fits the phone");
    if (process.env.ROLES_SHOT_DIR) await page.screenshot({ path: `${process.env.ROLES_SHOT_DIR}/phone-${language}.png`, fullPage: true });
    await organization("beach", "people");
    assert.equal(await overflow() <= 0, true, "the people page fits the phone");
    assert.deepEqual(errors, []);
  });
});
