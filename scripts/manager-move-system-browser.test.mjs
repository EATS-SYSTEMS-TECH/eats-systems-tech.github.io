import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { startSite } from "./platform-test-fixtures.mjs";

// My systems in Manager: a system changes its organization by dragging its
// card to another row, or from the card's menu. Every account, organization,
// system and request here is synthetic: no server, sign-in or gate is reached.
// Every row fits, so the page does not scroll under a card on its way.
const wide = { width: 1280, height: 1500 };
const phone = { width: 390, height: 844 };
const home = { "org-test": [], "org-qa": ["Main entrance", "Parking"], "org-hadar": [], none: ["Lobby"] };

test("Manager systems move between the rows of My systems", async t => {
  const { origin, browser } = await startSite(t);
  const source = await readFile(new URL("../dashboard/manager/index.html", import.meta.url), "utf8");
  // The page's own stylesheets, so rows, cards and dialogs are laid out as they are live.
  const styles = [...source.matchAll(/<link rel="stylesheet" href="([^"]+)" media="print" data-manager-style/g)]
    .map(([, href]) => `<link rel="stylesheet" href="${href}">`).join("");

  async function open(t, { language = "en", viewport = wide, touch = false } = {}) {
    const he = language === "he";
    const context = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: "reduce" });
    t.after(() => context.close());
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route(origin + "/move-system", route => route.fulfill({ contentType: "text/html",
      body: `<!doctype html><html lang="${language}" dir="${he ? "rtl" : "ltr"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${styles}<body class="platform-page" data-product="manager"><main class="platform-shell"><section id="product-workspace" class="portal-panel"><div id="manager-root"></div></section></main></body></html>` }));
    await page.goto(origin + "/move-system");
    await page.evaluate(async language => {
      const { createManagerDashboard } = await import("/js/manager-dashboard.js");
      const { managerExampleSystems } = await import("/js/manager-example-data.js");
      const base = managerExampleSystems[0];
      const organizations = [
        { id: "test", name: "WIFIGATE TEST", role: "owner", version: 1 },
        { id: "qa", name: "QA lab", role: "owner", version: 1 },
        { id: "hadar", name: "Beit Hadar", role: "admin", version: 1 },
      ];
      const system = (id, name, orgId) => ({ ...base, id, name, orgId, status: "active", version: 1 });
      const state = window.state = {
        writes: [], recent: 0, lists: 0, cancelIdentity: false, refusal: null,
        systems: [system("main", "Main entrance", "qa"), system("parking", "Parking", "qa"), system("lobby", "Lobby", null)],
      };
      window.WebSocket = class { constructor() { throw new Error("Physical transport forbidden"); } };
      window.dashboard = createManagerDashboard({
        root: document.querySelector("#manager-root"), language, user: { uid: "owner" },
        ensureRecent: async () => {
          state.recent++;
          if (state.cancelIdentity) throw Object.assign(new Error("mfa-cancelled"), { code: "mfa-cancelled" });
        },
        api: async (path, method = "GET", body) => {
          if (method !== "GET") state.writes.push([method, path, body]);
          if (path === "/me") return { role: "user", roles: ["user"], account: { id: "account" }, organizations };
          if (path.startsWith("/systems?")) { state.lists++; return { items: structuredClone(state.systems), nextCursor: null }; }
          const item = state.systems.find(each => path === `/systems/${each.id}/assign`);
          if (item) {
            const refusal = state.refusal ?? (item.version === body.expectedVersion ? undefined : "CONFLICT");
            if (refusal) throw Object.assign(new Error(refusal), { code: refusal, status: 409 });
            item.orgId = body.orgId;
            item.version++;
            return { system: structuredClone(item) };
          }
          return { items: [], nextCursor: null };
        },
      });
      await window.dashboard.ready;
    }, language);
    const row = key => page.locator(`.manager-systems-row[data-row="${key}"]`);
    const card = id => page.locator(`.manager-system[data-system-id="${id}"]:not(.manager-system-dragged)`);
    const center = async locator => {
      const box = await locator.boundingBox();
      return [box.x + box.width / 2, box.y + box.height / 2];
    };
    const view = {
      page, errors, he, row, card, center,
      copy: page.locator(".manager-system-dragged"),
      dialog: page.locator("dialog[open]"),
      status: page.locator(".manager-status"),
      state: (key) => page.evaluate(key => window.state[key], key),
      set: (values) => page.evaluate(values => Object.assign(window.state, values), values),
      rows: () => page.locator(".manager-systems-row").evaluateAll(rows => Object.fromEntries(rows.map(row =>
        [row.dataset.row, [...row.querySelectorAll(".manager-system:not(.manager-system-dragged) h4")].map(title => title.textContent)]))),
      drops: () => page.locator(".manager-systems-row").evaluateAll(rows => Object.fromEntries(rows.map(row => [row.dataset.row, row.dataset.drop]))),
      clean: () => page.evaluate(() => !document.querySelector("[data-dragging],[data-moving],[data-drop],.manager-system-dragged") && !document.documentElement.hasAttribute("data-system-drag")),
      async lift(id) {
        const [x, y] = await center(card(id).locator("h4"));
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 10, y + 10, { steps: 2 });
        return [x, y];
      },
      async drag(id, key) {
        await view.lift(id);
        await page.mouse.move(...await center(row(key)), { steps: 4 });
        await page.mouse.up();
      },
      confirm: (name) => view.dialog.getByRole("button", { name, exact: true }).click(),
    };
    return view;
  }

  for (const language of ["en", "he"]) await t.test(`from one organization to another, ${language}`, async t => {
    const { page, errors, he, row, copy, dialog, status, state, rows, drops, clean, lift, drag, center, confirm } = await open(t, { language });
    const label = he ? "שיוך לארגון" : "Assign organization";
    assert.deepEqual(await rows(), home);
    assert.match(await row("org-test").innerText(), he ? /גררו לכאן מערכת כדי לשייך אותה לארגון הזה\./ : /Drag a system here to assign it to this organization\./);
    assert.match(await row("org-hadar").innerText(), he ? /המערכות של הארגון הזה שייכות לבעלים שלו/ : /This organization's systems belong to its owner/);
    assert.equal(await page.locator(".manager-hint-mouse").isVisible(), true);
    assert.equal(await page.locator(".manager-hint-touch").isVisible(), false);

    // While the card moves, every row says whether it takes it.
    await lift("parking");
    assert.equal(await copy.count(), 1);
    await page.mouse.move(...await center(row("org-test")), { steps: 4 });
    assert.deepEqual(await drops(), { "org-test": "over", "org-qa": "from", "org-hadar": "closed", none: "open" });
    await page.mouse.up();
    await dialog.waitFor();
    assert.equal(await dialog.locator("h2").innerText(), label);
    assert.deepEqual(await dialog.locator("dt,dd").allTextContents(), he ? ["עכשיו", "QA lab", "אחרי ההעברה", "WIFIGATE TEST"] : ["Now", "QA lab", "After the move", "WIFIGATE TEST"]);
    assert.match(await dialog.innerText(), /Parking/);
    assert.match(await dialog.innerText(), he ? /ימחק את רשתות ה־Wi-Fi השמורות בו/ : /deletes its saved Wi-Fi networks/);
    assert.deepEqual([await state("writes"), await state("recent"), await rows()], [[], 0, home], "a drop alone changes nothing");

    await confirm(he ? "ביטול" : "Cancel");
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual([await state("writes"), await rows(), await clean()], [[], home, true], "Cancel leaves the card where it was");

    await drag("parking", "org-test");
    await confirm(label);
    await row("org-test").locator('[data-system-id="parking"]').waitFor();
    assert.deepEqual(await state("writes"), [["POST", "/systems/parking/assign", { orgId: "test", expectedVersion: 1 }]]);
    assert.equal(await state("recent"), 1, "the account's owner confirms who they are");
    assert.deepEqual(await rows(), { ...home, "org-test": ["Parking"], "org-qa": ["Main entrance"] });
    assert.match(await row("org-test").locator(".manager-status").innerText(), he ? /Parking נמצאת עכשיו בארגון ״WIFIGATE TEST״.*הגדירו Wi-Fi/ : /Parking is now in “WIFIGATE TEST”.*set Wi-Fi again/, "said in the row, next to the card");
    assert.equal(await status.getAttribute("data-state"), "success");
    assert.equal(await page.evaluate(() => document.activeElement.closest(".manager-system")?.dataset.systemId), "parking", "the focus follows the card");
    assert.equal(await clean(), true);

    // The new row is ready for the next move, with the version the server saved.
    await drag("parking", "org-qa");
    await confirm(label);
    await row("org-qa").locator('[data-system-id="parking"]').waitFor();
    assert.deepEqual((await state("writes")).at(-1), ["POST", "/systems/parking/assign", { orgId: "qa", expectedVersion: 2 }]);
    assert.deepEqual(errors, []);
  });

  await t.test("out of an organization, and from no organization into one", async t => {
    const { errors, row, dialog, state, rows, drag, confirm } = await open(t);
    await drag("main", "none");
    assert.equal(await dialog.locator("h2").innerText(), "Unlink from organization");
    assert.match(await dialog.innerText(), /It will remain in My systems.*deletes its saved Wi-Fi networks/);
    await confirm("Unlink from organization");
    await row("none").locator('[data-system-id="main"]').waitFor();

    // A gate in no organization has no network permission to lose.
    await drag("lobby", "org-test");
    assert.deepEqual(await dialog.locator("dd").allTextContents(), ["No organization", "WIFIGATE TEST"]);
    assert.doesNotMatch(await dialog.innerText(), /Wi-Fi/);
    assert.match(await dialog.innerText(), /People in the organization get access to it according to their role\./);
    await confirm("Assign organization");
    await row("org-test").locator('[data-system-id="lobby"]').waitFor();
    assert.deepEqual(await state("writes"), [
      ["POST", "/systems/main/assign", { orgId: null, expectedVersion: 1 }],
      ["POST", "/systems/lobby/assign", { orgId: "test", expectedVersion: 1 }],
    ]);
    assert.deepEqual(await rows(), { "org-test": ["Lobby"], "org-qa": ["Parking"], "org-hadar": [], none: ["Main entrance"] });
    assert.deepEqual(errors, []);
  });

  await t.test("a small slip, the same row, another owner's row and Escape change nothing", async t => {
    const { page, errors, card, row, copy, dialog, state, rows, clean, lift, drag, center } = await open(t);
    const [x, y] = await center(card("parking").locator("h4"));
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 3, y + 3);
    assert.equal(await copy.count(), 0, "a click that slips a little is still a click");
    await page.mouse.up();
    await drag("parking", "org-qa");
    await drag("parking", "org-hadar");
    await lift("parking");
    await page.mouse.move(...await center(row("org-test")), { steps: 3 });
    await page.keyboard.press("Escape");
    assert.equal(await copy.count(), 0);
    await page.mouse.up();
    // Buttons on the card are pressed, never dragged.
    const [bx, by] = await center(card("parking").locator("summary"));
    await page.mouse.move(bx, by);
    await page.mouse.down();
    await page.mouse.move(bx - 40, by + 30, { steps: 3 });
    assert.equal(await copy.count(), 0);
    await page.mouse.up();
    assert.deepEqual([await dialog.count(), await state("writes"), await rows(), await clean()], [0, [], home, true]);
    assert.deepEqual(errors, []);
  });

  await t.test("a refusal or a cancelled identity check keeps the card in its row", async t => {
    const { errors, row, dialog, status, state, set, rows, clean, drag, confirm } = await open(t);
    await set({ cancelIdentity: true });
    await drag("parking", "org-test");
    await confirm("Assign organization");
    await row("org-qa").getByText("Identity verification was cancelled. The action was not sent to the system.").waitFor();
    assert.deepEqual(await state("writes"), []);

    await set({ cancelIdentity: false, refusal: "SYSTEM_REFERENCED" });
    await drag("parking", "org-test");
    await confirm("Assign organization");
    await row("org-qa").getByText(/^This gate is also included in other systems\./).waitFor();
    assert.equal(await status.getAttribute("role"), "alert");
    assert.deepEqual([await rows(), await clean(), await dialog.count()], [home, true, 0]);
    assert.deepEqual(errors, []);
  });

  await t.test("a system that changed meanwhile is shown as it is now, and moves on the next try", async t => {
    const { page, errors, row, state, rows, drag, confirm } = await open(t);
    await page.evaluate(() => { window.state.systems.find(each => each.id === "parking").version = 5; });
    await drag("parking", "org-test");
    await confirm("Assign organization");
    await row("org-qa").getByText(/^Data changed/).waitFor();
    assert.equal(await state("lists"), 2, "the rows are loaded again");
    assert.deepEqual(await rows(), home);
    await drag("parking", "org-test");
    await confirm("Assign organization");
    await row("org-test").locator('[data-system-id="parking"]').waitFor();
    assert.deepEqual((await state("writes")).map(([, , body]) => body.expectedVersion), [1, 5]);
    assert.deepEqual(errors, []);
  });

  for (const viewport of [wide, phone]) await t.test(`the same move without dragging, ${viewport.width}px`, async t => {
    const { page, errors, card, row, dialog, state, rows, confirm } = await open(t, { viewport });
    const menu = card("parking").locator("summary");
    const choose = async name => {
      await menu.press("Enter");
      await card("parking").getByRole("button", { name: "Assign organization", exact: true }).press("Enter");
      await dialog.getByRole("button", { name, exact: true }).press("Enter");
    };
    await menu.press("Enter");
    await card("parking").getByRole("button", { name: "Assign organization", exact: true }).press("Enter");
    assert.deepEqual(await dialog.locator(".manager-place").evaluateAll(places => places.map(place => [place.querySelector("bdi").textContent, place.disabled])),
      [["WIFIGATE TEST", false], ["QA lab", true], ["No organization", false]], "only organizations this account owns, and not the current one");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.keyboard.press("Escape");
    assert.deepEqual([await dialog.count(), await state("writes")], [0, []]);

    await choose("WIFIGATE TEST");
    await dialog.locator(".manager-move-route").waitFor();
    await confirm("Assign organization");
    await row("org-test").locator('[data-system-id="parking"]').waitFor();
    assert.deepEqual(await state("writes"), [["POST", "/systems/parking/assign", { orgId: "test", expectedVersion: 1 }]]);
    assert.deepEqual((await rows())["org-test"], ["Parking"]);
    assert.deepEqual(errors, []);
  });

  await t.test("the list view and a search stay as they were after a move", async t => {
    const { page, errors, row, card, drag, confirm } = await open(t);
    await page.getByRole("button", { name: "List view", exact: true }).click();
    const search = page.locator(".wm-search input");
    await search.fill("park");
    await card("main").waitFor({ state: "hidden" });
    await row("org-test").waitFor();
    await drag("parking", "org-test");
    await confirm("Assign organization");
    await row("org-test").locator('[data-system-id="parking"]').waitFor();
    assert.equal(await search.inputValue(), "park");
    assert.equal(await page.getByRole("button", { name: "List view", exact: true }).getAttribute("aria-pressed"), "true");
    assert.equal(await card("main").isVisible(), false, "the search still applies");
    assert.deepEqual(errors, []);
  });

  await t.test("the page scrolls under a card held near its edge", async t => {
    const { page, errors, row, dialog, state, rows, drops, clean, lift, center } = await open(t, { viewport: { width: 1280, height: 700 } });
    const [x] = await lift("main");
    await page.mouse.move(x, 690);
    await page.waitForFunction(() => scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 1);
    await page.mouse.move(...await center(row("none")), { steps: 4 });
    assert.equal((await drops()).none, "over");
    await page.mouse.up();
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual([await state("writes"), await rows(), await clean(), errors], [[], home, true, []]);
  });

  await t.test("on a phone a long press drags, and a swipe still scrolls", async t => {
    const { page, errors, row, card, copy, dialog, state, drops, clean, center } = await open(t, { viewport: phone, touch: true });
    const session = await page.context().newCDPSession(page);
    const touch = (type, x, y) => session.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
    const slide = async ([x, y], [toX, toY]) => {
      for (let step = 1; step <= 8; step++) {
        await touch("touchMove", x + (toX - x) * step / 8, y + (toY - y) * step / 8);
        await page.evaluate(() => new Promise(requestAnimationFrame));
      }
    };
    assert.equal(await page.locator(".manager-hint-touch").isVisible(), true);
    assert.equal(await page.locator(".manager-hint-mouse").isVisible(), false);

    await card("main").evaluate(element => element.scrollIntoView({ block: "center" }));
    const top = await page.evaluate(() => scrollY);
    let from = await center(card("main").locator("h4"));
    await touch("touchStart", ...from);
    await slide(from, [from[0], from[1] - 240]);
    await touch("touchEnd");
    await page.waitForFunction(top => scrollY > top + 60, top);
    assert.deepEqual([await copy.count(), await dialog.count()], [0, 0], "a swipe over a card moves nothing");

    await row("org-test").evaluate(element => scrollTo(0, scrollY + element.getBoundingClientRect().top - 120));
    from = await center(card("main").locator("h4"));
    await touch("touchStart", ...from);
    await copy.waitFor();
    await slide(from, await center(row("org-test")));
    assert.equal((await drops())["org-test"], "over");
    await touch("touchEnd");
    await dialog.waitFor();
    assert.deepEqual(await state("writes"), []);
    await dialog.getByRole("button", { name: "Assign organization", exact: true }).tap();
    await row("org-test").locator('[data-system-id="main"]').waitFor();
    assert.deepEqual(await state("writes"), [["POST", "/systems/main/assign", { orgId: "test", expectedVersion: 1 }]]);
    assert.equal(await clean(), true);
    assert.deepEqual(errors, []);
  });
});

