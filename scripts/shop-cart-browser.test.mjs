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
    // Without the shop API (not deployed here) checkout is the plain WhatsApp
    // link: no blank tab, no order request.
    const shopRequests = [];
    page.on("request", (request) => { if (request.method() === "POST" && new URL(request.url()).pathname === "/api/v1/shop/orders") shopRequests.push(request.method()); });
    const captureOpen = () => page.evaluate(() => { window.__opened = []; window.open = (url, target, features) => { window.__opened.push({ url, target, features }); return null; }; });
    await captureOpen();
    await page.locator(".site-cart__trigger").click();
    assert.equal(await page.locator(".site-cart__checkout").textContent(), locale === "he" ? "אשמח לשמוע פרטים ב־WhatsApp" : "I'd like to hear more on WhatsApp");
    assert.equal(await page.locator(".site-cart__item[data-product='wifigate-manager'] .site-cart__tile").textContent(), "", "Subscriptions show only the WIFIGATE logo");
    assert.match(await page.locator(".site-cart__item[data-product='wifigate-manager'] .site-cart__tile img").getAttribute("src"), /wifigate-stacked-logo\.webp$/);
    await page.locator(".site-cart__checkout").click();
    await page.waitForFunction(() => window.__opened.length === 1);
    await page.waitForTimeout(200);
    const [opened, ...extra] = await page.evaluate(() => window.__opened);
    assert.deepEqual(extra, [], "Only the WhatsApp tab opens");
    const whatsapp = new URL(opened.url);
    assert.equal(whatsapp.origin + whatsapp.pathname, "https://wa.me/972553092029", "The cart goes to the WIFIGATE WhatsApp Business number");
    assert.deepEqual([opened.target, opened.features], ["_blank", "noopener"]);
    assert.deepEqual(shopRequests, [], "No order request without the shop API");
    assert.equal(await page.evaluate(() => typeof window.firebase === "undefined" && !performance.getEntriesByType("resource").some(({ name }) => /firebasejs|recaptcha/.test(name))), true, "Firebase and App Check are not loaded");
    assert.deepEqual(whatsapp.searchParams.get("text").split("\n"), locale === "he"
      ? ["שלום WIFIGATE, אשמח לשמוע פרטים על:", "• WIFIGATE Building M × 50 יח׳", "• WIFIGATE Manager (מנוי)"]
      : ["Hi WIFIGATE, I'd like to hear more about:", "• WIFIGATE Building M × 50 units", "• WIFIGATE Manager (Subscription)"],
      "Without a recorded order (no API here) the message has no order number");
    assert.equal(await page.locator(".site-cart__count").textContent(), "51", "An unrecorded order keeps the cart");
    // Once the API answers (here with an unconfigured inventory) checkout opens
    // a blank tab within the click, records the order and names its number.
    await page.route("**/api/v1/shop/**", (route) => {
      const request = route.request();
      const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST" };
      if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
      if (request.method() === "GET") return route.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ configured: false }) });
      const { orderId, items } = request.postDataJSON();
      return route.fulfill({ status: 201, headers: cors, contentType: "application/json", body: JSON.stringify({ order: { id: orderId, status: "new", items, stockTracked: false, createdAt: "2026-12-18T10:00:00.000Z" } }) });
    });
    await page.reload({ waitUntil: "networkidle" });
    await captureOpen();
    await page.locator(".site-cart__trigger").click();
    await page.locator(".site-cart__checkout").click();
    await page.waitForFunction(() => window.__opened.length === 2);
    const [blank, sent] = await page.evaluate(() => window.__opened);
    assert.deepEqual([blank.url, blank.target], ["", "_blank"], "The tab opens within the click, before the order request");
    assert.equal(sent.target, "_blank");
    assert.deepEqual(shopRequests, ["POST"], "An unconfigured inventory still records the order");
    const recorded = new URL(sent.url).searchParams.get("text").split("\n");
    assert.match(recorded.at(-1), locale === "he" ? /^מספר הזמנה: S[0-9A-HJKMNP-TV-Z]{11}$/ : /^Order number: S[0-9A-HJKMNP-TV-Z]{11}$/);
    await page.waitForFunction(() => window.WIFIGATE_CART.getItems().length === 0);
    await page.unroute("**/api/v1/shop/**");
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
