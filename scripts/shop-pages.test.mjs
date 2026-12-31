import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import * as cheerio from "cheerio";
import { SITE_LANGUAGES } from "./site-languages.mjs";
import { shopCoverLabels } from "./shop-cover-labels.mjs";
import { getShopPageContent, SHOP_PRODUCTS, RETIRED_SHOP_PAGES } from "./shop-pages.mjs";
import { isPageHidden } from "../js/hidden-pages.js";
import { cartProduct, hasRfVariant, normalizeCart, readCart } from "../js/cart-cookie.js";
import { ORDER_COPY } from "../js/shop-order-copy.js";
import { shippingCopy } from "../js/shop-shipping-copy.js";
import { privacy } from "./legal/privacy-content.mjs";
import { defaultCurrency } from "../js/shop-money.js";
import { currencyCopy } from "../js/shop-currency-copy.js";
import { added, buildings, catalogPrice, families, future, mainLines, offline, products, retiredShutters, shutter, soldOutProducts } from "./shop-catalog-fixture.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const origin = "https://wifigate.io";
const [shopStylesheet, coverStylesheet, catalogScript] = await Promise.all(["css/shop.css", "css/shop-catalog-covers.css", "js/shop-page.js"].map(async (file) => {
  const source = await readFile(path.join(root, file), "utf8");
  const version = createHash("sha256").update(source.replace(/\r\n/g, "\n")).digest("hex").slice(0, 12);
  return "/" + file + "?v=" + version;
}));
const controllers = products.filter((product) => !families.shutters.includes(product));
const names = { "wifigate-private-home": "WIFIGATE Private home", "wifigate-stay": "WIFIGATE Stay",
  "wifigate-building-small": "WIFIGATE Building S", "wifigate-building": "WIFIGATE Building M", "wifigate-building-large": "WIFIGATE Building L",
  "wifigate-sensitive-area-small": "WIFIGATE Sensitive area S", "wifigate-sensitive-area": "WIFIGATE Sensitive area M", "wifigate-sensitive-area-large": "WIFIGATE Sensitive area L",
  "wifigate-work-small": "WIFIGATE Work S", "wifigate-work": "WIFIGATE Work M", "wifigate-work-large": "WIFIGATE Work L",
  "wifigate-all-small": "WIFIGATE ALL S", "wifigate-999": "WIFIGATE ALL M", "wifigate-all-large": "WIFIGATE ALL L",
  "wifigate-roller-shutter": "WIFIGATE Roller shutter" };
// The public line mark is the current code of the shared product line contract
// (product_lines_v1.json); the legacy codes BU, WO, SA and WG never appear.
const codes = { "wifigate-private-home": "PH", "wifigate-stay": "ST",
  "wifigate-building-small": "BS", "wifigate-building": "BM", "wifigate-building-large": "BL",
  "wifigate-sensitive-area-small": "SS", "wifigate-sensitive-area": "SM", "wifigate-sensitive-area-large": "SL",
  "wifigate-work-small": "WS", "wifigate-work": "WM", "wifigate-work-large": "WL",
  "wifigate-all-small": "AS", "wifigate-999": "AM", "wifigate-all-large": "AL",
  "wifigate-roller-shutter": "RS" };
// User caps in catalog order, as maxUsers in product_lines_v1.json.
const userCapacities = [20, 30, 500, 1000, 5000, 500, 1000, 5000, 500, 1000, 5000, 500, 1000, 5000, 500];
const galleryIllustrations = [
  "audience/host-guesthouses.svg", "audience/host-rentals.svg",
  "audience/shop-building-small.svg", "audience/manager-residential.svg", "audience/host-hotels.svg",
  "highlight-flow/default.svg", "highlight-flow/default.svg", "highlight-flow/default.svg",
  "audience/manager-offices.svg", "audience/manager-offices.svg", "audience/manager-offices.svg",
  "highlight-flow/gate.svg", "highlight-flow/gate.svg", "highlight-flow/gate.svg",
  "highlight-flow/shutter.svg",
];
const hostHidden = isPageHidden("wifigate-host");
const subscriptions = hostHidden ? ["wifigate-manager"] : ["wifigate-manager", "wifigate-host"];
const routes = [null, ...products];
const hrefLang = (locale) => locale === "fil" ? "tl" : locale;
const routePath = (locale, product = null) => {
  const slug = product === "wifigate-999" ? "wifigate-all" : product;
  return `${locale === "en" ? "" : `/${locale.toLowerCase()}`}/shop/${slug ? `${slug}/` : ""}`;
};
const detailPhotoPaths = (product) => families.shutters.includes(product)
  ? ["/assets/img/shop/wifigate-roller-shutter-with-app.webp", "/assets/img/shop/wifigate-roller-shutter.webp"]
  : ["/assets/img/wifigate-product-v3.webp", "/assets/img/shop/wifigate-enclosure.webp"];
const factCount = (product) => families.all.includes(product) ? 2 : 3;
const hebrewLocationHeadlines = {
  "wifigate-private-home": "לבית הפרטי, לחצר, לגינה או לחניה הפרטית.",
  "wifigate-building-small": "לבתים משותפים קטנים, לדלת הכניסה או לשער החניה.",
  "wifigate-building": "לבנייני מגורים בינוניים, לדלת הלובי או לחניון המשותף.",
  "wifigate-building-large": "לבניינים גדולים, למגדלי מגורים או למתחמים.",
  "wifigate-sensitive-area": "למתקנים רגישים או אזורים עם דרישות אבטחה מוגברות.",
  "wifigate-work": "למשרדים, לכניסות לעסקים או לחניוני עובדים.",
  "wifigate-stay": "לצימרים, לדירות נופש או לבתי הארחה.",
  "wifigate-roller-shutter": "לתריסי גלילה בחנויות, במחסנים או בבתי מלאכה.",
};
// Removed claims: the enclosure is not rated IP67 and the shutter is not operated by fingerprint.
const REMOVED_CLAIMS = /IP67|fingerprint|טביעת אצבע/i;

test("all seven models for board 16.1 are sold out by default, have no remote variant and stay saved until live stock drops them", () => {
  for (const productId of future) {
    assert.equal(cartProduct(productId).futureHardware, "16.1");
    assert.equal(cartProduct(productId).soldOut, true);
    assert.equal(hasRfVariant(productId), false);
    // Without live data a saved Large model stays in the cookie (shown sold out).
    assert.deepEqual(normalizeCart([{ productId, quantity: 2 }]), [{ productId, quantity: 2 }]);
    assert.deepEqual(readCart(`wifigate_cart=${productId}:1,${productId}-rf:2`), [{ productId, quantity: 1 }]);
    // The cart drops it only when live stock (js/shop-stock.js) says sold out.
    const drop = (product) => product.id === productId;
    assert.deepEqual(normalizeCart([{ productId, quantity: 1 }], { drop }), []);
    assert.deepEqual(readCart(`wifigate_cart=${productId}:3`, { drop }), []);
  }
  for (const id of products) assert.equal(cartProduct(id).name, names[id]);
});

