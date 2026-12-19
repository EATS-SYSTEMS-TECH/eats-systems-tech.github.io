import test from "node:test";
import assert from "node:assert/strict";
import { startSite, scenario, waitForDashboardStartup } from "./platform-test-fixtures.mjs";
import { isPageHidden } from "../js/hidden-pages.js";

const estimate = (amounts, quantities) => ({kind: "monthly-estimate", currency: "USD", monthlyCents: amounts.reduce((a,b) => a+b,0), lines: Object.fromEntries(["gates", "dualControls", "groups", "organizations"].map((key,i) => [key,{amountCents: amounts[i], quantity: quantities[i]}]))});

test("regular profiles and product switchers use the same access on each refresh", async (t) => {
  const { origin, browser } = await startSite(t);
  const hostHidden = isPageHidden("wifigate-host");
  const guideProducts = hostHidden ? ["manager"] : ["host", "manager"];
  for (const language of ["he", "en"]) {
    await t.test(language, async (t) => {
      const fixture = await scenario(browser, {
        host: "pending",
        hostRole: null,
        invited: true,
        pay: "no-plan",
        manager: "active",
        managerRole: "admin",
        enrolled: true,
        verified: true,
        viewport: { width: 390, height: 1000 },
        productFinancials: {
          host: estimate([600, 0, 0, 0], [1, 0, 0, 0]),
          manager: estimate([190, 0, 0, 0], [1, 0, 0, 0]),
        },
      });
      t.after(() => fixture.context.close());
      const { page, state } = fixture;
      page.setDefaultTimeout(8000);
      await page.goto(origin + `/dashboard/?lang=${language}&product=host`);
      await waitForDashboardStartup(page);
      const accessLabel = language === "he" ? "מוצרים" : "Products";
      const access = page.locator("#profile-details > div").filter({
        has: page.getByText(accessLabel, { exact: true }),
      });
      const switcher = page.locator("#product-switcher");
      const switcherButton = switcher.locator("#product-switcher-button");
      const expectProducts = async (ids, summary) => {
        await page.waitForFunction((expected) =>
          [...document.querySelectorAll("#product-grid .product-tile")]
            .map((tile) => tile.dataset.product).join(",") === expected.join(","),
          ids,
        );
        assert.equal(await access.locator("dd").innerText(), summary);
        await switcherButton.click();
        assert.deepEqual(
          await switcher.getByRole("option").evaluateAll((options) => options.map((option) => option.dataset.productOption)),
          ids,
        );
        await page.keyboard.press("Escape");
      };
      await expectProducts(["manager"], "Manager");
      assert.equal(await page.locator(".dashboard-founder-tag, .platform-management-entry:visible").count(), 0);
      assert.equal(await page.locator(".profile-subscription-total").isVisible(), true);
      const manager = page.locator('.product-tile[data-product="manager"]');
      assert.equal(await manager.getByRole("heading", { name: "WIFIGATE Manager" }).isVisible(), true);
      assert.equal(await manager.locator(".home-quantities strong").first().innerText(), "1");
      await page.locator("#home-costs").click();
      assert.ok(await page.locator("#home-billing [data-plan=manager] table").isVisible());
      await page.keyboard.press("Escape");

      await page.locator("[data-role-guide=open]").click();
      assert.deepEqual(
        await page.locator(".role-guide__tab").evaluateAll((tabs) => tabs.map((tab) => tab.dataset.product)),
        guideProducts,
      );
      await page.keyboard.press("Escape");

      Object.assign(state, { host: "active", hostRole: "user", pay: "active" });
      await page.locator("#platform-retry").click();
      await expectProducts(["manager", "pay", "host"], "Manager, Pay, Host");
      const host = page.locator('.product-tile[data-product="host"]');
      const pay = page.locator('.product-tile[data-product="pay"]');
      const payOption = switcher.locator('[data-product-option="pay"]');
      assert.equal(await payOption.getAttribute("data-product-state"), "unavailable");
      assert.equal(await payOption.getAttribute("aria-disabled"), "true");
      assert.equal(await pay.getAttribute("data-state"), "unavailable");
      assert.equal(await pay.locator(".profile-plan-footer > button.product-open").isDisabled(), true);
      assert.equal(await pay.locator('a[href^="/dashboard/pay/"]').count(), 0);
      assert.equal(await pay.locator(".product-guidance").innerText(), language === "he"
        ? "סביבת העבודה הזו עדיין אינה זמינה באתר."
        : "This workspace is not available on the website yet.");
      const hostPath = "/dashboard/host/" + (language === "he" ? "?lang=he" : "");
      assert.equal(await host.locator(`a[href="${hostPath}"]`).count(), 1);
      if (hostHidden) assert.equal(await host.locator('a[href*="/automation/"], a[href*="/wifigate-host/"]').count(), 0);
      const expectedTotal = new Intl.NumberFormat(language === "he" ? "he-IL" : "en-GB", {
        style: "currency",
        currency: "USD",
      }).format(7.9);
      assert.equal(await page.locator("#profile-subscription-total").textContent(), expectedTotal);
      assert.equal(await page.locator(".profile-subscription-total").isVisible(), true);

      Object.assign(state, { host: "blocked", pay: "unavailable", manager: "mfa-required", verified: false });
      await page.locator("#platform-retry").click();
      await expectProducts(["manager"], "Manager");
      assert.equal(await manager.getAttribute("data-state"), "mfa-required");
      assert.equal(await switcher.locator('[data-product-option="manager"]').getAttribute("aria-disabled"), "true");
      assert.equal(await manager.locator(".profile-plan-footer button.product-open").isDisabled(), true);
      assert.equal(await manager.locator(".product-recovery button").isVisible(), true);
      assert.equal(await page.locator(".profile-subscription-total").isVisible(), true);
      assert.deepEqual(fixture.errors, []);
    });
  }
});

