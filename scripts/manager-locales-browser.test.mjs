import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { SITE_LANGUAGES } from "../js/site-languages.js";
import { startSite } from "./platform-test-fixtures.mjs";

const languages = SITE_LANGUAGES.map(({ code }) => code);

test("Manager dictionaries have identical keys and preserve interpolation fields", async () => {
  const fields = text => (text.match(/\{\w+\}/g) ?? []).sort();
  let reference;
  for (const locale of languages.filter(code => !["en", "he"].includes(code))) {
    const path = new URL(`../assets/i18n/manager/${locale.toLowerCase()}.json`, import.meta.url);
    const catalog = JSON.parse(await readFile(path, "utf8"));
    const keys = Object.keys(catalog).sort();
    reference ??= keys;
    assert.deepEqual(keys, reference, locale);
    for (const key of keys) {
      assert.ok(catalog[key]?.trim(), locale + " " + key);
      assert.deepEqual(fields(catalog[key]), fields(key), locale + " " + key);
    }
    for (const key of ["Overview & open", "Choose CSV file", "Weekly planner", "System management", "Open gate", "Gate override", "System settings", "Factory reset", "Add user", "Organization people"]) {
      assert.ok(catalog[key], locale + " " + key);
    }
  }
});

test("Every Manager locale renders the systems catalogue and connected overview at both breakpoints", { timeout: 180000 }, async t => {
  const { browser, origin } = await startSite(t);
  const page = await browser.newPage({ reducedMotion: "reduce" });
  t.after(() => page.close());
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const source = await readFile(new URL("../dashboard/manager/index.html", import.meta.url), "utf8");
  const styles = [...source.matchAll(/<link rel="stylesheet" href="([^"]+)" media="print" data-manager-style/g)]
    .map(([, href]) => `<link rel="stylesheet" href="${href}">`).join("");
  await page.route(origin + "/manager-locales", route => route.fulfill({ contentType: "text/html",
    body: `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${styles}
      <body class="platform-page" data-product="manager"><main class="platform-shell"><section id="product-workspace" class="portal-panel"><div id="manager-root"></div></section></main></body>`,
  }));
  await page.goto(origin + "/manager-locales");
  await page.evaluate(() => {
    window.WebSocket = class { constructor() { throw new Error("No physical transport in presentation checks"); } };
  });
  for (const lang of languages) {
    await page.evaluate(async language => {
      const { loadWorkspaceCopy, loadManagerCopy, workspaceFormat } = await import("/js/workspace-copy.js");
      const { localeDirection } = await import("/js/site-locale.js");
      const { createManagerDashboard } = await import("/js/manager-dashboard.js");
      const { ManagerExampleConnection } = await import("/js/manager-example-connection.js");
      const { createManagerExampleData, managerExampleSystems } = await import("/js/manager-example-data.js");
      document.documentElement.lang = language;
      document.documentElement.dir = localeDirection(language);
      await Promise.all([loadWorkspaceCopy(language), loadManagerCopy(language)]);
      const sample = "West $& {0} 1";
      if (!workspaceFormat(language, sample, "Search systems in {0}", sample).includes(sample)) throw new Error("Changed field value");
      const data = createManagerExampleData();
      const system = managerExampleSystems[0];
      window.fixtureReads = [];
      class Connection extends ManagerExampleConnection {
        constructor({ onState }) { super({ data, system, onState }); }
        async command(name, ...args) {
          // The guests card reads its day by itself, in the background.
          if (!args[2]?.background) window.fixtureReads.push(name);
          if (!["ADMIN_GET_OVERVIEW", "ADMIN_GET_GATE_OVERRIDE", "ADMIN_LIST_EVENTS", "ADMIN_LIST_HISTORY"].includes(name)) {
            throw new Error("Unexpected command " + name);
          }
          return super.command(name, ...args);
        }
      }
      const systems = [sample, "Main entrance"].map((name, index) => ({ ...system, name, id: "fixture-" + index, status: "active", example: false }));
      const dashboard = createManagerDashboard({
        root: document.querySelector("#manager-root"), language, Connection, user: { uid: "fixture" },
        api: async path => {
          const id = /^\/organizations\/(\w+)$/.exec(path)?.[1], used = Number(id === "used");
          if (path === "/me") return { role: "user", account: { id: "fixture" }, organizations: ["free", "used"].map(id => ({ id, name: sample, role: "owner" })) };
          if (id) return { organization: { id, name: sample, version: 1 }, counts: { administrators: 1, users: used * 3, systems: used * 2 } };
          return { items: path.startsWith("/systems?") ? systems : [], nextCursor: null };
        },
      });
      await dashboard.ready;
      window.fixtureDashboard = dashboard;
    }, lang);
    const check = async section => {
      for (const width of [320, 1440]) {
        await page.setViewportSize({ width, height: 890 });
        const overflow = await page.evaluate(async () => {
          await document.fonts.ready;
          return document.documentElement.scrollWidth - innerWidth;
        });
        assert.ok(overflow <= 1, `${lang} ${width} ${section} overflow ${overflow}`);
      }
    };
    await check("catalogue");
    // Deleting an organization: the explanation for one in use, the
    // confirmation for a free one. A name is shown exactly as it was typed.
    for (const id of ["used", "free"]) {
      await page.locator(`[data-row="org-${id}"] .manager-systems-row-delete`).click();
      const dialog = page.locator("dialog[open]");
      await dialog.waitFor();
      await check(`delete dialog (${id})`);
      const shown = await dialog.evaluate(box => ({ text: box.innerText, items: box.querySelectorAll("li").length, cut: box.scrollWidth > box.clientWidth + 1 }));
      assert.ok(shown.text.includes("West $& {0} 1") && !/\{\d\}/.test(shown.text.replaceAll("West $& {0} 1", "")), `${lang} ${shown.text}`);
      assert.deepEqual([shown.items, shown.cut], [id === "used" ? 2 : 0, false], lang);
      if (lang !== "en") assert.equal(/cannot be|besides the owner|Organization systems|Delete organization/.test(shown.text), false, `${lang} is not translated: ${shown.text}`);
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "detached" });
    }
    await page.locator(".wm-search input").fill("West");
    assert.equal(await page.locator(".manager-systems-row .manager-system:visible").count(), 1, lang);
    // Refresh, Cards and List say what they do and stay on one line.
    const tools = await page.locator(".wm-systems-tools").evaluate(bar => {
      const buttons = [...bar.querySelectorAll("button")];
      return { names: buttons.map(button => button.textContent.trim()).filter(Boolean).length,
        shown: buttons.filter(button => button.offsetParent).every(button => button.scrollWidth <= button.clientWidth + 1),
        lines: new Set([...bar.children].filter(item => item.offsetParent && item.matches("button, .wm-modes, .wm-search")).map(item => Math.round(item.getBoundingClientRect().top + item.getBoundingClientRect().height / 2))).size };
    });
    assert.deepEqual(tools, { names: 3, shown: true, lines: 1 }, lang);
    await page.locator(".wm-modes button").last().click();
    await page.locator(".manager-systems-row .manager-system-open:visible").click();
    await page.locator(".manager-overview-metrics").waitFor({ timeout: 5000 });
    await check("overview");
    assert.equal(await page.locator("#manager-tabs [role=tab]").count(), 15, lang);
    assert.equal(await page.locator(".wm-preview").count(), 2, lang);
    assert.deepEqual(await page.evaluate(() => window.fixtureReads.filter(name => name.startsWith("ADMIN_LIST_"))), [], lang);
    for (const panel of await page.locator(".wm-preview").all()) {
      await panel.locator(":scope > button").click();
      await panel.locator(".wm-preview-row").first().waitFor({ timeout: 3000 });
    }
    assert.deepEqual(await page.evaluate(() => window.fixtureReads.filter(name => name.startsWith("ADMIN_LIST_"))),
      ["ADMIN_LIST_HISTORY", "ADMIN_LIST_HISTORY", "ADMIN_LIST_EVENTS"], lang);
    await check("overview with activity");
    await page.evaluate(() => window.fixtureDashboard.close());
  }
  assert.deepEqual(errors, []);
});