test("The general-use controller shows its confirmed capacity and the ordinary optional plans", () => {
  for (const [locale, limits] of [["en", ["For general use", "20 admins", "1,000 users"]], ["he", ["לשימוש כללי", "20 מנהלים", "1,000 משתמשים"]]]) {
    const $ = cheerio.load(getShopPageContent(locale, "wifigate-999").main);
    assert.equal($("h1").text(), names["wifigate-999"]);
    assert.deepEqual($(".shop-product-info__limits span").map((_, item) => $(item).text()).get(), limits);
    assert.deepEqual($("input[name='shop-plan']").map((_, item) => $(item).attr("value")).get(), ["", ...subscriptions]);
    assert.equal($(".shop-product-info__note").length, 0);
    assert.match($(".shop-product-accordions").text(), /16 MB.*16\.0.*16\.1/);
  }
});

test("The general-use controller retains its scope and shares the Hebrew layout in English", () => {
  const versions = [
    ["en", "For general use", "All WIFIGATE capabilities in one controller.", "Except for capabilities specific to WIFIGATE Sensitive area."],
    ["he", "לשימוש כללי", "כל יכולות WIFIGATE בבקר אחד.", "למעט היכולות הייחודיות ל־WIFIGATE Sensitive area."],
  ];
  for (const [locale, usage, summary, exception] of versions) {
    const catalog = cheerio.load(getShopPageContent(locale).main);
    const detail = cheerio.load(getShopPageContent(locale, "wifigate-999").main);
    const card = catalog('.shop-product-card[data-product="wifigate-999"]');
    assert.equal(card.find(".shop-product-card__description--usage + .shop-product-card__facts").prev().text(), usage);
    assert.equal(card.find(".shop-product-card__category, .shop-all-in-one-summary, .shop-product-card__facts.shop-checklist").length, 0);
    if (locale === "he") {
      assert.deepEqual(card.find(".shop-product-card__facts > span").map((_, item) => catalog(item).text()).get(), ["20 מנהלים", "1,000 משתמשים"]);
    }
    assert.equal(detail(".shop-product-info__category, .shop-product-info__headline").length, 0);
    assert.equal(detail(".shop-all-in-one-summary").text(), summary);
    const note = detail(".shop-product-info__description + .shop-all-in-one-exception");
    assert.equal(note.text(), `* ${exception}`);
    const benefits = detail(".shop-product-info__benefits.shop-checklist > li");
    if (locale === "he") {
      assert.deepEqual(benefits.map((_, item) => detail(item).text()).get(), [
        "חוויית כניסה חלקה ואוטומטית עם Auto Open, כשהטלפון נשאר בכיס.",
        "אין צורך לשתף אורחים ושליחים בקוד האינטרקום.",
        "בלחיצת כפתור שולחים לאורחים ולשליחים קישור עם הוראות הגעה והרשאת כניסה זמנית.",
        "תשלום חד־פעמי, דמי מנוי לא חובה.",
        "לפתיחה מקומית אין צורך בסלולר, ב־Wi‑Fi או בקליטה בכניסה.",
      ]);
    } else {
      assert.equal(benefits.length, 5);
    }
    assert.ok(detail(".shop-product-info__benefits + #shop-local-opening-note").length);
  }
});

test("The building lines show their sizes, and Building L is out of stock", () => {
  const limits = {
    en: { "wifigate-building-small": "500 users", "wifigate-building": "1,000 users", "wifigate-building-large": "5,000 users" },
    he: { "wifigate-building-small": "500 משתמשים", "wifigate-building": "1,000 משתמשים", "wifigate-building-large": "5,000 משתמשים" },
  };
  for (const locale of ["en", "he"]) {
    for (const product of buildings) {
      const $ = cheerio.load(getShopPageContent(locale, product).main);
      assert.equal($("h1").text(), names[product]);
      assert.deepEqual($(".shop-product-info__limits span").map((_, item) => $(item).text()).get(),
        locale === "he" ? ["20 מנהלים", limits.he[product], "אורחים ללא הגבלה"] : ["20 admins", limits.en[product], "Unlimited guests"]);
      assert.ok($("#shop-local-opening-note").length, "Building lines open locally without a network");
      const soldOut = product === "wifigate-building-large";
      assert.equal($(".shop-sold-out:not([hidden])").length, soldOut ? 1 : 0);
      assert.equal($(".shop-purchase:not([hidden]), [data-shop-plan]:not([hidden]), [data-shop-rf]:not([hidden])").length, soldOut ? 0 : 3);
      // Live availability can swap them: both states are in the page.
      assert.equal($(`.shop-sold-out[data-shop-stock='${product}']`).length, 1);
      assert.equal($(`.shop-purchase[data-shop-stock='${product}'], [data-shop-plan][data-shop-stock='${product}']`).length, 2);
      assert.doesNotMatch($.root().text(), /WIFIGATE (Pay|Host)|Shabbat|שבת/);
    }
  }
  assert.equal(cartProduct("wifigate-building-large").soldOut, true);
  assert.equal(hasRfVariant("wifigate-building-large"), false, "A sold-out line has no remote variant");
  assert.equal(hasRfVariant("wifigate-building-small"), true);
  assert.equal(cartProduct("wifigate-building-small").soldOut, undefined);
});

test("The sized lines come in S, M and L with the shared contract's codes and user caps", () => {
  assert.deepEqual(SHOP_PRODUCTS.map(({ id }) => id), products, "Families list S, M and L in that order");
  for (const product of SHOP_PRODUCTS) {
    assert.equal(product.code, codes[product.id], `${product.id} shows its current line code`);
    assert.equal(product.name, names[product.id]);
    assert.equal(cartProduct(product.id).name, product.name, "The cart and the page use one name");
  }
  const shown = SHOP_PRODUCTS.map(({ code }) => code);
  for (const legacy of ["BU", "WO", "SA", "WG", "RM", "RL", "ALL"]) assert.ok(!shown.includes(legacy), `The legacy mark ${legacy} is not shown`);
  assert.equal(new Set(shown).size, shown.length, "No two products share a line code");
  for (const locale of ["en", "he", "fr"]) {
    for (const [index, product] of products.entries()) {
      const $ = cheerio.load(getShopPageContent(locale, product).main);
      assert.ok($(".shop-product-info__limits").text().includes(new Intl.NumberFormat(locale).format(userCapacities[index])),
        `${locale} ${product} shows ${userCapacities[index]} users`);
    }
  }
});