test("Factory-only profiles keep the keyboard-accessible Profile link without an empty product list", async (t) => {
  const { origin, browser } = await startSite(t);
  const fixture = await scenario(browser, {
    host: "no-plan", pay: "no-plan", manager: "no-plan",
    factoryAccess: true, enrolled: true, verified: true,
  });
  t.after(() => fixture.context.close());
  const { page } = fixture;
  await page.goto(origin + "/dashboard/");
  await waitForDashboardStartup(page);
  assert.equal(await page.locator("#profile-factory").isVisible(), true);
  await page.locator("#home-profile").click();
  assert.equal(await page.locator("#platform-account-panel").isVisible(), true);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#profile-subscriptions").isVisible(), false);
  assert.equal(await page.locator("#product-grid .product-tile").count(), 0);
  assert.equal(await page.locator(".dashboard-founder-tag").count(), 0);
  const switcher = page.locator("#product-switcher");
  const button = switcher.locator("#product-switcher-button");
  await button.press("Enter");
  assert.equal(await button.getAttribute("aria-expanded"), "true");
  assert.notEqual(await button.getAttribute("aria-haspopup"), "listbox");
  assert.equal(await button.getAttribute("aria-controls"), "product-switcher-popover");
  assert.equal(await switcher.locator('[role="listbox"], [role="option"]').count(), 0);
  const profile = switcher.getByRole("link", { name: "My profile", exact: true });
  assert.equal(await profile.isVisible(), true);
  assert.equal(await profile.getAttribute("href"), "/dashboard/");
  assert.equal(await profile.getAttribute("aria-current"), "page");
  assert.equal(await profile.evaluate((node) => node === document.activeElement), true);
  await page.keyboard.press("Escape");
  assert.equal(await button.getAttribute("aria-expanded"), "false");
  assert.equal(await button.evaluate((node) => node === document.activeElement), true);
  assert.deepEqual(fixture.errors, []);
});

