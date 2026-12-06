import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const origin = process.env.SITE_URL || "http://127.0.0.1:8000";
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge", headless: true });
try {
  for (const [path, locale, edge] of [["/shop/", "en", "right"], ["/he/shop/", "he", "left"]]) {
    const context = await browser.newContext({ viewport: { width: 412, height: 800 } });
    const page = await context.newPage();
    page.on("pageerror", (error) => console.error(`${locale} page error:`, error.message));
    await page.goto(origin + path, { waitUntil: "networkidle" });
    assert.equal(await page.locator("html").getAttribute("lang"), locale);
    assert.equal(await page.locator(".site-cart__checkout").isDisabled(), true, "An empty cart cannot continue");
    assert.equal(await page.locator(".site-cart__count").isHidden(), true);
    await page.locator(".nav__toggle").click();
    assert.equal(await page.locator(".nav__links-wrapper").getAttribute("class").then((value) => value.includes("is-open")), true);
    await page.locator(".site-cart__trigger").click();
    assert.equal(await page.locator(".nav__links-wrapper").getAttribute("class").then((value) => value.includes("is-open")), false);
    const position = await page.locator(".site-cart__drawer").boundingBox();
    assert.ok(position);
    assert.ok(edge === "right" ? position.x + position.width >= 411 : position.x <= 1, `${locale}: drawer opens on ${edge}`);
    await page.keyboard.press("Escape");
    // Add from the shop buttons: a controller twice and a subscription twice (subscriptions stay at one).
    for (const id of ["wifigate-building", "wifigate-building", "wifigate-manager", "wifigate-manager"]) {
      await page.locator(`[data-shop-cart='${id}']`).click();
      await page.keyboard.press("Escape");
    }
    assert.equal(await page.locator(".site-cart__count").textContent(), "3");
    const cookie = (await context.cookies()).find(({ name }) => name === "wifigate_cart");
    assert.equal(decodeURIComponent(cookie.value), "wifigate-building:2,wifigate-manager:1", "The cart lives in its own cookie");
    assert.equal(cookie.path, "/");
    assert.equal(cookie.sameSite, "Lax");
    assert.ok(cookie.expires > Date.now() / 1000 + 29 * 24 * 3600, "The cart cookie lasts 30 days");
    assert.equal(await page.evaluate(() => localStorage.getItem("wifigate-cart-v1")), null, "Nothing is kept in local storage");
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator(".site-cart__count").textContent(), "3", "The cart survives a reload");
    await page.locator(".site-cart__trigger").click();
    assert.equal(await page.locator(".site-cart__item").count(), 2);
    assert.equal(await page.locator(".site-cart__item[data-product='wifigate-manager'] .site-cart__quantity").count(), 0, "A subscription has no quantity");
    await page.locator(".site-cart__item[data-product='wifigate-building'] .site-cart__quantity button").last().click();
    assert.equal(await page.locator(".site-cart__count").textContent(), "4");
    await page.locator(".site-cart__item[data-product='wifigate-manager'] .site-cart__remove").click();
    assert.equal(await page.locator(".site-cart__count").textContent(), "3");
    assert.doesNotMatch(await page.locator(".site-cart__drawer").innerText(), /[$€₪£]\s*\d|\d\s*[$€₪£]/, "No unverified price is shown");
    // A tampered cookie keeps only known products within their limits; the retired "wifigate" id is unknown.
    await context.addCookies([{ name: "wifigate_cart", value: encodeURIComponent("wifigate:3,wifigate-building:999,unknown:3,wifigate-manager:4"), url: origin }]);
    await page.reload({ waitUntil: "networkidle" });
    assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-building", quantity: 50 }, { productId: "wifigate-manager", quantity: 1 }]);
    await page.evaluate(() => { window.__opened = []; window.open = (url, target, features) => { window.__opened.push({ url, target, features }); return null; }; });
    await page.locator(".site-cart__trigger").click();
    assert.equal(await page.locator(".site-cart__checkout").textContent(), locale === "he" ? "אשמח לשמוע פרטים ב־WhatsApp" : "I'd like to hear more on WhatsApp");
    assert.equal(await page.locator(".site-cart__item[data-product='wifigate-manager'] .site-cart__tile").textContent(), "", "Subscriptions show only the WIFIGATE logo");
    assert.match(await page.locator(".site-cart__item[data-product='wifigate-manager'] .site-cart__tile img").getAttribute("src"), /wifigate-stacked-logo\.webp$/);
    await page.locator(".site-cart__checkout").click();
    const [opened] = await page.evaluate(() => window.__opened);
    const whatsapp = new URL(opened.url);
    assert.equal(whatsapp.origin + whatsapp.pathname, "https://wa.me/972553092029", "The cart goes to the WIFIGATE WhatsApp Business number");
    assert.equal(opened.target, "_blank");
    assert.deepEqual(whatsapp.searchParams.get("text").split("\n"), locale === "he"
      ? ["שלום WIFIGATE, אשמח לשמוע פרטים על:", "• WIFIGATE Building × 50 יח׳", "• WIFIGATE Manager (מנוי)"]
      : ["Hi WIFIGATE, I'd like to hear more about:", "• WIFIGATE Building × 50 units", "• WIFIGATE Manager (Subscription)"]);
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.WIFIGATE_CART.clear());
    assert.equal(await page.locator(".site-cart__count").isHidden(), true);
    assert.equal((await context.cookies()).some(({ name }) => name === "wifigate_cart"), false, "Emptying the cart removes its cookie");
    await context.close();
  }
  console.log("Shop cart: English/Hebrew drawer, shop buttons, cookie persistence and limits, quantity, removal, empty state and WhatsApp details message verified.");
} finally {
  await browser.close();
}