test("The three S lines added on 2026-12-19 follow their siblings", () => {
  assert.deepEqual(Object.keys(added).sort(), ["wifigate-all-small", "wifigate-sensitive-area-small", "wifigate-work-small"]);
  for (const [id, code] of Object.entries(added)) {
    const product = SHOP_PRODUCTS.find((item) => item.id === id);
    assert.equal(product.code, code);
    assert.equal(cartProduct(id).kind, "controller");
    assert.equal(cartProduct(id).futureHardware, id === "wifigate-sensitive-area-small" ? "16.1" : undefined, `${id} runs on its own boards`);
  }
  // Work S and ALL S are available with optional remote support, like Work M and ALL M.
  for (const id of ["wifigate-work-small", "wifigate-all-small"]) {
    assert.equal(cartProduct(id).soldOut, undefined);
    assert.equal(hasRfVariant(id), true);
    assert.deepEqual(readCart(`wifigate_cart=${id}:1,${id}-rf:2`), [{ productId: id, quantity: 1 }, { productId: `${id}-rf`, quantity: 2 }]);
  }
  // Sensitive area S is offline like Sensitive area M: no remotes and no plans.
  assert.equal(hasRfVariant("wifigate-sensitive-area-small"), false);
  assert.ok(offline.has("wifigate-sensitive-area-small"));
});

test("Roller shutter is one product, and a cart saved with a former size keeps it", () => {
  assert.deepEqual(SHOP_PRODUCTS.filter((product) => product.shutter).map(({ id }) => id), [shutter]);
  assert.equal(cartProduct(shutter).soldOut, true, "Sold out until the roller shutter inventory is set");
  assert.equal(hasRfVariant(shutter), false);
  for (const id of retiredShutters) assert.equal(cartProduct(id), undefined);
  assert.deepEqual(readCart(`wifigate_cart=${retiredShutters[0]}:2,${retiredShutters[1]}:1`), [{ productId: shutter, quantity: 3 }]);
});

test("Only ALL M states the 16 MB board requirement; ALL S fits every board", () => {
  for (const locale of ["en", "he", "de"]) {
    const accordion = (id) => cheerio.load(getShopPageContent(locale, id).main)(".shop-product-accordions").text();
    assert.match(accordion("wifigate-999"), /WIFIGATE ALL M[^.]*16 (MB|Mb|МБ|Мб)?/);
    assert.doesNotMatch(accordion("wifigate-all-small"), /16\.0/, `${locale}: ALL S is not limited to 16 MB boards`);
  }
});

test("The English Sensitive area description preserves the Hebrew qualifications and uses a same-language security link", () => {
  const $ = cheerio.load(getShopPageContent("en", "wifigate-sensitive-area").main);
  const benefits = $(".shop-product-info__benefits");
  assert.match(benefits.text(), /without using the cloud, apart from a one-time account verification/);
  assert.match(benefits.text(), /Scheduled locking prevents opening from the app/);
  assert.equal(benefits.find("a").attr("href"), "/security-privacy/");
});

async function assertLocalTarget(reference, pageUrl, label) {
  if (!reference || reference.startsWith("#")) return;
  const url = new URL(reference, pageUrl);
  if (url.origin !== origin) return;
  const pathname = decodeURIComponent(url.pathname);
  const relativePath = pathname.replace(/^\/+/, "");
  let target = path.resolve(root, relativePath);
  const relativeTarget = path.relative(root, target);
  assert.ok(!relativeTarget.startsWith("..") && !path.isAbsolute(relativeTarget), `${label}: local reference stays in the site`);
  if (pathname.endsWith("/")) target = path.join(target, "index.html");
  assert.ok((await stat(target)).isFile(), `${label}: ${reference} resolves from its actual nested route`);
}