test("profile and Manager identify the current page in both menus beside the brand", async (t) => {
  const { browser, origin } = await startSite(t);
  for (const [language, width] of [["he", 320], ["en", 1440]]) {
    await t.test(`${language} at ${width}px`, async (t) => {
      const { context, page, errors } = await scenario(browser, {
        host: "no-plan",
        manager: "active",
        managerRole: "admin",
        enrolled: true,
        verified: true,
        viewport: { width, height: 880 },
      });
      t.after(() => context.close());
      await context.route("**/api/v1/manager/**", (route) =>
        route.fulfill({
          json: {
            user: { name: "Fixture User", email: "fixture@example.test" },
            role: "admin",
            roles: ["admin"],
            organizations: [],
            account: null,
          },
        }),
      );
      page.setDefaultTimeout(8000);
      const query = language === "he" ? "?lang=he" : "";
      const profile = language === "he" ? "הפרופיל שלי" : "My profile";
      const current = language === "he" ? "אתם כאן" : "You are here";
      const header = page.locator(".platform-header");
      const checkHeader = () => header.evaluate((element) => {
        const brand = element.querySelector(".brand img").getBoundingClientRect();
        const button = element.querySelector("#product-switcher-button").getBoundingClientRect();
        const gap = document.documentElement.dir === "rtl" ? brand.left - button.right : button.left - brand.right;
        return gap >= 0 && gap <= 60 && Math.abs(brand.top + brand.height / 2 - button.top - button.height / 2) <= 2;
      });
      const currentMarker = page.locator(".product-switcher__current");
      await page.goto(origin + "/dashboard/" + query);
      await waitForDashboardStartup(page);
      const managerCard = page.locator('.product-tile[data-product="manager"]');
      const overview = await managerCard.locator(".profile-plan-overview").boundingBox();
      const pricing = await managerCard.locator(".profile-plan-pricing").boundingBox();
      assert.ok(overview && pricing);
      assert.ok(pricing.y >= overview.y + overview.height - 1, "The plan estimate follows its description");
      await page.locator("#product-switcher-button").click();
      assert.ok(await checkHeader(), "dashboard switcher is beside the logo");
      assert.equal(await currentMarker.count(), 1);
      assert.equal(await page.locator(".product-switcher__all[aria-current=page] .product-switcher__current").innerText(), current);
      await page.keyboard.press("Escape");
      await page.locator("#manager-profile-button").click();
      assert.equal(await page.locator(".dashboard-profile-location__label").innerText(), current);
      assert.equal(await page.locator(".dashboard-profile-location__value").innerText(), profile);
      await page.keyboard.press("Escape");
      await page.locator("#product-switcher-button").click();
      await page.locator('[data-product-option="manager"]').click();
      await page.waitForURL(origin + "/dashboard/manager/" + query);
      await waitForDashboardStartup(page);
      await page.locator("#product-switcher-button").click();
      assert.ok(await checkHeader(), "Manager switcher is beside the logo");
      assert.equal(await page.locator("#product-switcher-list [data-product-option]").count(), 1);
      assert.equal(await currentMarker.count(), 1);
      assert.equal(await page.locator("[data-product-option=manager][aria-selected=true] .product-switcher__current").innerText(), current);
      assert.equal(await page.locator(".product-switcher__all").getAttribute("href"), "/dashboard/" + query);
      await page.keyboard.press("Escape");
      await page.locator("#manager-profile-button").click();
      assert.equal(await page.locator(".dashboard-profile-location__label").innerText(), current);
      assert.equal(await page.locator(".dashboard-profile-location__value").innerText(), "WIFIGATE Manager");
      assert.deepEqual(errors, []);
    });
  }
});

