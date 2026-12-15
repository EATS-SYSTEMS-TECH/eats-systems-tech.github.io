import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { scenario, startSite, waitForDashboardStartup } from "./platform-test-fixtures.mjs";
import { SITE_LANGUAGES } from "./site-languages.mjs";

test("each published workspace locale translates all shared product menu labels", async () => {
  const keys = [
    "My profile", "You are here", "Platform management", "Products", "Switch product",
    "Invitation waiting", "Active", "Waiting for approval", "No plan",
    "Access blocked", "Two-step verification required", "Temporarily unavailable",
    "Not in your account. Contact us to join.", "A Founder needs to approve your access first.",
    "Access is blocked. Contact your administrator.",
    "Verify your authenticator on the products page first.", "Can't be checked right now. Try again soon.",
    "This workspace is not available on the website yet.",
    "Verified Founder", "Verified User", "Dashboard home", "WIFIGATE Website", "Roles & access",
  ];
  const fileLocales = SITE_LANGUAGES.filter(({ code }) => code !== "en" && code !== "he");
  assert.equal(fileLocales.length, 38);
  await Promise.all(fileLocales.map(async ({ code }) => {
    const file = new URL(`../assets/i18n/workspace/${code.toLowerCase()}.json`, import.meta.url);
    const labels = JSON.parse(await readFile(file, "utf8"));
    for (const key of keys) {
      assert.equal(typeof labels[key], "string", `${code}: ${key}`);
      assert.ok(labels[key].trim().length > 0, `${code}: ${key}`);
      assert.notEqual(labels[key], key, `${code}: ${key}`);
    }
  }));
});

const menuCopy = {
  he: { dir: "rtl", profile: "הפרופיל שלי", current: "אתם כאן", products: "מוצרים", active: "פעיל" },
  en: { dir: "ltr", profile: "My profile", current: "You are here", products: "Products", active: "Active" },
  ar: { dir: "rtl", profile: "ملفي الشخصي", current: "أنت هنا", products: "المنتجات", active: "نشط" },
  "pt-BR": { dir: "ltr", profile: "Meu perfil", current: "Você está aqui", products: "Produtos", active: "Ativo" },
};

test("the shared product switcher separates and preserves the profile link", async (t) => {
  const { browser, origin } = await startSite(t);
  for (const [language, copy] of Object.entries(menuCopy)) {
    for (const hasProducts of [true, false]) {
      await t.test(`${language}, ${hasProducts ? "with products" : "profile only"}`, async (t) => {
        const rtl = copy.dir === "rtl";
        const width = rtl ? 320 : 1440;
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
        const query = language === "en" ? "" : `?lang=${language}`;
        await page.goto(`${origin}/dashboard/host/${query}`);
        await waitForDashboardStartup(page);
        assert.equal(await page.locator("html").getAttribute("dir"), copy.dir);

        const trigger = page.locator("#product-switcher-button");
        if (rtl) await trigger.press("ArrowDown");
        else await trigger.click();
        assert.equal(await trigger.getAttribute("aria-expanded"), "true");
        const popover = page.locator(".product-switcher__popover");
        const options = popover.getByRole("listbox");
        assert.equal(await options.count(), hasProducts ? 1 : 0);
        if (hasProducts) {
          assert.equal(await options.getAttribute("aria-label"), copy.products);
          const currentProduct = options.locator('[aria-selected="true"]');
          assert.equal(await currentProduct.locator(".product-switcher__state").textContent(), copy.active);
          assert.equal(await currentProduct.locator(".product-switcher__current").textContent(), copy.current);
        }

        const footer = popover.locator(".product-switcher__footer");
        assert.equal(await footer.count(), 1);
        const profile = footer.getByRole("link", { name: copy.profile, exact: true });
        assert.equal(await profile.getAttribute("href"), `/dashboard/${query}`);
        const arrow = profile.locator(".product-switcher__profile-arrow");
        assert.equal(await arrow.getAttribute("aria-hidden"), "true");
        assert.equal(await arrow.evaluate((node) => {
          const { transform } = getComputedStyle(node);
          return new DOMMatrixReadOnly(transform === "none" ? undefined : transform).a;
        }), rtl ? -1 : 1);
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

        if (rtl) {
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
        assert.equal(await currentProfile.locator(".product-switcher__current").textContent(), copy.current);
      });
    }
  }
});