function assertOrderControls($, main, locale, product) {
  const soldOut = soldOutProducts.has(product);
  const offerPlans = product && !soldOut && !offline.has(product);
  const stock = main.find(".shop-sold-out:not([hidden])");
  if (product) {
    const hardware = main.find(".shop-product-info__hardware");
    assert.equal(hardware.length, future.includes(product) ? 1 : 0);
    if (future.includes(product)) {
      assert.match(hardware.text(), /16\.1/);
      assert.doesNotMatch(main.find(".shop-product-accordions").text(), /16\.0/);
      assert.ok(main.find(".shop-product-info__limits").text().includes(
        new Intl.NumberFormat(locale).format(userCapacities[products.indexOf(product)])));
    }
  }
  assert.equal(stock.length, !product ? soldOutProducts.size : soldOut ? 1 : 0, "Large models and the regular Roller shutter are sold out");
  stock.each((_, element) => {
    const label = $(element);
    assert.ok(label.text().trim());
    if (locale === "he" || locale === "en") assert.equal(label.text(), locale === "he" ? "אזל מהמלאי" : "Sold out");
    else assert.notEqual(label.text(), "Sold out");
    assert.ok(soldOutProducts.has(label.closest("[data-product]").attr("data-product")));
  });
  assert.equal(main.find(".shop-stock").length, 0, "No waitlist label: orders go to WhatsApp");
  assert.doesNotMatch(main.text(), /waitlist|רשימת ההמתנה/i);
  main.find(".shop-product-card__link").each((_, element) => assert.match($(element).attr("aria-label"), /WIFIGATE/, "Details links name their product"));
  assert.equal(main.find(".shop-purchase:not([hidden])").length, product && !soldOut ? 1 : 0,
    "Only available details pages show an add-to-cart control");
  // Every hardware control and badge carries its product and state for
  // js/shop-page.js; the static flag shows exactly one of each pair.
  main.find("[data-shop-when]").each((_, element) => {
    const id = $(element).attr("data-shop-stock");
    assert.ok(products.includes(id));
    assert.equal($(element).is("[hidden]"), ($(element).attr("data-shop-when") === "sold-out") !== soldOutProducts.has(id));
  });
  for (const id of product ? [product] : products) {
    assert.equal(main.find(`.shop-sold-out[data-shop-stock='${id}']`).length, 1, `${id} has a sold-out badge`);
    assert.equal(main.find(`[data-shop-cart='${id}'][data-shop-when='available']`).length, 1, `${id} has a cart button`);
  }
  main.find(".shop-purchase").each((_, element) => {
    assert.equal(element.tagName, "button");
    assert.equal($(element).attr("data-shop-cart"), product, "The detail adds its own product to the cart");
    assert.equal($(element).attr("onclick"), undefined);
  });
  assert.equal(main.find(".shop-waitlist").length, 0);
  assert.equal(main.find(".shop-business-card").length, product ? 0 : subscriptions.length, "The catalog presents the visible business subscriptions");
  const carts = main.find("[data-shop-cart]:not([hidden])");
  assert.deepEqual(carts.map((_, element) => $(element).attr("data-shop-cart")).get(),
    product ? soldOut ? [] : [product] : [...products.filter((id) => !soldOutProducts.has(id)), ...subscriptions],
    "Each available product and subscription adds its own cart id");
  assert.deepEqual(main.find(".shop-plan-picker:not([hidden]) input[name='shop-plan']").map((_, element) => $(element).attr("value")).get(),
    offerPlans ? ["", ...subscriptions] : [], "Available online product pages offer only visible plans");
  assert.equal(main.find(".shop-plan-picker:not([hidden])").length, offerPlans ? 1 : 0, "Only available online product pages show a plan picker");
  // Sensitive area ships without remotes; all Large models and Roller shutter are sold out.
  assert.deepEqual(main.find("[data-shop-rf]:not([hidden]) input[name='shop-rf']").map((_, element) => $(element).attr("value")).get(),
    offerPlans ? ["", "rf"] : [], "Available online product pages offer remote support, without it by default");
  if (offerPlans) {
    assert.equal(main.find("[data-shop-rf] input:checked").attr("value"), "", "Without remote support is chosen by default");
    assert.match(main.find("[data-shop-rf]").text(), /433\.92/);
  }
  assert.equal(main.find(".shop-product-info__note").length, offline.has(product) ? 1 : 0, "The offline line explains why it has no plans");
  if (offline.has(product)) assert.ok(main.find(".shop-product-info__note").text().trim());
  assert.doesNotMatch(main.text(), REMOVED_CLAIMS, "No IP67 or fingerprint claim in the shop");
  if (hostHidden) assert.doesNotMatch(main.text(), /WIFIGATE Host/, "The hidden plan is absent from shop copy");
  carts.each((_, element) => {
    assert.equal(element.tagName, "button");
    assert.equal($(element).attr("type"), "button", "Add to cart cannot submit a form");
    // A subscription whose page is hidden (js/hidden-pages.js) keeps only its cart button.
    const id = $(element).attr("data-shop-cart");
    if (!product) assert.equal($(element).closest(".shop-actions").find(".shop-actions__details[href]").length, isPageHidden(id) ? 0 : 1, "Add to cart sits beside a details link");
  });
  for (const key of ["wifigate-host", "wifigate-manager"].filter(isPageHidden)) {
    assert.equal(main.find(`a[href$="/${key}/"]`).length, 0, `No link leads to the hidden ${key} page`);
  }
  assert.equal(main.find("img[src*='assets/img/manager/']").length, 0, "Manager is illustrated without a dashboard screenshot");
  if (!product) {
    assert.equal(main.find(".shop-product-card__facts").length, products.length, "Each product card lists its user limits");
    const visible = main.find(".shop-product-card__slide:not([hidden])");
    assert.equal(visible.filter(".shop-product-card__slide--blue-cover").length, products.length, "Each card initially shows its blue cover");
    assert.equal(visible.length, products.length, "Each card initially shows exactly one slide");
    const illustrations = visible.find(".shop-blue-cover__illustration");
    assert.equal(illustrations.length, products.length);
    assert.equal(new Set(illustrations.map((_, element) => $(element).attr("src")).get()).size, new Set(galleryIllustrations).size, "Each product family shares its blue illustration");
    assert.equal(main.find(".shop-product-card img[src*='/assets/img/shop/covers/']").length, 0,
      "The catalog omits the original illustrated covers");
    assert.equal(main.find(".shop-product-card img[src$='-in-use.webp']").length, 0,
      "In-use photos belong to the product detail pages");
    assert.equal(main.find(".shop-product-card__uses, .shop-product-card__uses-label").length, 0, "The old use-case list is gone");
    main.find(".shop-business-card").each((_, element) => {
      assert.equal($(element).find(".shop-business-card__media .shop-business-card__name").length, 1, "The subscription name sits on its letter mark");
      assert.ok($(element).find(".shop-business-card__segments span").length >= 4, "Each subscription says who it is for");
    });
    if (locale === "he") {
      const heading = main.find(".shop-business__heading");
      assert.equal(heading.find("h2").text(), "מסלולים לעסקים");
      assert.match(heading.find("p").first().text(), /ניתן להוסיף מסלול למערכות הקיימות\.$/);
      assert.equal(heading.find("p + p > small").text(), "* דגמי WIFIGATE Sensitive area (S, M ו־L) אינם תומכים ב־WIFIGATE For Business.");
      const manager = main.find("[data-business='manager']");
      assert.equal(manager.find(".shop-business-card__tag").text(), "ניהול ארגוני או אחזקת בניינים.");
      assert.equal(manager.find(".shop-business-card__tag strong").text(), "אחזקת בניינים.");
      assert.match(manager.find(".shop-business-card__description").text(), /מערכות הכניסה בכל הבניינים שבאחריותכם/);
      assert.deepEqual(manager.find(".shop-business-card__features li").map((_, item) => $(item).text()).get(), [
        "ניהול הרשאות לדיירים ולצוותי תחזוקה",
        "ריכוז הבקרים לפי ארגונים",
        "מעקב אחר אירועי כניסה",
        "ניהול אירועים מתוזמנים ואוטומציות",
      ]);
    }
    assert.ok(main.find("[data-business='manager'] .shop-business-card__segments span").last().text().trim());
    main.find(".shop-actions").each((_, element) => {
      const action = $(element).children(":not([hidden])").first();
      assert.ok(action.is(soldOutProducts.has($(element).closest("[data-product]").attr("data-product")) ? ".shop-sold-out" : ".shop-actions__cart"));
    });
  }
  assert.equal(main.find(".shop-related, .shop-contact").length, 0, "The removed related and contact sections stay removed");
  assert.equal(main.find("form, [data-add-to-cart], [data-buy-now]").length, 0,
    "The unavailable catalog exposes no order submission or purchase handler");
  assert.equal(main.find('a[href*="checkout"]').length, 0, "There is no online payment checkout");
  const currency = defaultCurrency(locale);
  const shownPrices = main.find(".shop-price");
  assert.deepEqual(shownPrices.map((_, element) => [[$(element).closest("[data-product]").attr("data-product"),
    $(element).attr("data-price-product"), $(element).text()]]).get(),
    (product ? [product] : products).map((id) => [id, id, catalogPrice(id, currency)]), `${locale}: each price belongs to its product and uses ${currency}`);
  const unpriced = main.clone();
  const notice = unpriced.find(".shop-toolbar > noscript");
  assert.equal(notice.length, 1);
  assert.equal(cheerio.load(notice.html(), {}, false).text(), currencyCopy(locale).note,
    "The no-script notice explains the USD payment rule in the page language");
  notice.remove();
  unpriced.find(".shop-price").remove();
  assert.doesNotMatch(unpriced.text(), /[$€₪£¥]\s*\d|\d[\d.,]*\s*[$€₪£¥]|\b(?:USD|ILS|EUR|GBP)\b/,
    "The catalog has no extra prices outside the product rows");
  assert.doesNotMatch(main.text(), /\u2014/, "The shop copy does not use em dash placeholders");
}