test("product-only access does not give an account the Founder role", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"]) for (const product of ["host", "pay", "manager"]) {
    await t.test(`${language} ${product}`, async (t) => {
      const fixture = await scenario(browser, {
        platformRole: null,
        // A product administrator is still a regular WIFIGATE platform user.
        admin: false,
        managerRole: "user",
        host: "no-plan", pay: "no-plan", manager: "no-plan",
        [product]: "active", enrolled: true, verified: true,
        viewport: { width: language === "he" ? 390 : 1440, height: 1000 },
      });
      t.after(() => fixture.context.close());
      const page = fixture.page;
      await page.goto(origin + "/dashboard/" + (language === "he" ? "?lang=he" : ""));
      const details = page.locator("#profile-details");
      await page.locator("#home-profile").click();
      const accountRole = product === "pay"
        ? (language === "he" ? "ללא מנוי פעיל" : "No active subscription")
        : (language === "he" ? "משתמש" : "User");
      await details.getByText(accountRole, { exact: true }).waitFor();
      assert.equal(await details.getByText(language === "he" ? "מייסד" : "Founder", { exact: true }).count(), 0);
      assert.equal(await details.locator("dt").first().textContent(), language === "he" ? "תפקיד בחשבון" : "Account role");
      assert.equal(await details.getByText(accountRole, { exact: true }).getAttribute("dir"), "auto");
      const subscriptions = details.locator('div').filter({has:page.getByText(language === "he" ? "מוצרים" : "Products",{exact:true})});
      assert.equal(await subscriptions.locator('dd').innerText(), {host:'Host',pay:'Pay',manager:'Manager'}[product]);
      assert.deepEqual(await page.locator("#product-grid .product-tile").evaluateAll((cards) => cards.map((card) => card.dataset.product)), [product]);
      assert.equal(await page.locator(".platform-management-entry:visible").count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (process.env.DASHBOARD_PREVIEW_DIR) await page.screenshot({ path: `${process.env.DASHBOARD_PREVIEW_DIR}/account-role-${language}-${product}.png`, fullPage: true });
      assert.deepEqual(fixture.errors, []);
    });
  }
});

