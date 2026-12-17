import test from "node:test";
import assert from "node:assert/strict";
import { SITE_LANGUAGES } from "./site-languages.mjs";
import { languageNameIn } from "../js/language-names.js";
import { startSite, scenario } from "./platform-test-fixtures.mjs";

test("dashboard language menu supports keyboard use and keeps the current route", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const mobile of [false, true]) {
    for (const language of ["he", "en", "ar", "pt-BR"]) {
      const fixture = await scenario(browser, { mobile, enrolled: true, verified: true });
      const { page, context, errors } = fixture;
      try {
        await page.goto(`${origin}/dashboard/?view=products&lang=${language}#workspaces`);
        await page.locator(".product-tile").first().waitFor();
        const button = page.locator("#platform-language");
        const menu = page.locator("#platform-language-options");
        await button.focus();
        await button.press("ArrowDown");
        assert.equal(await button.getAttribute("aria-expanded"), "true");
        const selected = menu.locator('[aria-current="true"]');
        assert.equal(await selected.getAttribute("lang"), language);
        assert.equal(await selected.evaluate((node) => node === document.activeElement), true);
        assert.equal(await menu.locator("a").count(), SITE_LANGUAGES.length);
        for (const lang of ["he", "en", "ar", "pt-BR", "zh-Hant"]) {
          const url = new URL(await menu.locator(`a[lang="${lang}"]`).getAttribute("href"));
          assert.equal(url.pathname, "/dashboard/");
          assert.equal(url.searchParams.get("view"), "products");
          assert.equal(url.searchParams.get("lang"), lang === "en" ? null : lang);
          assert.equal(url.hash, "#workspaces");
        }
        if (language === "ar") {
          assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
          assert.equal(await page.locator("#product-switcher-button .product-switcher__name").innerText(), "ملفي الشخصي");
        }
        if (language === "pt-BR") assert.equal(await page.locator("#product-switcher-button .product-switcher__name").innerText(), "Meu perfil");
        // As in the app: each option shows its own name, then its name in the
        // page language in parentheses; the trigger shows the own name only.
        const german = menu.locator('a[lang="de"]');
        assert.equal(await german.locator(".platform-language__native").textContent(), "Deutsch");
        assert.equal(await german.locator(".platform-language__local").textContent(), `(${languageNameIn(language, "de")})`);
        if (language === "he") assert.equal(await german.locator(".platform-language__local").textContent(), "(גרמנית)");
        assert.equal(await menu.locator(".platform-language__local").count(), SITE_LANGUAGES.length);
        assert.equal(await button.locator(".home-language-name").textContent(), await selected.locator(".platform-language__native").textContent());
        assert.equal(await button.locator(".home-language-name").isVisible(), !mobile);
        const bounds = await menu.boundingBox();
        assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= page.viewportSize().width);
        if (process.env.DASHBOARD_PREVIEW_DIR) {
          await page.screenshot({ path: `${process.env.DASHBOARD_PREVIEW_DIR}/dashboard-${language}-${mobile ? "mobile" : "desktop"}.png`, fullPage: true });
        }
        await selected.press("Escape");
        assert.equal(await menu.isVisible(), false);
        assert.equal(await button.evaluate((node) => node === document.activeElement), true);
        await button.click();
        await page.locator(".platform-header").click({ position: { x: 4, y: 4 } });
        assert.equal(await menu.isVisible(), false);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        assert.deepEqual(errors, []);
      } finally {
        await context.close();
      }
    }
  }
});