test("shop renderer provides usable catalog and product content before any JavaScript runs", () => {
  assert.equal(SITE_LANGUAGES.length, 40, "The published language inventory remains explicit");
  for (const { code: locale } of SITE_LANGUAGES) {
    for (const product of routes) {
      const content = getShopPageContent(locale, product);
      const $ = cheerio.load(`<main>${content.main}</main>`);
      const main = $("main");
      assert.equal(content.contentLang, locale);
      assert.ok(content.title.trim() && content.description.trim());
      assert.equal(main.find("h1").length, 1);
      assert.equal(main.find("script").length, 0, "Product information and links are server-rendered HTML");
      if (!["en", "he"].includes(locale)) {
        assert.notEqual(content.description, getShopPageContent("en", product).description, `${locale}: body and metadata must not fall back to English`);
      }
      assert.equal(main.find(".shop-product-card").length, product ? 0 : products.length);
      if (!product) assert.equal(main.find(`[data-business='manager'] .shop-actions__details[href='${locale === "en" ? "" : `/${locale.toLowerCase()}`}/wifigate-manager/']`).length, 1);
      assertOrderControls($, main, locale, product);
    }
  }
  assert.throws(() => getShopPageContent("en", "nonexistent-product"), /Unknown shop product/);
});

for (const { code: locale } of SITE_LANGUAGES) {
  const sharedSpecs = cheerio.load(getShopPageContent(locale, "wifigate-all").main)(".shop-specs").html();
  for (const product of routes) {
    const pathname = routePath(locale, product);
    test(`generated shop contract: ${pathname}`, async () => {
      const url = origin + pathname;
      const html = await readFile(path.join(root, pathname.slice(1), "index.html"), "utf8");
      const $ = cheerio.load(html);
      const main = $("main.shop-main");
      const contentDir = ["he", "ar"].includes(locale) ? "rtl" : "ltr";
      assert.equal(main.length, 1);
      const shopStyles = $("link[rel='stylesheet'][href*='/css/shop.css']");
      assert.equal(shopStyles.length, 1);
      assert.equal(new URL(shopStyles.attr("href"), url).href, origin + shopStylesheet, "The shop stylesheet is versioned by content");
      const coverStyles = $("link[rel='stylesheet'][href*='shop-catalog-covers.css']");
      assert.equal(coverStyles.length, product ? 0 : 1, "Cover styles are loaded only by catalog pages");
      if (!product) {
        assert.equal(new URL(coverStyles.attr("href"), url).href, origin + coverStylesheet, "The catalog cover stylesheet is versioned by content");
        const script = $("script[src*='/js/shop-page.js']");
        assert.equal(script.length, 1);
        assert.equal(new URL(script.attr("src"), url).href, origin + catalogScript, "The catalog loads a fresh script when swipe behavior changes");
      }
      assert.equal($("html").attr("lang"), locale);
      assert.equal($("html").attr("dir"), ["he", "ar"].includes(locale) ? "rtl" : "ltr");
      for (const content of [main, main.find(".shop-main__content"), ...(product ? [main.find(".shop-product-detail")] : [])]) {
        assert.equal(content.length, 1);
        assert.equal(content.attr("lang"), locale, "Product content declares its own locale");
        assert.equal(content.attr("dir"), contentDir, "Product content follows the direction of its language");
      }
      assert.equal($("h1").length, 1);
      assert.ok(main.find("h1").text().trim());
      // Products with a 3D model offer the photos / 3D switch inside the viewer.
      if (product && $("[data-shop-3d]").length) {
        const mode = $(".shop-viewer [data-shop-viewer-mode]");
        assert.equal(mode.length, 1, "The viewer switches between photos and 3D");
        assert.ok(mode.attr("data-label-3d") && mode.attr("data-label-photos"), "Both directions are labelled");
        assert.equal(mode.find(".shop-viewer__mode-3d").length + mode.find(".shop-viewer__mode-photos").length, 2);
      }
      assert.equal($("title").length, 1);
      assert.ok($("title").text().trim());
      assert.ok($("meta[name='description']").attr("content")?.trim());
      assert.equal($("link[rel='canonical']").length, 1);
      assert.equal($("link[rel='canonical']").attr("href"), origin + routePath(locale, product));
      for (const name of ["robots", "googlebot"]) {
        const tokens = $("meta[name='" + name + "']").attr("content")?.split(/\s*,\s*/).sort();
        assert.deepEqual(tokens, ["follow", "index"], "The public catalog is eligible for search while checkout stays disabled");
      }
      const alternates = $("link[rel='alternate'][hreflang]");
      assert.equal(alternates.length, SITE_LANGUAGES.length + 1);
      assert.equal(new Set(alternates.map((_, element) => $(element).attr("hreflang")).get()).size, alternates.length);
      assert.equal($("link[hreflang='x-default']").attr("href"), origin + routePath("en", product));
      for (const { code } of SITE_LANGUAGES) {
        assert.equal($("link[hreflang='" + (code === "pt" ? "pt-PT" : hrefLang(code)) + "']").attr("href"), origin + routePath(code, product));
        const languageLink = $(".language-selector__option[data-lang='" + code + "']");
        assert.equal(languageLink.length, 1);
        assert.equal(languageLink.attr("href"), routePath(code, product), "Changing language preserves the selected product");
      }
      const pageData = $("script[type='application/ld+json']").map((_, element) => JSON.parse($(element).text())).get();
      assert.ok(pageData.length);
      for (const data of pageData) {
        assert.doesNotMatch(JSON.stringify(data), /"(?:price|lowPrice|highPrice|priceCurrency)"\s*:/,
          "Structured data does not invent a product price");
      }
      assertOrderControls($, main, locale, product);
      assert.doesNotMatch(html, REMOVED_CLAIMS, "No IP67 or fingerprint claim anywhere on the page");
      const cards = main.find(".shop-product-card");
      assert.equal(cards.length, product ? 0 : products.length);
      if (!product) {
        assert.deepEqual(cards.map((_, element) => $(element).attr("data-product")).get(), products, "Fifteen cards in catalog order, Roller shutter last");
        const grids = main.find(".shop-main__content > .shop-grid");
        assert.equal(grids.length, 1, "One main grid for the controller lines");
        assert.deepEqual(grids.children(".shop-product-card").map((_, element) => $(element).attr("data-product")).get(), mainLines);
        const sections = main.find(".shop-main__content > section:has(.shop-product-card)");
        assert.deepEqual(sections.map((_, element) => $(element).attr("class")).get(), Object.keys(families).map((family) => "shop-" + family), "Family sections follow the approved order");
        for (const [name, ids] of Object.entries(families)) {
          const eyebrow = { buildings: { en: "For buildings", he: "לבניינים" }, shutters: { en: "For business roller shutters", he: "לתריסי גלילה בעסקים" } }[name] ?? {};
          const section = main.find(`.shop-main__content > section.shop-${name}`);
          assert.equal(section.length, 1, `${name} have their own section`);
          assert.ok(grids.nextAll(`section.shop-${name}`).length, `The ${name} section follows the main grid`);
          assert.equal(section.attr("aria-labelledby"), `shop-${name}-title`);
          const divider = section.children().first();
          assert.ok(divider.is(".shop-divider"), `A divider opens the ${name} section`);
          assert.equal(divider.find(`h2#shop-${name}-title`).length, 1);
          assert.ok(divider.find("h2").text().trim());
          if (eyebrow[locale]) assert.equal(divider.find("h2").text(), eyebrow[locale]);
          assert.deepEqual(section.find(".shop-product-card").map((_, element) => $(element).attr("data-product")).get(), ids);
        }
        assert.ok(main.find(".shop-main__content > section.shop-shutters").nextAll("section.shop-business").length, "The subscriptions follow the shutter section");
        assert.match(main.find(".shop-catalog-meta span").last().text(), new RegExp(`(^|\\D)${products.length}(\\D|$)`), "The product count matches the cards");
        if (locale === "en" || locale === "he") assert.equal(main.find(".shop-catalog-meta span").last().text(), locale === "he" ? "15 מוצרים" : "15 products", "The product count matches the cards");
      }
      for (const expected of product ? [] : products) {
        const card = main.find(".shop-product-card[data-product='" + expected + "']");
        assert.equal(card.length, 1);
        const heading = card.find("h2, h3");
        assert.equal(heading.length, 1, "Each card has only one product heading");
        assert.ok(heading.is(".shop-product-card__media > .shop-blue-cover__title"), "The heading stays with the cover across slides");
        assert.equal(heading.text().trim(), names[expected]);
        assert.equal(heading.get(0).tagName, mainLines.includes(expected) ? "h2" : "h3", "Building and shutter cards sit under their section headings");
        const slides = card.find(".shop-product-card__media > a.shop-product-card__slide");
        assert.equal(slides.length, 2, "Each card has a blue cover and line artwork");
        const blue = slides.eq(0), art = slides.eq(1);
        assert.ok(blue.hasClass("shop-product-card__slide--blue-cover"));
        assert.equal(blue.attr("hidden"), undefined, "The blue cover is shown first");
        const composition = blue.find(".shop-blue-cover");
        assert.equal(composition.length, 1);
        const illustration = composition.find("img.shop-blue-cover__illustration");
        assert.equal(illustration.length, 1);
        assert.equal(new URL(illustration.attr("src"), url).pathname, `/assets/img/${galleryIllustrations[products.indexOf(expected)]}`);
        const device = composition.find("img.shop-blue-cover__device");
        assert.equal(device.length, 1);
        assert.equal(new URL(device.attr("src"), url).href, origin + detailPhotoPaths(expected)[0], "The blue cover uses the existing device and app photo");
        const capacities = composition.find(".shop-blue-cover__capacity");
        assert.deepEqual(capacities.map((_, item) => $(item).attr("data-shop-cover-role")).get(), ["admin", "user"]);
        const numberFormat = new Intl.NumberFormat(locale);
        const labels = shopCoverLabels(locale);
        assert.deepEqual(capacities.find(".shop-blue-cover__number").map((_, item) => $(item).text().trim()).get(),
          [20, userCapacities[products.indexOf(expected)]].map((value) => numberFormat.format(value)), "The new cover displays the approved capacities");
        assert.deepEqual(capacities.find(".shop-blue-cover__label").map((_, item) => $(item).text().trim()).get(), [labels.admins, labels.users]);
        capacities.each((_, item) => assert.equal($(item).find("svg.shop-blue-cover__role-icon").length, 1, "Each capacity has its own SVG icon"));
        assert.ok(art.hasClass("shop-line-art"), "The line artwork is the second slide");
        assert.notEqual(art.attr("hidden"), undefined, "The line artwork waits behind the blue cover");
        slides.each((_, slide) => assert.equal($(slide).attr("href"), routePath(locale, expected)));
        const dots = card.find(".shop-product-card__dots button[data-shop-slide]");
        assert.deepEqual(dots.map((_, dot) => $(dot).attr("data-shop-slide")).get(), ["0", "1"]);
        assert.deepEqual(dots.map((_, dot) => $(dot).attr("aria-pressed")).get(), ["true", "false"]);
        const dotLabels = dots.map((_, dot) => $(dot).attr("aria-label")?.trim() || "").get();
        assert.ok(dotLabels.every(Boolean) && new Set(dotLabels).size === 2, "The slides have distinct accessible names");
        assert.equal(art.find(".shop-line-art__code").text(), codes[expected]);
        assert.equal(art.find(".shop-line-art__tag").length, 0, "The artwork omits the usage tag for every product");
        const description = card.find("p.shop-product-card__description");
        const location = locale === "he" ? hebrewLocationHeadlines[expected] ?? hebrewLocationHeadlines[expected.replace(/-(small|medium|large)$/, "")] : undefined;
        if (locale === "he" && families.all.includes(expected)) assert.equal(description.text(), "לשימוש כללי");
        else if (location) assert.equal(description.text(), location);
        else if (locale === "he") assert.equal(description.length, 0, "Other Hebrew cards omit their marketing headlines");
        else assert.ok(description.text().trim(), "Other catalog cards retain their headline");
        if (locale === "he") assert.ok(description.next().is(".shop-product-card__facts"), "The location text sits directly above the limits");
        assert.equal(card.find(".shop-product-card__facts span").length, factCount(expected), "Each card lists the confirmed limits");
        assert.equal(card.find("a.shop-product-card__link").attr("href"), routePath(locale, expected));
        assert.equal(card.find("a a, a button").length, 0, "Whole-card links contain no nested interactive controls");
      }
      if (product) {
        const detail = main.find(".shop-product-detail");
        assert.equal(detail.attr("data-product"), product);
        assert.equal(detail.find("h1").text().trim(), names[product]);
        assert.ok(detail.find("details.shop-accordion").length >= 2, "Details expose meaningful native disclosure sections");
        const specs = detail.find(".shop-specs").closest("details.shop-accordion");
        assert.equal(specs.length, 1, "The product has a technical specifications disclosure");
        assert.equal(specs.is("[open]"), false, "Technical specifications start collapsed");
        if (controllers.includes(product)) {
          assert.equal(specs.find(".shop-specs > div").length, 5);
          assert.equal(specs.find(".shop-specs").html(), sharedSpecs, "Single-controller products share the same hardware specifications");
        } else {
          assert.equal(specs.find(".shop-specs > div").length, 8, "The two-controller shutter has its own specifications");
        }
        const headline = detail.find(".shop-product-info__headline").text().trim();
        const location = locale === "he" ? hebrewLocationHeadlines[product] ?? hebrewLocationHeadlines[product.replace(/-(small|medium|large)$/, "")] : undefined;
        if (location) assert.equal(headline, location);
        else if (families.all.includes(product)) assert.equal(headline, "");
        else assert.ok(headline, "The product page has the line headline");
        assert.ok(detail.find("ul.shop-product-info__benefits li").length >= 4, "The product page lists the line's benefits");
        const usageFact = families.all.includes(product) ? 1 : 0;
        assert.equal(detail.find(".shop-product-info__limits span").length, factCount(product) + usageFact, "The product page shows the line's confirmed limits");
        assert.equal(detail.find("[data-shop-3d]").attr("data-shop-3d"), product, "Every product page has its 3D view");
        if (offline.has(product)) {
          assert.equal(detail.find(".shop-product-info__benefits a").attr("href"),
            `${locale === "en" ? "" : `/${locale.toLowerCase()}`}/security-privacy/`);
        }
        const gallery = detail.find(".shop-product-gallery");
        const zoom = detail.find("[data-shop-zoom]");
        assert.equal(gallery.length, 1);
        assert.equal(gallery.find("[data-shop-zoom]").length, 3, "All three media items open in the viewer");
        assert.deepEqual(zoom.map((_, button) => $(button).attr("data-shop-zoom")).get(), ["0", "1", "2"]);
        assert.ok(zoom.eq(0).closest(".shop-product-gallery__main").length, "The controller and app come first");
        const thumbnails = gallery.find(".shop-product-gallery__thumbnails");
        assert.equal(thumbnails.length, 1);
        const secondary = thumbnails.find(".shop-product-gallery__secondary");
        assert.equal(secondary.length, 2, "The thumbnail row shows the enclosure and blue illustration");
        assert.equal(secondary.eq(0).find("[data-shop-zoom]").attr("data-shop-zoom"), "1");
        const photos = zoom.slice(0, 2).find("img");
        assert.deepEqual(photos.map((_, element) => new URL($(element).attr("src"), url).href).get(),
          detailPhotoPaths(product).map((imagePath) => origin + imagePath),
          "The gallery shows the controller and app, the controller alone in order");
        assert.ok(photos.toArray().every((photo) => $(photo).attr("alt")?.trim()), "Every photo has alternative text");
        const illustration = secondary.eq(1).find("[data-shop-zoom='2'] > .shop-gallery-illustration");
        const productIndex = products.indexOf(product);
        assert.equal(illustration.find("img").length, 1, "The illustration contains no controller photo");
        assert.equal(new URL(illustration.find("img").attr("src"), url).pathname, `/assets/img/${galleryIllustrations[productIndex]}`);
        const format = new Intl.NumberFormat(locale);
        const { admins, users } = shopCoverLabels(locale);
        const counts = [format.format(20), format.format(userCapacities[productIndex])];
        assert.deepEqual(illustration.find(".shop-gallery-illustration__limits > span").map((_, item) => $(item).text()).get(),
          [`${counts[0]} ${admins}`, `${counts[1]} ${users}`]);
        assert.equal(illustration.text(), `${counts[0]} ${admins} ${counts[1]} ${users}`, "Only capacity text appears on the illustration");
        assert.ok(zoom.eq(2).attr("aria-label").endsWith(` · ${counts[0]} ${admins} ${counts[1]} ${users}`), "The button's name includes its visible text");
        assert.equal(detail.find(".shop-product-in-use, img[data-shop-in-use], img[src$='-in-use.webp'], [data-media-watermark]").length, 0,
          "The gallery replaces the old in-use photo and its watermark");
        if (controllers.includes(product)) {
          assert.deepEqual(JSON.parse(detail.find("[data-shop-3d]").attr("data-shop-3d-assets")), { label: "/assets/img/shop/3d/enclosure-label.webp" }, "Controller lines share the labelled enclosure");
        }
        detail.find("details.shop-accordion").each((_, element) => {
          assert.equal($(element).children("summary").length, 1);
          assert.ok($(element).children("summary").text().trim());
          assert.ok($(element).find(".shop-accordion__content").text().trim());
        });
      }
      if (families.shutters.includes(product)) {
        const roller = main.find(".shop-product-detail");
        assert.equal(roller.find("img[src$='wifigate-product-v3.webp']").length, 0, "Roller shutter does not borrow the controller photo");
        assert.deepEqual(JSON.parse(roller.find("[data-shop-3d]").attr("data-shop-3d-assets")), { front: "/assets/img/shop/3d/roller-front.webp" }, "Roller shutter keeps its own 3D panel");
        assert.equal(roller.find(".shop-no-image").length, 0);
      }
      const contactLinks = main.find("a[href$='#get-in-touch']");
      contactLinks.each((_, element) => assert.equal($(element).attr("href"), `${locale === "en" ? "/" : `/${locale.toLowerCase()}/`}#get-in-touch`));
      for (const [selector, attribute] of [["script[src]", "src"], ["img[src], source[src], video[src]", "src"], ["video[poster]", "poster"], ["link[rel='stylesheet'], link[rel='icon']", "href"], [".shop-main a[href], .language-selector__option[href]", "href"]]) {
        for (const element of $(selector).toArray()) {
          await assertLocalTarget($(element).attr(attribute), url, `${pathname} ${selector}`);
        }
      }
    });
  }
}

