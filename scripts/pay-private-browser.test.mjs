// Mount the protected workspace directly. The production URLs remain redirects.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));

test("Pay maintains compact role icons and limits staff controls in both layouts", async (t) => {
  const browser = await chromium.launch(
    process.env.WIFIGATE_BROWSER_EXECUTABLE
      ? { executablePath: process.env.WIFIGATE_BROWSER_EXECUTABLE }
      : { channel: process.env.WIFIGATE_BROWSER_CHANNEL ?? "chrome" },
  );
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    const name = path.resolve(root, "." + url.pathname);
    if (url.hostname !== "localhost" || !name.startsWith(root))
      return route.abort();
    if (url.pathname === "/check")
      return route.fulfill({
        contentType: "text/html",
        body: '<meta charset="UTF-8"><link rel="stylesheet" href="/css/host-portal.css"><link rel="stylesheet" href="/css/platform.css"><link rel="stylesheet" href="/css/pay-dashboard.css"><body data-product="pay" class="platform-page"><main></main>',
      });
    return route.fulfill({ path: name });
  });
  for (const [role, width, language] of [
    ["owner", 1280, "he"],
    ["owner", 375, "he"],
    ["viewer", 375, "en"],
    ["staff", 1280, "en"],
  ]) {
    await page.setViewportSize({ width, height: 860 });
    await page.goto("http://localhost/check?org=org");
    await page.evaluate(
      async ({ role, language }) => {
        document.documentElement.dir = language === "he" ? "rtl" : "ltr";
        const { createPayDashboard } = await import("/js/pay-dashboard.js");
        const org = { id: "org", name: "Venue", role };
        const user = { uid: "member" };
        const system = {
          id: "a".repeat(64),
          name: "North",
          type: "gate",
          systemIds: ["north"],
          organization: org,
          permissions: { canConfigure: role === "owner" },
          capabilities: { paymentModes: ["single-entry", "metered"] },
          config: {
            displayName: "North",
            accessMode: "single-entry",
            currency: "ILS",
            priceMinor: 1500,
            validityMin: 15,
            installationConfirmed: false,
            exitGraceMin: 15,
            capacity: null,
            supportPhone: "",
          },
          paymentActivity: [
            {
              id: "d".repeat(64),
              number: "WGT-8KY2-4CVR",
              accessMode: "metered",
              entryAt: new Date().toISOString(),
              status: "inside",
              paymentMode: "mock",
              priceMinor: 0,
              currency: "ILS",
              chargedMinor: 0,
              verifiedAt: new Date().toISOString(),
              validUntil: new Date(Date.now() + 60000).toISOString(),
            },
            {
              id: "b".repeat(64),
              number: "WGT-3KY2-4CVR",
              status: "payment_verified",
              paymentMode: "mock",
              priceMinor: 1500,
              currency: "ILS",
              chargedMinor: 0,
              verifiedAt: new Date().toISOString(),
              validUntil: new Date(Date.now() + 60000).toISOString(),
            },
          ],
        };
        const api = async (url, method, body) =>
          url.endsWith("/close") &&
          method === "POST" &&
          body.reason === "verified"
            ? {
                ticket: { ...system.paymentActivity[0], status: "closed" },
                paymentsEnabled: false,
              }
            : {
                paymentsEnabled: false,
                ...(url.endsWith("/me")
                  ? {
                      role: "user",
                      personalRole: "user",
                      user,
                      organizations: [org],
                    }
                  : url.endsWith(system.id)
                    ? { system }
                    : { items: [system] }),
              };
        await createPayDashboard({
          root: document.querySelector("main"),
          user,
          api,
          language,
        }).ready;
      },
      { role, language },
    );
    await page
      .locator(".manager-organization-disclosure summary")
      .first()
      .click();
    const badge = await page
      .locator(".role-guide-avatar svg")
      .first()
      .boundingBox();
    assert.ok(badge.width > 0 && badge.width <= 24 && badge.height <= 24);
    await page.locator(".pay-system-card button").last().click();
    await page.locator('[data-pay-tab="activity"]').click();
    assert.equal(
      await page.locator(".pay-staff").count(),
      role === "viewer" ? 0 : 1,
    );
    assert.equal(
      await page.locator(".pay-ledger-row button").count(),
      role === "owner" ? 2 : 0,
    );
    if (role === "owner") {
      await page.locator(".pay-ledger-row button").first().click();
      await page.locator("dialog textarea").fill("verified");
      await page.locator("dialog button[type=submit]").click();
      await page.locator(".pay-state[data-state=closed]").waitFor();
      await page.locator("[data-pay-tab=settings]").click();
      await page.locator("select[name=accessMode]").selectOption("metered");
      const installation = page.locator("input[name=installationConfirmed]");
      assert.ok(await installation.isVisible());
      assert.equal(await installation.isChecked(), false);
      await installation.check();
      await page.locator("input[name=supportPhone]").fill("+15555550102");
      assert.ok(
        await page
          .locator("input[name=supportPhone]")
          .evaluate((input) => input.checkValidity()),
      );
    }
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
});
