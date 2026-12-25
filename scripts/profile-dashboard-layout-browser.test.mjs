import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { profileDashboardCopy, profilePlanOpenLabels } from "../js/profile-dashboard-copy.js";
import { founderAreaName } from "../js/founder-areas.js";
import { homeCopy } from "../js/dashboard-home-copy.js";
import { RTL_LANGUAGES, SITE_LANGUAGES } from "../js/site-languages.js";
import { localePrefix, localeQuery } from "../js/site-locale.js";
import { scenario, startSite, waitForDashboardStartup } from "./platform-test-fixtures.mjs";

test("localized dashboard cards and the account drawer fit phones and desktops", { concurrency: 4 }, async (t) => {
  const { origin, browser } = await startSite(t);
  const languages = SITE_LANGUAGES.map(({ code }) => code);
  assert.deepEqual(Object.keys(profileDashboardCopy).sort(), [...languages].sort());
  assert.deepEqual(Object.keys(profilePlanOpenLabels).sort(), [...languages].sort());

  await Promise.all(languages.map((language) => t.test(language, async (t) => {
    const { page, context, errors } = await scenario(browser, {
      admin: true,
      platformRole: "admin",
      host: "active",
      pay: "active",
      manager: "active",
      enrolled: true,
      verified: true,
      viewport: { width: 320, height: 844 },
    });
    t.after(() => context.close());

    await page.clock.install();
    await page.goto(`${origin}/dashboard/?lang=${encodeURIComponent(language)}`);
    await page.waitForFunction(() => document.querySelector("#dashboard-loading-progress")?.value === 4);
    await page.clock.fastForward(7_000);
    await waitForDashboardStartup(page);

    const [heading, note] = profileDashboardCopy[language];
    const plans = page.locator("#profile-subscriptions");
    const account = page.locator("#platform-account-panel");
    assert.equal(await page.locator("html").getAttribute("lang"), language);
    assert.equal(await page.locator("html").getAttribute("dir"), RTL_LANGUAGES.has(language) ? "rtl" : "ltr");
    assert.equal(await plans.getByRole("heading", { name: heading, exact: true }).isVisible(), true);
    assert.equal(await plans.getByText(note, { exact: true }).isVisible(), true);
    assert.equal(await page.locator("#platform-retry").isVisible(), false, "Reloading the page is enough to refresh access");
    assert.equal(await plans.locator("#product-grid").evaluate((grid) => getComputedStyle(grid).direction),
      RTL_LANGUAGES.has(language) ? "rtl" : "ltr");
    assert.deepEqual(
      await plans.locator(".product-tile:visible").evaluateAll((cards) => cards.map((card) => card.dataset.product)),
      ["manager", "pay", "host"],
    );

    const manager = plans.locator('[data-product="manager"]');
    assert.equal(await manager.locator(".profile-plan-overview a.secondary").first().getAttribute("href"),
      localePrefix(language) + "/wifigate-manager/");
    const openLabel = profilePlanOpenLabels[language];
    assert.ok(openLabel && (language === "en" || openLabel !== profilePlanOpenLabels.en));
    for (const product of ["manager", "pay", "host"]) {
      const card = plans.locator(`[data-product="${product}"]`);
      const footer = card.locator(":scope > footer.profile-plan-footer:last-child");
      const open = footer.getByRole(product === "pay" ? "button" : "link");
      assert.ok(await open.isVisible(), `${product} has a visible Open control`);
      if (product === "pay") {
        assert.ok(await open.isDisabled(), "Pay Open is disabled");
      } else {
        assert.equal(await open.getAttribute("href"), `/dashboard/${product}/` + localeQuery(language));
      }
      assert.equal((await open.innerText()).trim(), openLabel, `${product} uses the localized Open label`);
      assert.deepEqual(await footer.evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.borderBlockStartWidth, style.borderBlockStartStyle];
      }), ["1px", "solid"], `${product} Open footer has a divider`);
      const [pricingBox, footerBox] = await Promise.all([
        card.locator(".profile-plan-pricing").boundingBox(),
        footer.boundingBox(),
      ]);
      assert.ok(pricingBox && footerBox && pricingBox.y + pricingBox.height < footerBox.y,
        `${product} has a separate Open footer below pricing`);
    }

    assert.equal(await account.isVisible(), false);
    await page.locator("#home-profile").click();
    assert.ok(await account.isVisible());
    await page.keyboard.press("Escape");
    const founders = page.locator(".dashboard-home > #home-founders");
    assert.equal(await founders.getByRole("heading").innerText(), homeCopy(language, "founderTitle"));
    assert.deepEqual(await founders.locator(".founder-tile").evaluateAll((tiles) => tiles.map((tile) => [tile.innerText.trim(), tile.getAttribute("href")])),
      ["platform", "reservations", "sales", "factory", "social-media"].map((id) => [founderAreaName(language, id), `/dashboard/${id}/` + localeQuery(language)]));
    assert.ok(await founders.locator(".founder-tile").evaluateAll((tiles) => tiles.every((tile) => {
      const { width, height } = tile.getBoundingClientRect();
      return Math.abs(width - height) < 1 && tile.scrollWidth <= tile.clientWidth && tile.scrollHeight <= tile.clientHeight + 1;
    })), "The four founder areas are square tiles that hold their names");
    const viewport = await page.evaluate(() => ({
      width: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    assert.equal(viewport.width, 320);
    assert.ok(viewport.scrollWidth <= viewport.width,
      `Document is ${viewport.scrollWidth}px wide at a ${viewport.width}px viewport`);
    await page.setViewportSize({ width: 1440, height: 1000 });
    const cards = await plans.locator(".product-tile").evaluateAll(nodes => nodes.map(node => {
      const box = node.getBoundingClientRect();
      return [box.top, node.querySelector(".profile-plan-footer").getBoundingClientRect().top, node.scrollWidth <= node.clientWidth + 1];
    }));
    assert.equal(cards.length, 3);
    assert.ok(cards.every(([y, footer, fits]) => fits && y === cards[0][0] && footer === cards[0][1]));
    await page.locator("#home-costs").click();
    assert.equal(await page.locator("#home-billing[open] table").count(), 2);
    await page.keyboard.press("Escape");
    assert.deepEqual(errors, []);
  })));
});

test("generated admin pages keep the profile dashboard's layout scoped to the profile", async () => {
  for (const view of ["platform", "reservations", "factory", "manager/platform"]) {
    const html = await readFile(new URL(`../dashboard/${view}/index.html`, import.meta.url), "utf8");
    assert.doesNotMatch(html, /data-profile-dashboard|profile-dashboard-overview|\/css\/profile-dashboard\.css/, view);
    if (view !== "manager/platform") {
      const account = html.indexOf('id="platform-account-panel"');
      const plans = html.indexOf('id="profile-subscriptions"');
      assert.ok(account >= 0 && account < plans, `${view} retains the shared shell's account order`);
    }
  }
});