test('sitemap includes every translated catalog and product page', async () => {
  const xml = await readFile(path.join(root, 'sitemap.xml'), 'utf8');
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  for (const {code} of SITE_LANGUAGES) for (const product of routes) {
    assert.ok(urls.includes(origin + routePath(code, product)));
  }
  for (const {code} of SITE_LANGUAGES) for (const retired of ["wifigate", ...retiredShutters])
    assert.equal(urls.includes(origin + routePath(code, retired)), false, "The retired product pages leave the sitemap");
  assert.ok(!urls.some(url => url.endsWith("/shop/wifigate-999/")), "The old ALL address leaves the sitemap");
});

test('the renderer lists the current product lines and excludes retired products', () => {
  assert.deepEqual(SHOP_PRODUCTS.map(({ id }) => id), products);
  assert.equal(getShopPageContent("he", "wifigate-all").product.id, "wifigate-999");
  assert.deepEqual(SHOP_PRODUCTS.map(({ name }) => name), products.map((product) => names[product]));
  assert.deepEqual(RETIRED_SHOP_PAGES, { "shop/wifigate": "shop",
    ...Object.fromEntries(retiredShutters.map((id) => [`shop/${id}`, `shop/${shutter}`])) });
  assert.throws(() => getShopPageContent("en", "wifigate"), /Unknown shop product/, "The old generic product id is gone");
  assert.equal(getShopPageContent("en").main.match(/data-product="wifigate"/g), null);
});