test("each dashboard offers localized language and account menus and opens the personal profile", async (t) => {
  const { origin, browser } = await startSite(t);
  async function reveal(page) {
    await page.waitForFunction(() => document.querySelector(
      "#dashboard-loading-progress, #manager-loading-progress, #host-loading-progress",
    )?.value === 4 || document.querySelector(".platform-shell")?.inert === false);
    await page.clock.fastForward(7000);
    await waitForDashboardStartup(page);
  }
  for (const language of ["he", "en"])
    for (const width of [320, 768, 1440]) {
      for (const product of ["manager", "host", ""])
        await t.test(
          `${language} ${width}px ${product || "profile"}`,
          async (t) => {
            const fixture = await scenario(browser, {
              admin: true,
              platformRole: "admin",
              enrolled: true,
              verified: true,
              manager: "active",
              pay: "active",
              productFinancials: {
                host: estimate([8000, 2000, 0, 0], [16,2,0,1]),
                manager: estimate([4940, 760, 0, 0], [26,4,0,2]),
                pay: {kind: "revenue", revenue: {currency: "ILS", amountCents: 12550}},
              },
              personalSummaries: {
                host: { gates: 7, dualControls: 2, groups: 3, organizations: 1 },
                manager: { gates: 11, dualControls: 4, groups: 5, organizations: 2 },
              },
              viewport: { width, height: 1000 },
              hasTouch: width === 320,
              userMetadata: {
                creationTime: "Mon, 15 Jan 2024 12:00:00 GMT",
                lastSignInTime: "invalid",
              },
            });
            t.after(() => fixture.context.close());
            const { page, context } = fixture;
            page.setDefaultTimeout(7000);
            await page.clock.install();
            await context.route("**/api/v1/manager/**", (route) =>
              route.fulfill({
                json: new URL(route.request().url()).pathname.endsWith("/me")
                  ? {
                      user: {
                        name: "Fixture User",
                        email: "fixture@example.test",
                      },
                      role: "admin",
                      roles: ["admin"],
                      organizations: [],
                      account: null,
                    }
                  : {
                      admins: 1,
                      users: 1,
                      organizationAdmins: 0,
                      organizations: 0,
                    },
              }),
            );
            const query = language === "he" ? "?lang=he" : "";
            await page.goto(
              origin + `/dashboard/${product ? product + "/" : ""}` + query,
            );
            await reveal(page);
            await page.locator("#product-switcher-button").waitFor();
            const reject = page.locator("[data-cookie-reject]");
            if (await reject.isVisible()) await reject.click();
            const header = page.locator(
              product === "host" ? ".host-topbar" : ".platform-header",
            );
            assert.equal(await header.locator("a.brand").isVisible(), true);
            const website = header.locator("a.dashboard-website-link");
            assert.equal(await website.count(),1);
            assert.equal(await website.getAttribute("aria-label"), language === "he" ? "אתר WIFIGATE" : "WIFIGATE Website");
            assert.equal(await website.getAttribute("href"),language === "he" ? "/he/" : "/");
            const websiteVisible = product !== "manager" || width > 550;
            assert.equal(await website.isVisible(), websiteVisible);
            const headerControls = [header.locator('.platform-language__button'), header.locator('.dashboard-profile-button')];
            if (websiteVisible) headerControls.push(website);
            if (!product) headerControls.push(header.locator(".role-guide-trigger"));
            const controlBoxes = await Promise.all(headerControls.map(control=>control.boundingBox()));
            assert.ok(controlBoxes.every(b => b && b.width >= 44 && b.height >= 44));
            for(let i=0;i<controlBoxes.length;i++)for(let j=i+1;j<controlBoxes.length;j++){
              const a=controlBoxes[i],b=controlBoxes[j];
              assert.ok(a.x+a.width<=b.x+1 || b.x+b.width<=a.x+1 || a.y+a.height<=b.y+1 || b.y+b.height<=a.y+1,'website, language and profile controls do not overlap');
            }
            if (!product) {
              const headerBox = await header.boundingBox();
              assert.equal(headerBox.height, width <= 740 ? 56 : 64);
              assert.ok(Math.abs(headerBox.width - await page.evaluate(() => document.documentElement.clientWidth)) <= 1);
              const switcher = header.locator("#product-switcher-button");
              await switcher.click();
              const switcherBox = await switcher.boundingBox();
              const menuBox = await page.locator(".product-switcher__popover").boundingBox();
              assert.ok(menuBox.x >= 0 && menuBox.x + menuBox.width <= width);
              assert.ok(menuBox.y >= switcherBox.y + switcherBox.height - 1);
              assert.ok(menuBox.x <= switcherBox.x && menuBox.x + menuBox.width >= switcherBox.x + switcherBox.width);
              await page.keyboard.press("Escape");
            }
            const flag = header.locator(".platform-language__button");
            if (product) {
              assert.equal(await flag.innerText(), "");
              assert.equal(await flag.locator("img").isVisible(), true);
              const flagButtonBox = await flag.boundingBox();
              const flagImageBox = await flag.locator("img").boundingBox();
              assert.ok(Math.abs(flagButtonBox.x + flagButtonBox.width / 2 - flagImageBox.x - flagImageBox.width / 2) < 1);
              assert.ok(Math.abs(flagButtonBox.y + flagButtonBox.height / 2 - flagImageBox.y - flagImageBox.height / 2) < 1);
            } else {
              assert.equal(await flag.locator(".home-language-name").isVisible(), width > 740);
              assert.equal(await flag.innerText(), width > 740 ? (language === "he" ? "עברית" : "English") : "");
              if (width <= 740) assert.notEqual(await flag.evaluate(el => getComputedStyle(el, "::before").maskImage), "none");
            }
            assert.match(
              await flag.getAttribute("aria-label"),
              language === "he" ? /עברית/ : /English/,
            );
            await flag.click();
            const languages = page.locator("#platform-language-options");
            await languages.waitFor();
            const other = languages.locator(
              `a[lang="${language === "he" ? "en" : "he"}"]`,
            );
            assert.equal(
              new URL(await other.getAttribute("href")).pathname,
              `/dashboard/${product ? product + "/" : ""}`,
            );
            await page.keyboard.press("Escape");
            const profile = header.locator(".dashboard-profile-button");
            if (!product) {
              assert.equal(await profile.locator('img[data-profile-illustration="neutral"]').isVisible(), true);
              assert.equal(await profile.locator(".home-account-name").textContent(), "Fixture User");
              assert.equal(await profile.locator(".home-account-name").isVisible(), width > 930);
            } else {
              assert.deepEqual(await profile.boundingBox().then(({ width, height }) => [width, height]), [44, 44]);
            }
            await profile.click();
            const panel = header.locator(".dashboard-profile-panel");
            const founder = language === "he" ? "מייסד" : "Founder";
            assert.equal(await header.locator(".dashboard-founder-tag").innerText(), language === "he" ? "מייסד מאומת" : "Verified Founder");
            const identity = panel.locator('.dashboard-profile-identity');
            assert.equal(await identity.locator('.dashboard-global-role').count(), 0);
            assert.equal(await panel.locator('.dashboard-profile-roles .dashboard-global-role').count(), 0);
            const avatarBox = await identity.locator('.platform-avatar').boundingBox();
            assert.equal(avatarBox.width, 56);
            assert.equal(avatarBox.height, 56);

            if (product === "host") {
              assert.deepEqual(await panel.locator(".dashboard-profile-product-card").evaluate(element => [...element.children].map(child => child.textContent)), ["WIFIGATE Host", founder]);
              assert.equal(await panel.locator(".dashboard-profile-product-card").evaluate(element => getComputedStyle(element).borderRadius), "12px");
            }

            assert.equal(
              await panel.locator(".dashboard-profile-eyebrow").count(),
              0,
            );
            assert.equal(
              await panel.getAttribute("aria-label"),
              language === "he" ? "הפרופיל שלי" : "My profile",
            );
            await panel
              .getByText("fixture@example.test", { exact: true })
              .waitFor();
            assert.equal(
              await panel.getByText("fixture@example.test", { exact: true })
                .evaluate((el) => getComputedStyle(el).textAlign),
              language === "he" ? "right" : "left",
            );
            if (product === "manager") {
              assert.equal(await panel.locator('.dashboard-profile-product-card, .manager-role-badge').count(),0);
            }
            assert.equal(
              await panel
                .locator("a.dashboard-profile-identity")
                .getAttribute("href"),
              "/dashboard/" + query,
            );
            assert.equal(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
              ),
              true,
            );
            if (process.env.DASHBOARD_PREVIEW_DIR)
              await page.screenshot({
                path: `${process.env.DASHBOARD_PREVIEW_DIR}/shared-header-${product || "profile"}-${language}-${width}.png`,
                fullPage: true,
              });
            if (product) {
              await Promise.all([
                page.waitForEvent("framenavigated", frame => frame === page.mainFrame()),
                panel.locator("a.dashboard-profile-identity").click(),
              ]);
              await page.waitForURL(origin + "/dashboard/" + query);
              await reveal(page);
            } else {
              await panel.locator("a.dashboard-profile-identity").click();
              await page.locator("#home-account[open]").waitFor();
            }
            if (product) await page.locator("#home-profile").click();
            await page.locator("#home-account[open]").getByRole("heading", {
              name: language === "he" ? "פרטים אישיים ואבטחה" : "Personal details and security",
              exact: true,
            }).waitFor();
            await page
              .locator("#platform-account-panel")
              .getByText("fixture@example.test", { exact: true })
              .waitFor();
            assert.equal(
              await page.locator("#profile-subscriptions .product-tile").count(),
              3,
            );
            const details = page.locator("#profile-details");
            assert.equal(await details.getByText(founder, { exact: true }).count(), 1);
            assert.equal(await details.getByText(language === "he" ? "משתמש" : "User", { exact: true }).count(), 0);
            const email = page.locator("#account-email");
            assert.deepEqual(
              await email.evaluate((el) => ({
                align: getComputedStyle(el).textAlign,
                direction: getComputedStyle(el).direction,
              })),
              { align: language === "he" ? "right" : "left", direction: "ltr" },
            );
            assert.match(await details.innerText(), /2024/);
            assert.match(
              await details.innerText(),
              language === "he" ? /לא זמין כעת/ : /Unavailable now/,
            );
            await page.keyboard.press("Escape");
            await page.locator("#home-costs").click();
            const subscriptions = page.locator("#profile-subscriptions");
            assert.equal(
              await subscriptions.getAttribute("data-billing-mode"),
              "preview",
            );
            assert.equal(
              await subscriptions.locator("[data-subscription]").count(),
              3,
            );
            for (const productId of ["host", "pay", "manager"]) {
              const card = subscriptions.locator(`[data-product="${productId}"]`);
              const detail = page.locator(`#home-billing [data-plan="${productId}"]`);
              assert.equal(await card.locator(".product-state").count(), 1);
              assert.equal(await detail.locator(".profile-product-role").count(), 1);
              assert.equal(await card.locator(".profile-product-billing").count(), 1);
              assert.deepEqual(
                await detail.locator("[data-personal-count]").allTextContents(),
                productId === "host" ? ["16", "2", "1"]
                  : productId === "manager" ? ["26", "4", "2"]
                  : [],
              );
              assert.equal(await detail.locator('[data-personal-count="groups"]').count(), 0);
              if (productId !== "pay") {
                assert.equal(await detail.locator('.info-tip__button').count(), 3);
                const icons = await detail.locator('.info-tip__button').evaluateAll(buttons => buttons.map(button => ({x:button.getBoundingClientRect().x, center:button.getBoundingClientRect().y + button.getBoundingClientRect().height / 2, rowCenter:button.closest('tr').getBoundingClientRect().y + button.closest('tr').getBoundingClientRect().height / 2})));
                for (const icon of icons) {
                  assert.ok(Math.abs(icon.x - icons[0].x) < 0.5);
                  assert.ok(Math.abs(icon.center - icon.rowCenter) < 1);
                }
                assert.equal(await detail.locator('thead th').count(), 4);
                assert.equal(await detail.locator('h3 .info-tip').count(), 0);
                for (const key of ['gates', 'dualControls', 'organizations']) {
                  const tip = detail.locator(`[data-cost-info="${key}"]`);
                  const info = tip.locator('button');
                  assert.equal(await info.locator('svg').count(), 1);
                  assert.equal(await info.innerText(), '');
                  if (width === 320) await info.tap();
                  else await info.click();
                  assert.equal(await info.getAttribute('aria-expanded'), 'true');
                  const bubble = tip.locator('[role="tooltip"]');
                  assert.equal(await bubble.isVisible(), true);
                  const rate = language === 'he' ? /פטורים מדמי מנוי/ : /no subscription fees/;
                  assert.match(await bubble.innerText(), rate);
                  const box = await bubble.boundingBox();
                  assert.ok(box.x >= 0 && box.x + box.width <= width);
                  if (process.env.DASHBOARD_PREVIEW_DIR && !product && key === 'dualControls') await page.screenshot({path:`${process.env.DASHBOARD_PREVIEW_DIR}/row-tooltip-${productId}-${language}-${width}.png`});
                  if (width === 320) {
                    await detail.locator('h3').tap();
                    assert.equal(await bubble.isVisible(), false);
                    await info.tap();
                    assert.equal(await bubble.isVisible(), true);
                  }
                  await page.keyboard.press('Escape');
                  assert.equal(await bubble.isVisible(), false);
                }
              }
              const actionCount = productId === "host" && isPageHidden("wifigate-host") ? 2 : 3;
              const disabledCount = productId === "pay" ? 1 : 0;
              const actions = card.locator("a, .product-open").or(detail.locator(".product-actions > *"));
              assert.equal(await actions.count(), actionCount);
              assert.equal(await card.locator(".product-actions > button:disabled").count(), disabledCount);
              assert.equal(await detail.locator("[data-personal-cost]").count(), productId === "pay" ? 0 : 3);
              const launch = ".profile-plan-footer > :only-child";
              assert.equal(await card.locator(launch).textContent(), language === "he" ? "פתיחה" : "Open");
            }
            assert.equal(await subscriptions.locator('[data-subscription-value="status"]').count(), 0);
            const free = language === "he" ? "ללא עלות · מייסד" : "Free · Founder";
            assert.equal(await subscriptions.locator('[data-product="host"] [data-subscription-value="monthly"]').innerText(), free);
            assert.equal(await subscriptions.locator('[data-product="manager"] [data-subscription-value="monthly"]').innerText(), free);
            assert.equal(await subscriptions.locator('[data-product="pay"] [data-subscription-value="monthly"]').count(), 0);
            assert.match(await subscriptions.locator('[data-subscription-value="revenue"]').innerText(), /125\.50/);
            assert.match(await page.locator('#profile-subscription-total').innerText(), /0\.00/);
            await page.mouse.move(0, 0);
            await page.keyboard.press("Escape");
            if (process.env.DASHBOARD_PREVIEW_DIR)
              await page.screenshot({
                path: `${process.env.DASHBOARD_PREVIEW_DIR}/profile-subscriptions-${language}-${width}.png`,
                fullPage: true,
              });
            assert.deepEqual(fixture.errors, []);
          },
        );
    }
});