test("the shared rows drag nothing unless the screen can move systems", async t => {
  const { origin, browser } = await startSite(t);
  const page = await browser.newPage({ viewport: wide });
  t.after(() => page.close());
  await page.route(origin + "/rows-only", route => route.fulfill({ contentType: "text/html", body: '<!doctype html><html lang="en"><meta charset="utf-8"><link rel="stylesheet" href="/css/platform.css"><link rel="stylesheet" href="/css/manager-dashboard.css"><body class="platform-page"><div id="root"></div></body></html>' }));
  await page.goto(origin + "/rows-only");
  const rows = options => page.evaluate(async options => {
    const { createMySystemsRows } = await import("/js/my-systems-rows.js");
    const renderCard = system => Object.assign(document.createElement("article"), { className: "manager-card manager-system", textContent: system.name });
    document.querySelector("#root").replaceChildren(...createMySystemsRows({
      systems: [{ id: "a", name: "19560", org: "one" }],
      organizations: [{ id: "one", name: "One" }],
      organizationOf: system => system.org ?? null,
      renderCard,
      ...(options.move && { onMoveSystem() {}, canMoveTo: org => options.move.includes(org?.id ?? "none") }),
    }));
    return [document.querySelectorAll("[data-draggable] .manager-system-grip").length, document.querySelectorAll(".manager-systems-hint").length];
  }, options);
  assert.deepEqual(await rows({}), [0, 0], "no move callback");
  assert.deepEqual(await rows({ move: ["one"] }), [0, 0], "no other row takes the card");
  assert.deepEqual(await rows({ move: ["one", "none"] }), [1, 1]);
});