// The former generic product page forwards to the shop, and the former shutter
// sizes to Roller shutter, in their own language.
for (const { code: locale } of SITE_LANGUAGES) for (const retired of ["wifigate", ...retiredShutters]) {
  const pathname = routePath(locale, retired);
  test(`retired product page redirects: ${pathname}`, async () => {
    const html = await readFile(path.join(root, pathname.slice(1), "index.html"), "utf8");
    const $ = cheerio.load(html);
    const target = routePath(locale, retired === "wifigate" ? null : shutter);
    assert.equal($("title").text(), "Page moved | WIFIGATE");
    assert.equal($("link[rel='canonical']").attr("href"), origin + target);
    assert.equal($("meta[http-equiv='refresh']").attr("content"), `0; url=${target}`);
    assert.equal($("script").text(), `window.location.replace(${JSON.stringify(target)})`);
    assert.equal($("body a").attr("href"), target);
    assert.equal($(".shop-main, [data-shop-cart], [data-product]").length, 0, "The redirect carries no product content");
  });
}

test("every translated shop product page links Google Play and the App Store to the official WIFIGATE listings", async () => {
  const play = "https://play.google.com/store/apps/details?id=io.wifigate.app";
  const appStore = "https://apps.apple.com/app/wifigate/id6832944055";
  let checked = 0;
  for (const { code } of SITE_LANGUAGES) for (const product of products) {
    const file = path.join(root, code === "en" ? "" : code, "shop", product, "index.html");
    let html;
    try { html = await readFile(file, "utf8"); } catch { continue; }
    const $ = cheerio.load(html);
    const badges = $(".shop-app-stores > a.shop-app-store");
    assert.equal(badges.length, 2, file);
    for (const [index, href, name] of [[0, play, /Google Play/], [1, appStore, /App Store/]]) {
      const badge = badges.eq(index);
      assert.equal(badge.attr("href"), href, file);
      assert.equal(badge.attr("target"), "_blank", file);
      assert.deepEqual(badge.attr("rel").split(/\s+/).sort(), ["noopener", "noreferrer"], file);
      assert.match(badge.text(), name, file);
      assert.equal($(`.site-footer__stores > a[href="${href}"]`).length, 1, file);
    }
    checked++;
  }
  assert.ok(checked >= SITE_LANGUAGES.length * (products.length - 1), `checked ${checked} product pages`);
});

