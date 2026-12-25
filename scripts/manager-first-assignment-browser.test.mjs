import test from "node:test";
import assert from "node:assert/strict";
import { startSite } from "./platform-test-fixtures.mjs";

test("a newly exported offline gate can be assigned before Wi-Fi or a remote session exists", async t => {
  const site = await startSite(t);
  for (const language of ["en", "he"]) for (const width of [390, 1440]) {
    await t.test(`${language}/${width}`, async () => {
      const he = language === "he";
      const page = await site.browser.newPage({ viewport: { width, height: 950 } });
      t.after(() => page.close());
      await page.route(site.origin + "/first-assignment", route => route.fulfill({
        contentType: "text/html", body: `<html lang="${language}" dir="${he ? "rtl" : "ltr"}"><head><link rel="stylesheet" href="/css/platform.css"><link rel="stylesheet" href="/css/manager-dashboard.css"></head><body class="platform-page"><main class="platform-shell"><div id="root"></div></main></body></html>`,
      }));
      await page.goto(site.origin + "/first-assignment");
      await page.evaluate(async language => {
        const { createManagerDashboard } = await import("/js/manager-dashboard.js");
        window.assignments = []; window.connections = 0; window.reauth = 0;
        const org = { id: "bench", name: "Bench organization", role: "owner" };
        const system = { id: "new", name: "Offline gate", type: "gate", status: "active", version: 1, orgId: null, systemIds: ["gate"] };
        window.dashboard = createManagerDashboard({ root: document.querySelector("#root"), user: { uid: "owner" }, language,
          ensureRecent: async () => { window.reauth++; },
          Connection: class { constructor() { window.connections++; throw Error("Gate has no Wi-Fi yet"); } },
          api: async (path, method, body) => {
            if (path === "/me") return { role: "user", account: { id: "owner" }, organizations: [org] };
            if (path.startsWith("/systems?")) return { items: [system], nextCursor: null };
            if (path.startsWith("/invitations?")) return { items: [], nextCursor: null };
            if (path === "/systems/new/assign") { window.assignments.push({ method, body }); system.orgId = body.orgId; return { system }; }
            throw Error("Unexpected API " + path);
          },
        });
        await window.dashboard.ready;
      }, language);
      await page.getByRole("button", { name: he ? "המערכות שלי" : "My systems", exact: true }).click();
      const card = page.locator(":is(.manager-view > .manager-grid, .manager-view > .manager-systems-row > .manager-grid, .manager-view > .pay-system-rows > .manager-systems-row > .manager-grid) .manager-system").filter({ hasText: "Offline gate" });
      const menu = card.locator(".manager-system-menu"), dialog = page.getByRole("dialog");
      const assign = he ? "שיוך לארגון" : "Assign organization";
      const choose = async () => {
        await menu.locator("summary").click();
        await menu.getByRole("button", { name: assign, exact: true }).click();
        await dialog.getByRole("button", { name: "Bench organization", exact: true }).click();
        await dialog.locator(".manager-move-route").waitFor();
      };
      await choose();
      assert.doesNotMatch(await dialog.innerText(), /Wi-Fi/, "a gate in no organization has no network permission to lose");
      await dialog.getByRole("button", { name: he ? "ביטול" : "Cancel", exact: true }).click();
      assert.equal(await page.evaluate(() => window.assignments.length), 0);
      await choose();
      await dialog.getByRole("button", { name: assign, exact: true }).click();
      await page.locator('[data-row="org-bench"] .manager-system').getByRole("button", { name: he ? "פתיחת סביבת ניהול" : "Open workspace", exact: true }).waitFor();
      assert.deepEqual(await page.evaluate(() => window.assignments), [{ method: "POST", body: { orgId: "bench", expectedVersion: 1 } }]);
      assert.equal(await page.evaluate(() => window.connections), 0);
      assert.equal(await page.evaluate(() => window.reauth), 1);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    });
  }
});
