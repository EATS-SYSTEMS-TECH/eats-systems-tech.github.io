import { soldOutProducts } from "./shop-catalog-fixture.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { isPageHidden } from "../js/hidden-pages.js";
import { SHOP_PRODUCTS } from "./shop-pages.mjs";
import { USE_CASE_MENU } from "./site-navigation.mjs";

const origin = process.env.SITE_URL || "http://127.0.0.1:8000";
const businessProducts = [
  ["WIFIGATE Manager", "wifigate-manager"],
  ["WIFIGATE Host", "wifigate-host"],
].filter(([, key]) => !isPageHidden(key));
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge", headless: true });
try {
  for (const [path, width] of [["/", 940], ["/", 360], ["/he/", 412], ["/he/", 360], ["/shop/", 940], ["/he/shop/", 412], ["/electric-gates/", 940], ["/electric-gates/", 360], ["/he/electric-gates/", 412], ["/privacy-policy/", 940]]) {
    const localePrefix = path.startsWith("/he/") ? "/he" : "";
    const isUseCasePage = USE_CASE_MENU.some((key) => path === `${localePrefix}/${key}/`);
    const context = await browser.newContext({ viewport: { width, height: 700 } });
    const page = await context.newPage();
    await page.goto(origin + path, { waitUntil: "domcontentloaded" });
    if (path === "/" && width === 360) {
      const hero = await page.evaluate(() => ({
        headlineSize: parseFloat(getComputedStyle(document.querySelector(".hero__title")).fontSize),
        copySize: parseFloat(getComputedStyle(document.querySelector(".hero__subtitle")).fontSize),
        buttonColor: getComputedStyle(document.querySelector(".hero__btn-primary")).backgroundColor,
      }));
      assert.ok(hero.headlineSize > hero.copySize * 1.5, "The slogan stands out from the smaller product explanation");
      assert.equal(hero.buttonColor, "rgb(20, 107, 255)", "How it works uses brand blue");
    }
    if (path.endsWith("/shop/")) {
      const shop = await page.evaluate(() => {
        const main = document.querySelector(".shop-main");
        return {
          headingText: main.querySelector("h1").textContent.trim(),
          cards: [...main.querySelectorAll(".shop-product-card")].map((card) => ({
            id: card.dataset.product,
            available: Boolean(card.querySelector("button[data-shop-cart]:enabled:not([hidden])")),
            soldOut: Boolean(card.querySelector(".shop-sold-out:not([hidden])")),
          })),
          stock: main.querySelectorAll(".shop-stock, .shop-waitlist").length,
        };
      });
      assert.ok(shop.headingText, "Shop has a clear catalog heading");
      assert.deepEqual(shop.cards, SHOP_PRODUCTS.map(({ id }) => ({
        id,
        available: !soldOutProducts.has(id),
        soldOut: soldOutProducts.has(id),
      })), `${path}: the catalog offers each in-stock line and shows L models and Roller shutter S and M as sold out`);
      assert.equal(shop.stock, 0, "No waitlist labels: orders go to WhatsApp");
    }
    const header = await page.evaluate(() => {
      const nav = document.querySelector(".site-header");
      return {
        background: getComputedStyle(nav).backgroundColor,
        logoFilter: getComputedStyle(nav.querySelector(".nav__logo")).filter,
        cartColor: getComputedStyle(nav.querySelector(".site-cart__trigger")).color,
      };
    });
    assert.equal(header.background, "rgb(255, 255, 255)", `${path}: header stays white`);
    assert.equal(header.logoFilter, "none", `${path}: logo stays dark`);
    assert.equal(header.cartColor, "rgb(10, 10, 10)", `${path}: cart stays visible`);
    await page.locator(".nav__toggle").click();
    await page.waitForFunction(() => getComputedStyle(document.querySelector(".nav__links-wrapper")).opacity === "1");
    await page.mouse.move(0, 699);
    const menu = page.locator(".nav__links-wrapper");
    const result = await page.evaluate(() => {
      const menu = document.querySelector(".nav__links-wrapper");
      const links = [...menu.querySelectorAll(".nav__link")];
      const rect = (element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      return {
        menu: rect(menu),
        background: getComputedStyle(menu).backgroundColor,
        contactBackground: getComputedStyle(links.at(-1)).backgroundColor,
        contactColor: getComputedStyle(links.at(-1)).color,
        links: links.map((link) => ({
          text: link.textContent.trim(),
          box: rect(link),
          color: getComputedStyle(link).color,
          group: link.closest("[data-nav-group]")?.dataset.navGroup,
        })),
      };
    });
    assert.equal(result.links.length, 6);
    assert.equal(result.background, "rgb(255, 255, 255)", `${path}: collapsed menu matches the white homepage menu`);
    assert.equal(result.contactBackground, "rgb(10, 10, 10)", `${path}: contact button is black at rest`);
    assert.equal(result.contactColor, "rgb(255, 255, 255)", `${path}: contact button text stays readable`);
    assert.ok(result.menu.height < 400, `${path}: menu is compact`);
    for (const link of result.links.slice(0, -1)) {
      const expectedColor = isUseCasePage && link.group === "solutions" ? "rgb(11, 99, 255)" : "rgb(36, 36, 36)";
      assert.equal(link.color, expectedColor, `${path}: ${link.text} uses its navigation color`);
    }
    result.links.forEach((link) => assert.ok(link.box.y >= result.menu.y && link.box.y + link.box.height <= result.menu.y + result.menu.height, `${path}: ${link.text} remains inside menu`));

    const cases = menu.locator('[data-nav-group="solutions"]');
    const business = menu.locator('[data-nav-group="automation"]');
    const caseToggle = cases.locator(".nav__group-toggle");
    const businessToggle = business.locator(".nav__group-toggle");
    const caseLinks = cases.locator(".nav__sublink");
    const businessLinks = business.locator(".nav__sublink");
    assert.equal(await caseToggle.getAttribute("aria-expanded"), "false", `${path}: Use cases starts closed`);
    assert.equal(await businessToggle.getAttribute("aria-expanded"), "false", `${path}: For Business starts closed`);

    await caseToggle.click();
    await caseLinks.first().waitFor({ state: "visible" });
    assert.deepEqual(await caseLinks.evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
      USE_CASE_MENU.map((key) => `${localePrefix}/${key}/`), `${path}: Use cases links to its localized pages`);
    assert.deepEqual(await cases.locator('.nav__sublink[aria-current="page"]').evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
      isUseCasePage ? [path] : [], `${path}: Use cases marks the current page`);
    await businessToggle.click();
    assert.equal(await caseToggle.getAttribute("aria-expanded"), "false", `${path}: For Business closes Use cases`);
    await caseLinks.first().waitFor({ state: "hidden" });
    await businessLinks.first().waitFor({ state: "visible" });
    assert.deepEqual(await businessLinks.evaluateAll((links) => links.map((link) => [link.textContent.trim(), link.getAttribute("href")])),
      businessProducts.map(([name, key]) => [name, `${localePrefix}/${key}/`]), `${path}: For Business lists its visible products`);
    const visibleMenu = await menu.boundingBox();
    for (const link of await businessLinks.all()) {
      const box = await link.boundingBox();
      assert.ok(box && box.y >= visibleMenu.y && box.y + box.height <= visibleMenu.y + visibleMenu.height,
        `${path}: ${await link.innerText()} remains inside the open menu`);
    }
    await businessToggle.click();
    await businessLinks.first().waitFor({ state: "hidden" });

    if (path === "/" && width === 940) {
      await cases.locator(".nav__group-link").click();
      await page.waitForFunction(() => location.hash === "#use-cases");
      const scrolledHeader = await page.locator(".site-header").evaluate((element) => getComputedStyle(element).backgroundColor);
      assert.equal(scrolledHeader, "rgb(255, 255, 255)", "Use cases navigation keeps the header white");
    }
    await context.close();
  }
} finally {
  await browser.close();
}
console.log("Shared white header, mobile menu, homepage slogan, Shop styling, and primary CTA verified.");