// js/shop-order.js shows one of the two notices, so both must be in the page.
test("the order page of every language carries both privacy notices before the button", async () => {
  const sentences = ["privacyWho", "privacyVoluntary", "privacyStored", "privacyRecipients", "privacyWhatsapp", "privacyRights"];
  const seen = new Set();
  for (const { code } of SITE_LANGUAGES) {
    const $ = cheerio.load(await readFile(path.join(root, code === "en" ? "" : code.toLowerCase(), "shop/order/index.html"), "utf8"));
    const copy = ORDER_COPY[code];
    const delivery = $(".shop-order__privacy--delivery"), direct = $(".shop-order__privacy--direct");
    assert.equal($(".shop-order__privacy").length, 2, code);
    const space = ["ja", "zh-Hans", "zh-Hant"].includes(code) ? "" : " ";
    const label = $(".site-footer__link[href*='privacy-policy/']").text().replace(/[\u200e\u200f]/g, "");
    assert.deepEqual(delivery.find("p").map((_, p) => $(p).text()).get(),
      [sentences.slice(0, 4), sentences.slice(4)].map((keys) => keys.map((key) => copy[key]).join(space)).concat(label), code);
    assert.deepEqual(direct.find("p").map((_, p) => $(p).text()).get(), [copy.privacyDirect, label], code);
    for (const text of [copy.privacyWho, copy.privacyDirect]) {
      assert.ok(text.includes("EATS SYSTEMS TECH") && text.includes("support@wifigate.io"), code);
      assert.ok(!seen.has(text), `${code} has its own text`);
      seen.add(text);
    }
    for (const notice of [delivery, direct]) {
      assert.ok(notice.is("[hidden]"), code);
      assert.equal(notice.nextAll(".shop-order__submit").length, 1, `${code}: the notice precedes the button`);
      const link = notice.find("a");
      assert.deepEqual([link.attr("href"), link.attr("target"), link.attr("rel")],
        [`${code === "en" ? "" : `/${code.toLowerCase()}`}/privacy-policy/`, "_blank", "noopener"], code);
    }
    const rtl = ["he", "ar"].includes(code);
    assert.equal(delivery.find('bdi[dir="ltr"]').filter((_, node) => $(node).text() === "support@wifigate.io").length, rtl ? 1 : 0, code);
    const { notesHint } = shippingCopy(code);
    assert.ok(notesHint.trim() && (code === "en" || notesHint !== shippingCopy("en").notesHint), code);
  }
});

test("the Privacy Policy describes shop orders in English and Hebrew", async () => {
  const added = {
    collect: [["Shop orders. ", "הזמנות בחנות. "], ["Shop security check. ", "בדיקת אבטחה בחנות. "], ["Product reviews. ", "ביקורות מוצרים. "]],
    use: [["To handle an order request from the shop", "כדי לטפל בבקשת הזמנה מהחנות"], ["To keep receipts and purchase documents", "כדי לשמור קבלות ומסמכי רכישה"], ["To check, approve and publish the reviews", "כדי לבדוק, לאשר ולפרסם ביקורות"]],
    sharing: [["Shop orders. We pass on only", "הזמנות בחנות. אנחנו מעבירים רק"]],
    retention: [["Shop orders: for as long as needed", "הזמנות בחנות: כל עוד המידע דרוש"]],
    "delete-account": [["Shop orders are not linked to an account", "הזמנות בחנות אינן מקושרות לחשבון"]],
  };
  const changed = {
    summary: ["the details needed to handle shop orders and reviews", "את הפרטים הדרושים לטיפול בהזמנות ובביקורות בחנות"],
    roles: ["the website, shop orders and the web portal", "האתר, ההזמנות בחנות והפורטל"],
    sharing: ["Firebase App Check, reCAPTCHA Enterprise,", "Firebase App Check, reCAPTCHA Enterprise,"],
    transfers: ["and shop order details are stored on Google Cloud servers in the United States", "ופרטי ההזמנות מהחנות נשמרים בשרתי Google Cloud בארצות הברית"],
    rights: ["For a shop order you do not need an account", "אם הזמנתם בחנות, אין צורך בחשבון"],
  };
  for (const [index, locale] of ["en", "he"].entries()) {
    const $ = cheerio.load(await readFile(path.join(root, index ? locale : "", "privacy-policy/index.html"), "utf8"));
    assert.equal($(".legal-meta__item").first().text(), ["Effective date: January 5, 2027", "תאריך תחילה: 5 בינואר 2027"][index]);
    for (const [id, starts] of Object.entries(added)) {
      const blocks = $(`#${id}`).find("p, li").map((_, node) => $(node).text()).get();
      const other = privacy[index ? "en" : "he"].sections.find((section) => section.id === id).blocks.flatMap((block) => block.list ?? block);
      for (const pair of starts) {
        const position = blocks.findIndex((text) => text.startsWith(pair[index]));
        assert.ok(position >= 0, `${locale}/${id}: ${pair[index]}`);
        assert.ok(other[position].startsWith(pair[1 - index]), `${locale}/${id}: both languages use the same position`);
      }
    }
    for (const [id, texts] of Object.entries(changed)) assert.ok($(`#${id}`).text().includes(texts[index]), `${locale}/${id}`);
    // Fixed deletion periods are published only once the deletion exists.
    assert.doesNotMatch($("#retention li").filter((_, node) => /^(Shop orders|הזמנות בחנות)/.test($(node).text())).text(), /\d/);
  }
});
