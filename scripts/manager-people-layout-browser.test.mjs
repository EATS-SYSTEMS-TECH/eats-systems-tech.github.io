import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { startSite } from "./platform-test-fixtures.mjs";

// Organization people and the side menu, with the page's own style sheets.
test("Organization people is one symmetrical grid, and the menu names and separates its parts", { timeout: 120000 }, async t => {
  const { browser, origin } = await startSite(t);
  const source = await readFile(new URL("../dashboard/manager/index.html", import.meta.url), "utf8");
  const styles = [...source.matchAll(/<link rel="stylesheet" href="([^"]+)" media="print" data-manager-style/g)]
    .map(([, href]) => `<link rel="stylesheet" href="${href}">`).join("");
  const names = { he: "סימולטור", en: "Simulator", de: "Simulator", ru: "Симулятор" };
  for (const [language, simulator] of Object.entries(names)) for (const width of [1440, 390]) await t.test(`${language} ${width}px`, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    try {
      page.setDefaultTimeout(10000);
      await page.route(origin + "/people-layout", route => route.fulfill({ contentType: "text/html",
        body: `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${styles}
          <body class="platform-page" data-product="manager"><main class="platform-shell"><section id="product-workspace" class="portal-panel"><div id="manager-root"></div></section></main></body>`,
      }));
      await page.goto(origin + "/people-layout");
      await page.evaluate(async language => {
        const { loadWorkspaceCopy, loadManagerCopy } = await import("/js/workspace-copy.js");
        const { localeDirection } = await import("/js/site-locale.js");
        const { createManagerDashboard } = await import("/js/manager-dashboard.js");
        document.documentElement.lang = language;
        document.documentElement.dir = localeDirection(language);
        await Promise.all([loadWorkspaceCopy(language), loadManagerCopy(language)]);
        const org = { id: "o", name: "Harbor", version: 1, role: "owner" }, owner = { uid: "me", email: "owner@example.test" };
        await createManagerDashboard({ root: document.querySelector("#manager-root"), user: { uid: "me" }, language, api: async path => {
          if (path === "/me") return { role: "user", roles: ["user"], account: { id: "a" }, organizations: [org] };
          if (path === "/organizations/o") return { organization: org, owner, counts: { owners: 1, administrators: 0, staff: 2, viewers: 0, users: 2, systems: 0 }, permissions: { managePeople: true, manageLogo: true, openWorkspace: true } };
          if (path.startsWith("/organizations?")) return { items: [{ ...org, owner, administrators: [], linkedSystemCount: 0 }], nextCursor: null };
          if (path.includes("/members?")) return { items: ["one@example.test", "a.much.longer.address@example-company.test"].map((email, uid) => ({ uid: String(uid), email, role: "organization-user", status: "active" })), nextCursor: null };
          return { items: [], nextCursor: null };
        } }).ready;
      }, language);
      await page.locator(".manager-nav button").nth(1).click();
      await page.locator(".manager-org-people").first().click();
      await page.locator(".manager-organization-directory").waitFor();
      await page.evaluate(() => document.fonts.ready);
      const shown = await page.evaluate(() => {
        const all = selector => [...document.querySelectorAll(selector)], box = each => each.getBoundingClientRect();
        const sizes = (selector, side) => new Set(all(selector).map(each => Math.round(box(each)[side]))).size;
        const heads = Object.values(Object.groupBy(all(".manager-people-card-head"), each => Math.round(box(each).top)));
        const bin = document.querySelector(".manager-organization-remove"), icon = box(bin.querySelector("svg"));
        return {
          overflow: document.documentElement.scrollWidth > innerWidth,
          counters: [sizes(".manager-organization-metric", "width"), sizes(".manager-organization-metric", "height")],
          cards: sizes(".manager-organization-person-column", "width"), rows: heads.length,
          heads: heads.every(row => new Set(row.map(each => Math.round(box(each).height))).size === 1),
          columns: sizes(".role-guide-matrix thead th:not(:first-child)", "width"),
          bin: Math.abs(icon.left + icon.width / 2 - box(bin).left - box(bin).width / 2) <= 1,
          simulator: document.querySelector(".manager-simulator-navigation .manager-nav-title").textContent,
          add: all(".manager-people-add").every(each => each.textContent.trim()),
        };
      });
      assert.deepEqual(shown, { overflow: false, counters: [1, 1], cards: 1, rows: width > 700 ? 2 : 4, heads: true, columns: 1, bin: true, simulator, add: true });
      const more = page.locator(".manager-nav > .wm-more");
      if (await more.isVisible()) await more.click();
      const menu = await page.evaluate(() => {
        const titles = [...document.querySelectorAll(".manager-nav .manager-nav-title")].map(each => getComputedStyle(each));
        return {
          titles: titles.length, strong: titles.every(each => parseFloat(each.fontSize) >= 16 && Number(each.fontWeight) >= 700),
          edgeToEdge: (([nav, area]) => Math.abs(area.width - nav.clientWidth) <= 1)([document.querySelector(".manager-nav"), document.querySelector(".manager-organization-area").getBoundingClientRect()]),
          oneColumn: (nav => nav.scrollWidth <= nav.clientWidth)(document.querySelector(".manager-nav")),
          apart: getComputedStyle(document.querySelector(".manager-organization-area")).backgroundColor !== getComputedStyle(document.querySelector(".manager-nav")).backgroundColor,
        };
      });
      assert.deepEqual(menu, { titles: 4, strong: true, edgeToEdge: true, oneColumn: true, apart: true });
    } finally { await page.close(); }
  });
});
