import assert from "node:assert/strict";
import test from "node:test";
import { scenario, startSite, waitForDashboardStartup } from "./platform-test-fixtures.mjs";

test("the shared product switcher separates and preserves the profile link", async (t) => {
  const { browser, origin } = await startSite(t);
  for (const language of ["he", "en"]) {
    for (const hasProducts of [true, false]) {
      await t.test(`${language}, ${hasProducts ? "with products" : "profile only"}`, async (t) => {
        const hebrew = language === "he";
        const width = hebrew ? 320 : 1440;
        const { page, context, errors } = await scenario(browser, {
          host: hasProducts ? "active" : "pending",
          hostRole: hasProducts ? "user" : null,
          manager: hasProducts ? "active" : "no-plan",
          pay: hasProducts ? "active" : "no-plan",
          invited: !hasProducts,
          enrolled: true,
          verified: true,
          viewport: { width, height: 900 },
        });
        t.after(() => context.close());
        const query = hebrew ? "?lang=he" : "";
        await page.goto(`${origin}/dashboard/host/${query}`);
        await waitForDashboardStartup(page);
        assert.equal(await page.locator("html").getAttribute("dir"), hebrew ? "rtl" : "ltr");

        const trigger = page.locator("#product-switcher-button");
        if (hebrew) await trigger.press("ArrowDown");
        else await trigger.click();
        assert.equal(await trigger.getAttribute("aria-expanded"), "true");
        const popover = page.locator(".product-switcher__popover");
        const options = popover.getByRole("listbox");
        assert.equal(await options.count(), hasProducts ? 1 : 0);

        const footer = popover.locator(".product-switcher__footer");
        assert.equal(await footer.count(), 1);
        const profile = footer.getByRole("link", { name: hebrew ? "הפרופיל שלי" : "My profile", exact: true });
        assert.equal(await profile.getAttribute("href"), `/dashboard/${query}`);
        const arrow = profile.locator(".product-switcher__profile-arrow");
        assert.equal(await arrow.getAttribute("aria-hidden"), "true");
        assert.equal(await arrow.evaluate((node) => {
          const { transform } = getComputedStyle(node);
          return new DOMMatrixReadOnly(transform === "none" ? undefined : transform).a;
        }), hebrew ? -1 : 1);
        const hasDivider = await footer.evaluate((node) => {
          const css = getComputedStyle(node);
          return Number.parseFloat(css.borderBlockStartWidth) > 0 && css.borderBlockStartStyle !== "none";
        });
        assert.equal(hasDivider, hasProducts);
        if (hasProducts) {
          assert.ok(await footer.evaluate((node) => node.previousElementSibling?.getAttribute("role") === "listbox"));
        }
        const menuBounds = await popover.boundingBox();
        assert.ok(menuBounds && menuBounds.x >= 0 && menuBounds.x + menuBounds.width <= width);
        const profileBounds = await profile.boundingBox();
        assert.ok(profileBounds && profileBounds.height >= 44);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        assert.deepEqual(errors, []);

        if (hebrew) {
          if (hasProducts) {
            assert.equal(await options.evaluate((node) => node === document.activeElement), true);
            await page.keyboard.press("Tab");
          }
          assert.equal(await profile.evaluate((node) => node === document.activeElement), true);
          await page.keyboard.press("Enter");
        } else await profile.click();
        await page.waitForURL(`${origin}/dashboard/${query}`, { waitUntil: "commit" });
        const currentProfile = page.locator('#product-switcher .product-switcher__all[aria-current="page"]');
        await currentProfile.waitFor({ state: "attached" });
        assert.equal(await currentProfile.locator(".product-switcher__current").textContent(), hebrew ? "אתם כאן" : "You are here");
      });
    }
  }
});