test("Founders see Manager, Pay and Host in order on phones, tablets and desktop", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const language of ["he", "en"]) for (const width of [320, 768, 1440]) {
    await t.test(`${language} ${width}px`, async (t) => {
      const hostState = width === 768 ? "no-plan" : "active";
      const fixture = await scenario(browser, {
        admin: true, platformRole: "admin", enrolled: true, verified: true,
        host: hostState, manager: "active", pay: "active",
        viewport: { width, height: 1000 },
      });
      t.after(() => fixture.context.close());
      const { page } = fixture;
      const query = language === "he" ? "?lang=he" : "";
      await page.goto(origin + "/dashboard/" + query);
      await waitForDashboardStartup(page);
      const cards = page.locator("#profile-subscriptions .product-tile");
      assert.deepEqual(await cards.evaluateAll((nodes) => nodes.map((node) => node.dataset.product)), ["manager", "pay", "host"]);
      for (const [index, title] of ["WIFIGATE Manager", "WIFIGATE Pay", "WIFIGATE Host"].entries()) {
        const card = cards.nth(index);
        assert.equal(await card.getByRole("heading", { name: title, exact: true }).isVisible(), true);
        assert.ok(await card.locator(".home-illustration").isVisible());
        assert.equal(await card.locator(".home-picture .product-state").isVisible(), true);
        assert.equal(await card.evaluate((el) => el.scrollWidth <= el.clientWidth), true);
      }
      assert.equal(await page.locator(".dashboard-founder-tag").isVisible(), true);
      const access = page.locator("#profile-details > div").filter({
        has: page.getByText(language === "he" ? "מוצרים" : "Products", { exact: true }),
      });
      assert.equal(await access.locator("dd").innerText(), "Manager, Pay, Host");
      const pay = cards.nth(1);
      const host = cards.nth(2);
      assert.equal(await pay.getAttribute("data-state"), "unavailable");
      assert.equal(await pay.locator(".profile-plan-footer > button.product-open").isDisabled(), true);
      assert.equal(await pay.locator('a[href^="/dashboard/pay/"]').count(), 0);
      const switcher = page.locator("#product-switcher");
      const button = switcher.locator("#product-switcher-button");
      await button.press("ArrowDown");
      assert.equal(await button.getAttribute("aria-expanded"), "true");
      const optionList = switcher.getByRole("listbox");
      assert.deepEqual(await optionList.getByRole("option").evaluateAll(
        (options) => options.map((option) => option.dataset.productOption),
      ), ["manager", "pay", "host"]);
      assert.equal(await optionList.getAttribute("aria-activedescendant"), "product-option-manager");
      await page.keyboard.press("ArrowDown");
      const payOption = optionList.locator('[data-product-option="pay"]');
      assert.equal(await optionList.getAttribute("aria-activedescendant"), "product-option-pay");
      assert.equal(await payOption.getAttribute("data-product-state"), "unavailable");
      assert.equal(await payOption.getAttribute("aria-disabled"), "true");
      assert.equal(await payOption.getByRole("tooltip").innerText(), language === "he"
        ? "סביבת העבודה הזו עדיין אינה זמינה באתר."
        : "This workspace is not available on the website yet.");
      await page.keyboard.press("Enter");
      assert.equal(page.url(), origin + "/dashboard/" + query);
      assert.equal(await button.getAttribute("aria-expanded"), "true");
      assert.equal(await optionList.getAttribute("aria-activedescendant"), "product-option-pay");
      await page.keyboard.press("Escape");
      assert.equal(await button.evaluate((node) => node === document.activeElement), true);
      assert.equal(await host.getAttribute("data-state"), hostState);
      if (hostState === "active") {
        assert.equal(await host.locator(`.profile-plan-footer > a[href="/dashboard/host/${query}"]`).count(), 1);
      } else {
        assert.equal(await host.locator(".profile-plan-footer > button.product-open").isDisabled(), true);
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (process.env.DASHBOARD_PREVIEW_DIR) {
        await page.screenshot({ path: `${process.env.DASHBOARD_PREVIEW_DIR}/modern-products-${language}-${width}.png`, fullPage: true });
      }
      assert.deepEqual(fixture.errors, []);
    });
  }
});
