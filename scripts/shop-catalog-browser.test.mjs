import { ORDER_COPY } from "../js/shop-order-copy.js";
import { shippingCopy } from "../js/shop-shipping-copy.js";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { startSite } from "./platform-test-fixtures.mjs";
import { SITE_LANGUAGES } from "./site-languages.mjs";
import { isPageHidden } from "../js/hidden-pages.js";

import { defaultCurrency, displayPrice } from "../js/shop-money.js";
import { buildings, catalogPrice, families, future, mainLines, offline, products, shutter, soldOutProducts } from "./shop-catalog-fixture.mjs";
const widths = [360, 390, 1440];
const hostHidden = isPageHidden("wifigate-host");
const detailPhotoPaths = (product) => families.shutters.includes(product)
  ? ["/assets/img/shop/wifigate-roller-shutter-with-app.webp", "/assets/img/shop/wifigate-roller-shutter.webp"]
  : ["/assets/img/wifigate-product-v3.webp", "/assets/img/shop/wifigate-enclosure.webp"];

function shopPath(locale, product) {
  const slug = product === "wifigate-999" ? "wifigate-all" : product;
  return `${locale === "en" ? "" : `/${locale.toLowerCase()}`}/shop/${slug ? `${slug}/` : ""}`;
}

// A stand-in for the WIFIGATE API answering the shop's cross-origin requests.
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST" };

async function openShop(browser, origin, locale, width, product, { touch = false, api, timezoneId = "UTC" } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 920 }, hasTouch: touch, isMobile: touch, timezoneId });
  const page = await context.newPage();
  const pageErrors = [];
  const localFailures = [];
  const writes = [];
  const shopApi = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("response", (response) => {
    if (response.url().startsWith(origin) && response.status() >= 400)
      localFailures.push({ url: response.url(), status: response.status() });
  });
  // These are public static catalog checks. Keep authentication, telemetry and
  // any prospective purchase endpoint out of the isolated browser session.
  await context.route("**/*", async (route) => {
    const request = route.request();
    // The shop availability and order API (js/shop-stock.js) is unreachable
    // here, as before its deployment: the shop keeps its static state.
    if (new URL(request.url()).pathname.startsWith("/api/v1/shop/")) {
      if (request.method() === "OPTIONS") return api ? route.fulfill({ status: 204, headers: CORS }) : route.abort();
      shopApi.push({ method: request.method(), path: new URL(request.url()).pathname, body: request.postDataJSON?.() ?? null });
      const reply = api?.(request);
      return reply ? route.fulfill({ contentType: "application/json", headers: CORS, ...reply, body: JSON.stringify(reply.body ?? {}) }) : route.abort();
    }
    if (!["GET", "HEAD"].includes(request.method())) {
      writes.push({ method: request.method(), url: request.url() });
      return route.abort();
    }
    if (!request.url().startsWith(origin)) return route.abort();
    return route.continue();
  });
  await page.goto(origin + shopPath(locale, product), { waitUntil: "load" });
  await page.waitForFunction(() => Boolean(window.WIFIGATE_CART));
  return { context, page, pageErrors, localFailures, writes, shopApi };
}

async function assertSharedCatalog(page, locale, width, product) {
  const content = page.locator(product ? ".shop-product-detail" : ".shop-main");
  const soldOut = soldOutProducts.has(product);
  const offerPlans = product && !soldOut && !offline.has(product);
  assert.equal(await page.locator("html").getAttribute("lang"), locale);
  assert.equal(await page.locator("link[rel='canonical']").getAttribute("href"),
    "https://wifigate.io" + shopPath(locale, product));
  assert.equal(await content.getAttribute("lang"), locale);
  assert.equal(await content.getAttribute("dir"), ["he", "ar"].includes(locale) ? "rtl" : "ltr");
  assert.equal(await page.locator(".shop-main h1").count(), 1);
  assert.equal(await page.locator("main select[data-shop-currency]").inputValue(), "auto");
  assert.deepEqual(await page.locator(".shop-main .shop-price:visible").allTextContents(),
    (product ? [product] : products).map((id) => catalogPrice(id, defaultCurrency(locale))), "Every price follows the page language");
  const home = locale === "he" ? "/he/" : locale === "en" ? "/" : `/${locale.toLowerCase()}/`;
  assert.equal(await page.locator(".shop-purchase:visible").count(), product && !soldOut ? 1 : 0,
    "Only available details pages show an add-to-cart control");
  const stock = content.locator(".shop-sold-out:visible");
  assert.equal(await stock.count(), !product ? soldOutProducts.size : soldOut ? 1 : 0);
  for (const text of await stock.allTextContents()) {
    if (locale === "ar") assert.notEqual(text, "Sold out");
    else assert.equal(text, locale === "he" ? "אזל מהמלאי" : "Sold out");
  }
  if (!product) {
    assert.deepEqual(await content.locator(".shop-sold-out:visible").evaluateAll((labels) => labels.map((label) => label.closest("[data-product]").dataset.product)),
      [...soldOutProducts], "Only 16.1 models and Roller shutter are sold out");
    const misplaced = await stock.evaluateAll((labels) => labels.flatMap((label) => {
      const card = label.closest(".shop-product-card");
      const box = card.getBoundingClientRect();
      const ribbon = label.getBoundingClientRect();
      const title = card.querySelector(".shop-blue-cover__title").getBoundingClientRect();
      const fits = getComputedStyle(card).overflowY === "visible"
        && ribbon.top < box.top && ribbon.bottom > box.top && ribbon.bottom <= title.top
        && ribbon.left >= box.left && ribbon.right <= box.right && box.right - ribbon.right <= 24;
      return fits ? [] : [card.dataset.product];
    }));
    assert.deepEqual(misplaced, [], `${locale} at ${width}px: sold-out ribbons straddle the top right edge above the title`);
  }
  assert.equal(await page.locator(".shop-waitlist, .shop-stock").count(), 0, "No waitlist: orders go to WhatsApp");
  assert.equal(await page.locator(".shop-business-card").count(), product ? 0 : hostHidden ? 1 : 2, "The catalog presents the visible subscriptions");
  assert.equal(await page.locator(".shop-plan-picker:visible input[name='shop-plan'][value='wifigate-host']").count(), offerPlans && !hostHidden ? 1 : 0, "The shop only offers Host when it is visible");
  assert.equal(await page.locator(".shop-plan-picker:visible").count(), offerPlans ? 1 : 0, "Only available online product pages offer plans");
  assert.equal(await page.locator("[data-shop-rf]:visible").count(), offerPlans ? 1 : 0, "Only available online product pages offer remote support");
  if (offline.has(product)) assert.equal(await page.locator(".shop-product-info__note").isVisible(), true, "The offline line explains why it has no plans");
  assert.doesNotMatch(await page.locator(".shop-main").innerText(), /IP67|fingerprint|טביעת אצבע/i, "No IP67 or fingerprint claim in the shop");
  if (!product) {
    await page.locator("[data-business='manager'] [data-shop-cart]").evaluate((element) => element.click());
    assert.equal(await page.locator(".site-cart__drawer").isVisible(), true, "Add to cart opens the cart");
    assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-manager", quantity: 1 }]);
    assert.match(await page.evaluate(() => document.cookie), /wifigate_cart=wifigate-manager%3A1/, "The cart is kept in its cookie");
    await page.evaluate(() => window.WIFIGATE_CART.clear());
    await page.keyboard.press("Escape");
  }
  if (!product) assert.equal(await page.locator("[data-business='manager'] .shop-actions__details[href$='/wifigate-manager/']").count(), 1, "Manager details lead to its page");
  assert.equal(await page.locator(".shop-main a[href*='reservations']").count(), 0,
    "Unavailable products do not lead to a reservation or purchase flow");
  const geometry = await page.evaluate(() => {
    const main = document.querySelector(".shop-main");
    return {
      viewport: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      clipped: [...main.querySelectorAll("h1, .shop-product-card, .shop-purchase, .shop-business-card")].filter((element) => {
        const box = element.getBoundingClientRect();
        return box.width > 0 && (box.left < -1 || box.right > innerWidth + 1);
      }).map((element) => element.className),
    };
  });
  assert.ok(geometry.scrollWidth <= width + 1, `No horizontal overflow at ${width}px`);
  assert.deepEqual(geometry.clipped, [], "Main controls and cards remain inside the viewport");
  await page.locator(".shop-main img").evaluateAll(async (images) => {
    await Promise.all(images.map(async (image) => {
      image.loading = "eager";
      await image.decode().catch(() => {});
    }));
  });
  const brokenImages = await page.locator(".shop-main img").evaluateAll((images) =>
    images.filter((image) => !image.getAttribute("src") || !image.complete || !image.naturalWidth).map((image) => image.getAttribute("src")));
  assert.deepEqual(brokenImages, [], "There are no empty or broken catalog images");
  if (!product) {
    assert.equal(await page.locator(".shop-product-card__slide--blue-cover img").count(), products.length * 2, "Each new cover loads a blue illustration and the device photo");
    assert.equal(await page.locator(".shop-product-card img[src*='/assets/img/shop/covers/']").count(), 0, "The catalog omits the original illustrated covers");
    assert.equal(await page.locator(".shop-product-card img[src$='-in-use.webp']").count(), 0, "The catalog has no in-use photos");
    for (const id of products) {
      const card = page.locator(`.shop-product-card[data-product='${id}']`);
      const blue = card.locator(".shop-product-card__slide--blue-cover");
      const art = card.locator(".shop-line-art");
      const dots = card.locator("[data-shop-slide]");
      const description = `${locale}/${id} at ${width}px`;
      const heading = card.getByRole("heading");
      assert.equal(await heading.count(), 1, `${description}: a single accessible heading names the card`);
      const limitSeparator = await card.locator(".shop-product-card__facts").evaluate((limits) => getComputedStyle(limits).borderBlockStartWidth);
      assert.equal(limitSeparator, "0px", `${description}: no divider separates the usage text and limits`);
      assert.equal(await card.locator(".shop-product-card__slide").count(), 2, `${description}: the card has two slides`);
      assert.equal(await blue.isVisible(), true, `${description}: the new cover is shown first`);
      assert.equal(await art.isVisible(), false, `${description}: the line artwork starts hidden`);
      const blueLayout = await blue.locator(".shop-blue-cover").evaluate((composition) => {
        const media = composition.closest(".shop-product-card__media");
        const stage = media.getBoundingClientRect();
        const box = composition.getBoundingClientRect();
        const blueSlide = composition.closest(".shop-product-card__slide--blue-cover");
        const white = [composition, blueSlide].some((element) => getComputedStyle(element).backgroundColor === "rgb(255, 255, 255)");
        const title = media.querySelector(".shop-blue-cover__title");
        const selector = ".shop-blue-cover__illustration, .shop-blue-cover__number, .shop-blue-cover__label, .shop-blue-cover__role-icon";
        const clipped = [title, ...composition.querySelectorAll(selector)].filter((element) => {
          const bounds = element.getBoundingClientRect();
          return bounds.width <= 0 || bounds.height <= 0 || bounds.left < box.left - 1 || bounds.right > box.right + 1
            || bounds.top < box.top - 1 || bounds.bottom > box.bottom + 1;
        }).map((element) => element.getAttribute("class"));
        const device = composition.querySelector(".shop-blue-cover__device").getBoundingClientRect();
        const deviceWidth = Math.min(device.right, box.right) - Math.max(device.left, box.left);
        const deviceFits = deviceWidth >= device.width * 0.9 && device.height > 0 && device.top >= box.top - 1 && device.bottom <= box.bottom + 1;
        const icons = [...composition.querySelectorAll("svg.shop-blue-cover__role-icon")].map((element) => {
          const { width, height } = element.getBoundingClientRect();
          const { opacity, stroke, strokeWidth, strokeOpacity } = getComputedStyle(element.querySelector("path"));
          return { width, height, opacity: Number(strokeOpacity) * Number(opacity) * Number(getComputedStyle(element).opacity), stroke, strokeWidth };
        });
        const controls = media.querySelector(".shop-product-card__dots");
        const indicator = controls.getBoundingClientRect();
        const { backgroundColor, borderRadius, borderWidth, inset, left, right, top } = getComputedStyle(controls, "::before");
        const pill = {
          inside: indicator.top >= box.top && indicator.bottom <= box.bottom,
          width: indicator.width - parseFloat(left) - parseFloat(right),
          backgroundColor, borderRadius, borderWidth, inset,
        };
        const captions = [...composition.querySelectorAll(".shop-blue-cover__caption")];
        const captionGap = indicator.top + parseFloat(top) - Math.max(...captions.map((caption) => caption.getBoundingClientRect().bottom));
        const stripe = getComputedStyle(title, "::before").backgroundColor;
        return { white, width: box.width, height: box.height, stageWidth: stage.width, stageHeight: stage.height, clipped, deviceFits, icons, pill, captionGap, stripe };
      });
      assert.ok(blueLayout.white, `${description}: the new illustration has a white background`);
      assert.ok(Math.abs(blueLayout.width - blueLayout.stageWidth) <= 1 && Math.abs(blueLayout.height - blueLayout.stageHeight) <= 1, `${description}: the blue cover fills the stage`);
      assert.deepEqual(blueLayout.clipped, [], `${description}: the cover keeps its illustration and typography inside the stage`);
      assert.ok(blueLayout.deviceFits, `${description}: the controller and phone photo fits the stage with room to crop its white margin`);
      assert.equal(blueLayout.icons.length, 2, `${description}: both capacity icons are present`);
      assert.ok(blueLayout.captionGap >= 2, `${description}: captions clear the indicator capsule by at least 2px (got ${blueLayout.captionGap}px)`);
      assert.ok(blueLayout.icons.every(({ width, height, opacity, stroke, strokeWidth }) =>
        width >= 8 && height >= 8 && opacity === 1 && stroke !== "none" && parseFloat(strokeWidth) >= 2),
      `${description}: both icons use a visible, full-opacity stroke`);
      assert.equal(blueLayout.stripe, "rgb(20, 107, 255)", `${description}: the title stripe uses the same blue on every card`);
      assert.ok(blueLayout.pill.inside, `${description}: the carousel controls sit inside the cover`);
      assert.match(blueLayout.pill.backgroundColor, /^rgba\(24, 26, 30, 0\.1\)$/, `${description}: the controls have a lightly tinted background`);
      assert.equal(blueLayout.pill.borderRadius, "999px", `${description}: the controls container is rounded`);
      assert.equal(blueLayout.pill.borderWidth, "1px", `${description}: the capsule has a uniform outline`);
      assert.ok(blueLayout.pill.width <= 44, `${description}: the two-dot capsule remains narrow`);
      assert.equal(blueLayout.pill.inset, "4px 2px", `${description}: the capsule has a little more space on both sides`);
      const dotStyles = () => dots.evaluateAll((buttons) => buttons.map((button) => {
        const { width, height, borderRadius, borderWidth, borderColor, backgroundColor } = getComputedStyle(button, "::before");
        return { width, height, borderRadius, borderWidth, borderColor, backgroundColor };
      }));
      const initialDots = await dotStyles();
      assert.equal(initialDots.length, 2, `${description}: the card has two indicators`);
      for (const dot of initialDots) {
        assert.equal(dot.width, initialDots[0].width, `${description}: indicators have equal diameters`);
        assert.equal(dot.height, dot.width, `${description}: each indicator is as wide as it is tall`);
        assert.equal(dot.borderRadius, "50%", `${description}: each indicator is circular`);
        assert.equal(dot.borderWidth, "1px", `${description}: each indicator has a uniform outline`);
        assert.equal(dot.borderColor, initialDots[0].borderColor, `${description}: the indicator outlines match`);
      }
      assert.notEqual(initialDots[0].backgroundColor, initialDots[1].backgroundColor, `${description}: selected and unselected dots are distinct`);
      const assertActiveDot = async (active) => {
        assert.deepEqual(await dots.evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-pressed"))),
          initialDots.map((_, index) => String(index === active)), `${description}: only the current indicator is pressed`);
        assert.deepEqual(await dotStyles(), initialDots.map((_, index) => index === active ? initialDots[0] : initialDots[1]),
          `${description}: selection changes the fill without changing the shape`);
      };
      await assertActiveDot(0);
      await dots.nth(1).click();
      assert.equal(await blue.isVisible(), false, `${description}: the blue cover steps aside`);
      assert.equal(await art.isVisible(), true, `${description}: the second dot shows the line artwork`);
      const artStage = await art.evaluate((slide) => {
        const artwork = slide.getBoundingClientRect();
        const media = slide.parentElement.getBoundingClientRect();
        return { artworkHeight: artwork.height, artworkWidth: artwork.width, mediaHeight: media.height, mediaWidth: media.width };
      });
      assert.ok(Math.abs(artStage.artworkHeight - artStage.mediaHeight) <= 1 && Math.abs(artStage.artworkWidth - artStage.mediaWidth) <= 1, `${description}: the artwork fills the same stage as the cover`);
      assert.equal(await art.locator(".shop-line-art__tag").count(), 0, `${description}: the artwork omits the usage tag`);
      await assertActiveDot(1);
      assert.equal(await heading.isVisible(), true, `${description}: the product heading stays visible on the artwork slide`);
      assert.equal(await art.locator(".shop-line-art__code").isVisible(), true, `${id}: line code is shown`);
      await dots.nth(0).click();
      assert.equal(await blue.isVisible(), true, `${description}: the first dot brings the blue cover back`);
      assert.equal(await art.isVisible(), false, `${description}: the line artwork is hidden again`);
      await assertActiveDot(0);
    }
  }
  if (product) {
    const gallery = page.locator(".shop-product-gallery");
    const photos = gallery.locator("[data-shop-zoom] > img");
    assert.deepEqual(await photos.evaluateAll((images) => images.map((image) => new URL(image.currentSrc).pathname)),
      detailPhotoPaths(product), "The browser loads both gallery photos in order");
    const secondary = gallery.locator(".shop-product-gallery__thumbnails .shop-product-gallery__secondary");
    assert.equal(await secondary.count(), 2);
    const [main, thumbnail, illustration] = await Promise.all([
      gallery.locator(".shop-product-gallery__main").boundingBox(),
      secondary.nth(0).boundingBox(),
      secondary.nth(1).boundingBox(),
    ]);
    assert.ok(main && thumbnail && illustration, "The photos and illustration are visible");
    assert.ok(thumbnail.y >= main.y + main.height - 1, "The enclosure thumbnail is below the main photo");
    assert.ok(Math.abs(thumbnail.y - illustration.y) <= 1 && Math.abs(thumbnail.height - illustration.height) <= 1,
      "The illustration aligns with the enclosure thumbnail");
    assert.equal(await page.locator(".shop-product-in-use, [data-shop-in-use]").count(), 0);
  }
  assert.equal(await page.locator(".language-selector__option").count(), SITE_LANGUAGES.length);
  for (const { code } of SITE_LANGUAGES)
    assert.equal(await page.locator(`.language-selector__option[data-lang='${code}']`).getAttribute("href"), shopPath(code, product),
      "The language menu preserves the product route");
}

async function screenshot(page, name) {
  if (!process.env.SHOP_SCREENSHOTS) return;
  await mkdir(process.env.SHOP_SCREENSHOTS, { recursive: true });
  const rejectCookies = page.locator("[data-cookie-reject]");
  if (await rejectCookies.isVisible()) await rejectCookies.click();
  await page.locator("img").evaluateAll(async (images) => {
    await Promise.all(images.map(async (image) => {
      image.loading = "eager";
      await image.decode().catch(() => {});
    }));
  });
  await page.screenshot({ path: path.join(process.env.SHOP_SCREENSHOTS, `${name}-clean.png`), fullPage: true, animations: "disabled" });
}

// Eighteen routes in two languages at three widths take longer than the suite's default timeout.
test("English and Hebrew shop catalog and details are responsive and consistently unavailable", { timeout: 360000 }, async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    for (const width of widths) {
      for (const product of [undefined, ...products]) {
        const fixture = await openShop(browser, origin, locale, width, product);
        const { page, context } = fixture;
        try {
          await assertSharedCatalog(page, locale, width, product);
          if (!product) {
            assert.deepEqual(await page.locator(".shop-product-card").evaluateAll((cards) => cards.map((card) => card.dataset.product)), products, "Fifteen cards in catalog order");
            assert.deepEqual(await page.locator(".shop-main__content > .shop-grid > .shop-product-card").evaluateAll((cards) => cards.map((card) => card.dataset.product)), mainLines);
            assert.deepEqual(await page.locator(".shop-buildings .shop-product-card").evaluateAll((cards) => cards.map((card) => card.dataset.product)), buildings, "The building lines sit in their own section");
            assert.deepEqual(await page.locator(".shop-shutters .shop-product-card").evaluateAll((cards) => cards.map((card) => card.dataset.product)), families.shutters, "The three shutters sit together");
            for (const id of products) {
              const card = page.locator(`.shop-product-card[data-product='${id}']`);
              assert.ok(await card.locator(`a[href='${shopPath(locale, id)}']`).count(), "Cards lead to their dedicated product details");
            }
            // Read every box in the same animation frame. The last carousel
            // interaction can still be scrolling the page on a tall catalog.
            const layout = await page.evaluate(() => Object.fromEntries(
              Array.from(document.querySelectorAll(".shop-product-card, .shop-divider h2"), (element) => {
                const { y, height, x, width } = element.getBoundingClientRect();
                return [element.dataset.product ?? "#" + element.id, { y, height, x, width, rowTop: element.offsetTop }];
              })));
            for (const [before, title, first, label] of [
              ["wifigate-stay", "#shop-buildings-title", "wifigate-building-small", locale === "he" ? /^לבניינים$/ : /^for buildings$/i],
              ["wifigate-building-large", "#shop-sensitive-title", "wifigate-sensitive-area-small", /\S/],
              ["wifigate-sensitive-area-large", "#shop-work-title", "wifigate-work-small", /\S/],
              ["wifigate-work-large", "#shop-all-title", "wifigate-all-small", /\S/],
              ["wifigate-all-large", "#shop-shutters-title", shutter, locale === "he" ? /לתריסי גלילה בעסקים/ : /for business roller shutters/i],
            ]) {
              const [previous, divider, next] = [layout[before], layout[title], layout[first]];
              assert.ok(previous.y + previous.height <= divider.y && divider.y + divider.height <= next.y, `The ${title} divider separates its section from the cards before it`);
              assert.match(await page.locator(title).innerText(), label);
            }
            const dividerStyle = (title) => page.locator(`${title} span`).evaluate((element) => {
              const style = getComputedStyle(element);
              return [style.fontSize, style.fontWeight, style.textTransform, style.borderTopWidth, style.backgroundColor].join(" ");
            });
            assert.equal(await dividerStyle("#shop-buildings-title"), await dividerStyle("#shop-shutters-title"), "The buildings divider matches the shutter divider");
            if (width === 1440) {
              for (const group of [mainLines, ...Object.values(families)]) {
                const boxes = group.map((id) => layout[id]);
                // Hover intentionally translates a card by 4px after the
                // carousel clicks. Check its actual grid position.
                assert.ok(boxes.every(({ rowTop }) => rowTop === boxes[0].rowTop), `${group.join(", ")} share a desktop row`);
                const left = Math.min(...boxes.map((box) => box.x));
                const right = Math.max(...boxes.map((box) => box.x + box.width));
                assert.ok(Math.abs(left + right - width) < 2, `${group.join(", ")} are centered in the catalog`);
              }
            }
          } else {
            assert.equal(await page.locator(".shop-product-detail").getAttribute("data-product"), product);
            assert.ok(await page.locator("details.shop-accordion > summary").count());
          }
          if (width === 390 || width === 1440) await screenshot(page, `shop-${locale}-${product ?? "catalog"}-${width}`);
          assert.deepEqual(fixture.localFailures, []);
          assert.deepEqual(fixture.pageErrors, []);
          assert.deepEqual(fixture.writes, []);
        } finally { await context.close(); }
      }
    }
  }
});

test("mobile catalog swipes change only the touched card and preserve scroll and tap", async (t) => {
  const { origin, browser } = await startSite(t);
  const [product, neighbor] = products;
  for (const locale of ["en", "he"]) {
    const { context, page } = await openShop(browser, origin, locale, 390, undefined, { touch: true });
    try {
      const rejectCookies = page.locator("[data-cookie-reject]");
      if (await rejectCookies.isVisible()) await rejectCookies.click();
      const card = page.locator(`[data-product='${product}']`);
      const media = card.locator(".shop-product-card__media");
      const slides = media.locator(".shop-product-card__slide");
      const dots = media.locator("[data-shop-slide]");
      const untouched = page.locator(`[data-product='${neighbor}'] [data-shop-slide='0']`);
      const catalog = origin + shopPath(locale);
      const cdp = await context.newCDPSession(page);
      const assertSlide = async (selected) => {
        await slides.nth(selected).waitFor({ state: "visible" });
        assert.equal(await slides.nth(1 - selected).isVisible(), false, `${locale}: only one slide is visible`);
        assert.deepEqual(await dots.evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-pressed"))),
          selected === 0 ? ["true", "false"] : ["false", "true"], `${locale}: the active indicator follows the slide`);
        assert.equal(await untouched.getAttribute("aria-pressed"), "true", `${locale}: a swipe leaves the next card alone`);
        assert.equal(page.url(), catalog, `${locale}: a swipe stays in the catalog`);
      };
      const startPoint = async () => {
        await media.scrollIntoViewIfNeeded();
        const box = await media.boundingBox();
        assert.ok(box, `${locale}: the swipe target is visible`);
        return { x: box.x + box.width / 2, y: box.y + box.height * 0.55 };
      };
      const swipe = async (dx, dy) => {
        const { x, y } = await startPoint();
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        for (let step = 1; step <= 6; step++) {
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x: x + dx * step / 6, y: y + dy * step / 6 }],
          });
        }
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      };

      await assertSlide(0);
      await swipe(-96, 0);
      await assertSlide(1);
      await swipe(96, 0);
      await assertSlide(0);
      await media.scrollIntoViewIfNeeded();
      const beforeScroll = await page.evaluate(() => scrollY);
      // Chromium can report the same rounded scrollY for several frames while
      // momentum is still active. A tap then stops the scroll instead of opening
      // the product, so observe scrollend from the start of the gesture.
      const gesture = await page.evaluateHandle(() => {
        const state = { ended: false };
        document.addEventListener("scrollend", () => { state.ended = true; }, { once: true });
        return state;
      });
      await swipe(0, -108);
      await page.waitForFunction((before) => scrollY > before, beforeScroll);
      await assertSlide(0);
      await page.waitForFunction((state) => state.ended, gesture);
      await gesture.dispose();
      await Promise.all([page.waitForURL(origin + shopPath(locale, product)), slides.nth(0).tap()]);
    } finally {
      await context.close();
    }
  }
});

test("the detail viewer cycles through the photos and the illustration and restores keyboard focus", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    for (const product of ["wifigate-999", shutter]) {
      const { page, context } = await openShop(browser, origin, locale, 390, product);
      try {
        const rejectCookies = page.locator("[data-cookie-reject]");
        if (await rejectCookies.isVisible()) await rejectCookies.click();
        const gallery = page.locator(".shop-product-gallery");
        const slides = gallery.locator("[data-shop-zoom]");
        const thumbnail = slides.nth(2);
        const viewer = page.locator(".shop-viewer");
        const image = viewer.locator(".shop-viewer__image");
        const count = viewer.locator(".shop-viewer__count");
        const paths = detailPhotoPaths(product);
        const assertPhoto = async (index) => {
          assert.equal(await count.textContent(), `${index + 1} / 3`);
          await image.evaluate((photo) => photo.decode());
          assert.equal(await image.getAttribute("src"), origin + paths[index]);
          assert.equal(await image.getAttribute("alt"), await slides.nth(index).locator("img").getAttribute("alt"));
          assert.equal(await viewer.locator("[data-media-watermark], [data-shop-watermarked]").count(), 0);
        };
        const assertIllustration = async () => {
          const artwork = viewer.locator(".shop-gallery-illustration");
          assert.equal(await count.textContent(), "3 / 3");
          assert.equal(await artwork.isVisible(), true);
          assert.equal(await image.count(), 0, "The illustration contains no photo");
          assert.equal(await artwork.locator("img").getAttribute("src"), await thumbnail.locator("img").getAttribute("src"));
          assert.equal(await artwork.innerText(), await thumbnail.locator(".shop-gallery-illustration").innerText());
        };
        await thumbnail.press("Enter");
        assert.equal(await viewer.isVisible(), true);
        await assertIllustration();
        await viewer.locator(".shop-gallery-illustration").click();
        assert.equal(await viewer.evaluate((dialog) => dialog.classList.contains("is-zoomed")), true);
        await viewer.locator(".shop-gallery-illustration").click();
        assert.equal(await viewer.evaluate((dialog) => dialog.classList.contains("is-zoomed")), false);
        const forward = locale === "he" ? "ArrowLeft" : "ArrowRight";
        await page.keyboard.press(forward);
        await assertPhoto(0);
        await page.keyboard.press(forward);
        await assertPhoto(1);
        await viewer.locator("[data-shop-viewer-step='1']").click();
        await assertIllustration();
        await viewer.locator("[data-shop-viewer-step='-1']").click();
        await assertPhoto(1);
        await page.keyboard.press(forward);
        await assertIllustration();
        await page.keyboard.press("Escape");
        assert.equal(await viewer.isVisible(), false);
        assert.equal(await thumbnail.evaluate((element) => element === document.activeElement), true);
      } finally {
        await context.close();
      }
    }
  }
});

test("the Manager card opens its localized page and keeps its cart button separate", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    for (const width of [390, 1440]) {
      const { page, context } = await openShop(browser, origin, locale, width);
      try {
        const catalog = origin + shopPath(locale);
        const managerUrl = origin + (locale === "he" ? "/he" : "") + "/wifigate-manager/";
        const rejectCookies = page.locator("[data-cookie-reject]");
        if (await rejectCookies.isVisible()) await rejectCookies.click();
        const card = page.locator("[data-business='manager']");
        const detailsLink = card.locator(".shop-actions__details");
        await card.locator("[data-shop-cart]").click();
        assert.equal(page.url(), catalog);
        assert.equal(await page.locator(".site-cart__drawer").isVisible(), true);
        assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-manager", quantity: 1 }]);
        await page.keyboard.press("Escape");
        // Locator clicks wait for the element to stop moving and verify
        // that the drawer or a sticky header is not covering the target.
        await card.locator(".shop-business-card__description").click();
        assert.equal(page.url(), catalog, "Only the artwork and the details link open Manager, as on the product cards");
        const media = card.locator(".shop-business-card__media-link");
        await Promise.all([page.waitForURL(managerUrl), media.click()]);
        await page.goto(catalog);
        await Promise.all([page.waitForURL(managerUrl), detailsLink.press("Enter")]);
      } finally {
        await context.close();
      }
    }
  }
});

test("product keyboard navigation, native accordions and deep-route header cart remain usable without ordering", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    const { page, context, pageErrors, localFailures, writes } = await openShop(browser, origin, locale, 390, "wifigate-roller-shutter");
    try {
      const summary = page.locator("details.shop-accordion").filter({ has: page.locator(".shop-specs") }).locator("summary");
      const before = await summary.evaluate((element) => element.parentElement.open);
      assert.equal(before, false, "Technical specifications start collapsed");
      await summary.focus();
      await page.keyboard.press("Enter");
      assert.equal(await summary.evaluate((element) => element.parentElement.open), !before);
      await page.keyboard.press("Space");
      assert.equal(await summary.evaluate((element) => element.parentElement.open), before);
      assert.equal(await page.locator(".site-cart__count").isHidden(), true);
      assert.equal(await page.locator(".shop-purchase:visible").count(), 0);
      const cart = page.locator(".site-cart__trigger");
      await cart.focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.locator(".site-cart__drawer").isVisible(), true);
      assert.equal(await page.locator(".site-cart__checkout").isDisabled(), true, "An empty cart cannot continue");
      await page.keyboard.press("Escape");
      assert.equal(await page.locator(".site-cart__drawer").isHidden(), true);
      assert.equal(await cart.evaluate((element) => element === document.activeElement), true);
      await page.locator(".nav__toggle").focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.locator(".nav__toggle").getAttribute("aria-expanded"), "true");
      const home = locale === "he" ? "/he/" : "/";
      assert.equal(await page.locator(".topbar-nav .nav__contact-link").getAttribute("href"), `${home}#get-in-touch`);
      await page.locator(".nav__toggle").click();
      await page.locator("#language-button").focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.locator("#language-button").getAttribute("aria-expanded"), "true");
      const nextLocale = locale === "he" ? "en" : "he";
      await page.locator(`.language-selector__option[data-lang='${nextLocale}']`).click();
      await page.waitForURL(origin + shopPath(nextLocale, "wifigate-roller-shutter"));
      assert.equal(await page.locator(".shop-product-detail").getAttribute("data-product"), "wifigate-roller-shutter");
      assert.deepEqual(writes, []);
      assert.deepEqual(localFailures, []);
      assert.deepEqual(pageErrors, []);
    } finally { await context.close(); }
  }
});

// The cart drawer's order button leads to the order page of the page's
// language (js/shop-order.js). Stubs installed before that navigation are
// lost, so `stub` is installed once the order page is ready.
async function continueToOrder(page, origin, locale, stub) {
  const checkout = page.locator(".site-cart__checkout");
  if (!(await checkout.isVisible())) await page.locator(".site-cart__trigger").click();
  await checkout.click();
  await page.waitForURL(`${origin}${locale === "en" ? "" : `/${locale.toLowerCase()}`}/shop/order/`);
  await page.waitForSelector(".shop-order__layout:not([hidden]), .shop-order__empty:not([hidden])");
  if (stub) await page.evaluate(stub);
  return { submit: page.locator(".shop-order__submit"), status: page.locator(".shop-order__status"), form: page.locator("#shop-order-form") };
}
// Records every URL passed to window.open, as a blocked pop-up would.
function captureInquiries() {
  window.inquiries = [];
  window.open = (url) => { if (url) window.inquiries.push(url); return null; };
}

test("a WIFIGATE ALL M-only cart opens a WhatsApp inquiry in English and Hebrew", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    const { page, context, writes, shopApi } = await openShop(browser, origin, locale, 390, "wifigate-999");
    try {
      await page.locator(".shop-purchase").click();
      assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-999", quantity: 1 }]);
      const { submit } = await continueToOrder(page, origin, locale, () => {
        window.opened = [];
        window.open = (url, target, features) => { window.opened.push({ url, target, features }); if (url) window.inquiryUrl = url; return null; };
      });
      assert.equal(await page.locator("#shop-order-form").count(), 0, "Without the shop API there is no details form");
      await submit.click();
      const inquiry = new URL(await page.waitForFunction(() => window.inquiryUrl).then((handle) => handle.jsonValue()));
      assert.equal(inquiry.origin + inquiry.pathname, "https://wa.me/972553092029");
      assert.match(inquiry.searchParams.get("text"), /WIFIGATE ALL M × 1/);
      assert.doesNotMatch(inquiry.searchParams.get("text"), /S[0-9A-HJKMNP-TV-Z]{11}/, "Without a recorded order there is no order number");
      assert.deepEqual(shopApi.filter(({ method }) => method === "POST"), [], "Without the shop API checkout records nothing");
      assert.deepEqual(await page.evaluate(() => window.opened.map(({ target, features }) => [target, features])), [["_blank", "noopener"]], "Only the plain WhatsApp link opens");
      assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-999", quantity: 1 }], "The cart stays until an order is recorded");
      assert.deepEqual(writes, []);
    } finally { await context.close(); }
  }
});

test("remote support joins the controller as an asterisked cart item and WhatsApp line", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    const { page, context, writes } = await openShop(browser, origin, locale, 390, "wifigate-private-home");
    try {
      const rejectCookies = page.locator("[data-cookie-reject]");
      if (await rejectCookies.isVisible()) await rejectCookies.click();
      await page.locator(".shop-purchase").click();
      await page.keyboard.press("Escape");
      await page.locator("[data-shop-rf] input[value='rf']").check({ force: true });
      await page.locator(".shop-purchase").click();
      assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [
        { productId: "wifigate-private-home", quantity: 1 },
        { productId: "wifigate-private-home-rf", quantity: 1 },
      ], "With and without remote support stay separate items of the same controller");
      const rfItem = page.locator(".site-cart__item[data-product='wifigate-private-home-rf']");
      assert.equal(await rfItem.locator(".site-cart__item-name").textContent(), "WIFIGATE Private home *");
      assert.match(await rfItem.locator(".site-cart__item-rf").textContent(), /^\* .*433\.92MHz/);
      assert.equal(await page.locator(".site-cart__item[data-product='wifigate-private-home'] .site-cart__item-rf").count(), 0);
      const { submit } = await continueToOrder(page, origin, locale, captureInquiries);
      const summary = page.locator(".shop-order-item[data-product='wifigate-private-home-rf']");
      assert.equal(await summary.locator(".shop-order-item__name").textContent(), "WIFIGATE Private home *");
      assert.match(await summary.locator(".shop-order-item__note").first().textContent(), /^\* .*433\.92MHz/);
      await submit.click();
      const text = new URL(await page.waitForFunction(() => window.inquiries[0]).then((handle) => handle.jsonValue())).searchParams.get("text");
      assert.match(text, /• WIFIGATE Private home × 1 /);
      assert.match(text, /• WIFIGATE Private home \* × 1 .*\(\* .*433\.92MHz.*\)/);
      assert.deepEqual(writes, []);
    } finally { await context.close(); }
  }
});

test("saved Large models stay sold out without live stock and are never added, resized or ordered", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context, writes } = await openShop(browser, origin, "he", 390);
  t.after(() => context.close());
  const saved = [...future.flatMap((id) => [`${id}:3`, `${id}-rf:5`]), "wifigate-work:2"];
  await context.addCookies([{ name: "wifigate_cart", value: encodeURIComponent(saved.join(",")), url: origin }]);
  await page.reload();
  await page.waitForFunction(() => Boolean(window.WIFIGATE_CART));
  // Without live availability a saved Large model is kept (no remote variant
  // exists) and shown as sold out; only live stock may remove it.
  const catalogOrder = await page.evaluate(() => window.WIFIGATE_CART.products.map(({ id }) => id));
  const expected = [...future.map((productId) => ({ productId, quantity: 3 })), { productId: "wifigate-work", quantity: 2 }]
    .sort((a, b) => catalogOrder.indexOf(a.productId) - catalogOrder.indexOf(b.productId));
  assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), expected);
  await page.evaluate((ids) => {
    for (const productId of ids) {
      window.WIFIGATE_CART.addItem({ productId });
      window.WIFIGATE_CART.setQuantity(productId, 7);
    }
  }, future);
  assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), expected);
  await page.locator(".site-cart__trigger").click();
  for (const productId of future) {
    const row = page.locator(`.site-cart__item[data-product='${productId}']`);
    assert.match(await row.locator(".site-cart__item-note").textContent(), /אזל מהמלאי.*3/);
    assert.equal(await row.locator(".site-cart__quantity").count(), 0);
  }
  const { submit } = await continueToOrder(page, origin, "he", captureInquiries);
  for (const productId of future) {
    const row = page.locator(`.shop-order-item[data-product='${productId}']`);
    assert.equal(await row.getAttribute("class"), "shop-order-item shop-order-item--sold-out");
    assert.match(await row.locator(".shop-order-item__note--sold-out").textContent(), /אזל מהמלאי/);
  }
  await submit.click();
  const message = new URL(await page.waitForFunction(() => window.inquiries[0]).then((handle) => handle.jsonValue())).searchParams.get("text");
  assert.match(message, /WIFIGATE Work M × 2/);
  assert.doesNotMatch(message, / L × /, "No L model is ordered");
  const cookie = decodeURIComponent((await context.cookies()).find(({ name }) => name === "wifigate_cart").value);
  for (const productId of future) assert.match(cookie, new RegExp(`(^|,)${productId}:3(,|$)`), "The cookie keeps saved Large models");
  assert.deepEqual(writes, []);
});

test("live stock removes a sold-out saved Large model from the cookie and keeps one in stock", async (t) => {
  const { origin, browser } = await startSite(t);
  const api = availabilityReply(liveStock({ "wifigate-building-large": { available: false, max: 0 }, "wifigate-work-large": { available: true, max: 5 } }));
  const { page, context, shopApi } = await openShop(browser, origin, "en", 390, undefined, { api });
  t.after(() => context.close());
  await context.addCookies([{ name: "wifigate_cart", value: encodeURIComponent("wifigate-building-large:3,wifigate-work:1,wifigate-work-large:2"), url: origin }]);
  await page.reload();
  await page.waitForFunction(() => window.WIFIGATE_CART?.getItems().length === 2);
  assert.ok(shopApi.some(({ method }) => method === "GET"));
  assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-work", quantity: 1 }, { productId: "wifigate-work-large", quantity: 2 }]);
  const cookie = decodeURIComponent((await context.cookies()).find(({ name }) => name === "wifigate_cart").value);
  assert.equal(cookie, "wifigate-work:1,wifigate-work-large:2");
});

test("a saved Roller shutter remains readable but is excluded from WhatsApp inquiries", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context, writes } = await openShop(browser, origin, "he", 390, shutter);
  t.after(() => context.close());
  await context.addCookies([{ name: "wifigate_cart", value: encodeURIComponent(`${shutter}:3`), url: origin }]);
  await page.reload();
  await page.waitForFunction(() => Boolean(window.WIFIGATE_CART));
  await page.evaluate((id) => {
    window.WIFIGATE_CART.addItem({ productId: id });
    window.WIFIGATE_CART.setQuantity(id, 6);
  }, shutter);

  await page.locator(".site-cart__trigger").click();
  const row = page.locator(`.site-cart__item[data-product='${shutter}']`);
  assert.match(await row.locator(".site-cart__item-note").textContent(), /אזל מהמלאי.*3/);
  assert.equal(await row.locator(".site-cart__quantity button").count(), 0);
  const checkout = page.locator(".site-cart__checkout");
  assert.equal(await checkout.isDisabled(), true, "A cart of sold-out items cannot continue to the order page");
  const shopUrl = page.url();
  await checkout.dispatchEvent("click");
  await page.waitForTimeout(200);
  assert.equal(page.url(), shopUrl);

  await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-999" }));
  const { submit } = await continueToOrder(page, origin, "he", captureInquiries);
  assert.match(await page.locator(`.shop-order-item[data-product='${shutter}'] .shop-order-item__note--sold-out`).textContent(), /אזל מהמלאי/);
  await submit.click();
  const url = await page.waitForFunction(() => window.inquiries[0]).then((handle) => handle.jsonValue());
  const message = new URL(url).searchParams.get("text");
  assert.match(message, /WIFIGATE ALL M × 1/);
  assert.doesNotMatch(message, /Roller shutter/);
  assert.ok((await context.cookies()).some(({ name, value }) => name === "wifigate_cart" && decodeURIComponent(value).includes(`${shutter}:3`)));
  await page.locator(".shop-order__edit").click();
  await page.locator(`.site-cart__item[data-product='${shutter}'] .site-cart__remove`).click();
  assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-999", quantity: 1 }]);
  assert.equal(await page.locator(`.shop-order-item[data-product='${shutter}']`).count(), 0, "The order summary follows the drawer");
  assert.deepEqual(writes, []);
});

test("Arabic shop pages use localized right-to-left product content", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const product of [undefined, ...products]) {
    const { page, context, pageErrors, localFailures, writes } = await openShop(browser, origin, "ar", 390, product);
    try {
      await assertSharedCatalog(page, "ar", 390, product);
      assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
      assert.equal(await page.locator(product ? ".shop-product-detail" : ".shop-main").evaluate((element) => getComputedStyle(element).direction), "rtl");
      assert.deepEqual(pageErrors, []);
      assert.deepEqual(localFailures, []);
      assert.deepEqual(writes, []);
    } finally { await context.close(); }
  }
});

// Live availability from /api/v1/shop/availability (js/shop-stock.js).
const liveStock = (overrides = {}) => ({
  configured: true,
  products: { ...Object.fromEntries(products.flatMap((id) => [id, `${id}-rf`]).map((id) => [id, { available: true, max: 50 }])), ...overrides },
});
const availabilityReply = (body, status = 200) => (request) => (request.method() === "GET" ? { status, body } : undefined);
// Records the blank WhatsApp tab opened in the click and where it is sent.
function capturePopup() {
  window.inquiries = [];
  window.open = (url) => {
    if (url) { window.inquiries.push(url); return null; }
    window.popup = { closed: false, opener: {}, close() { this.closed = true; }, location: { set href(value) { window.inquiries.push(value); } } };
    return window.popup;
  };
}

test("live availability swaps sold-out badges and cart controls in the catalog and on product pages", async (t) => {
  const { origin, browser } = await startSite(t);
  const api = availabilityReply(liveStock({ "wifigate-private-home": { available: false, max: 0 }, "wifigate-private-home-rf": { available: false, max: 0 }, "wifigate-building-large": { available: true, max: 3 } }));
  {
    const { page, context, shopApi, pageErrors } = await openShop(browser, origin, "en", 1440, undefined, { api });
    try {
      const large = page.locator(".shop-product-card[data-product='wifigate-building-large']");
      await large.locator("[data-shop-cart]").waitFor({ state: "visible" });
      assert.equal(await large.locator(".shop-sold-out").isVisible(), false);
      const home = page.locator(".shop-product-card[data-product='wifigate-private-home']");
      assert.equal(await home.locator(".shop-sold-out").isVisible(), true);
      assert.equal(await home.locator("[data-shop-cart]").isVisible(), false);
      assert.equal(await page.locator(".shop-product-card[data-product='wifigate-roller-shutter'] [data-shop-cart]").isVisible(), true, "Live stock overrides the static shutter flag");
      assert.equal(await page.locator("[data-business='manager'] [data-shop-cart]").isVisible(), true, "Subscriptions are never sold out");
      await large.locator("[data-shop-cart]").click();
      await page.evaluate(() => { window.WIFIGATE_CART.setQuantity("wifigate-building-large", 7); window.WIFIGATE_CART.addItem({ productId: "wifigate-private-home" }); });
      assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-building-large", quantity: 3 }], "The cart caps a product at its live maximum and refuses sold-out products");
      assert.equal(await page.locator(".site-cart__item[data-product='wifigate-building-large'] .site-cart__quantity button").last().isDisabled(), true);
      assert.equal(shopApi.filter(({ method }) => method === "GET").length, 1, "One availability request per page view");
      // A saved Large model survives a reload while 16.1 stock exists.
      await page.reload();
      await page.waitForFunction(() => window.WIFIGATE_CART?.getItems().length === 1);
      assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-building-large", quantity: 3 }]);
      assert.deepEqual(pageErrors, []);
    } finally { await context.close(); }
  }
  {
    const { page, context } = await openShop(browser, origin, "he", 390, "wifigate-building-large", { api });
    try {
      await page.locator(".shop-purchase").waitFor({ state: "visible" });
      assert.equal(await page.locator(".shop-product-info .shop-sold-out").isVisible(), false);
      assert.equal(await page.locator(".shop-plan-picker").isVisible(), true);
      assert.equal(await page.locator(".shop-availability").isVisible(), true);
      assert.match(await page.locator(".shop-product-info__hardware").textContent(), /16\.1/, "The 16.1 note stays");
      await page.locator(".shop-plan-picker input[value='wifigate-manager']").check({ force: true });
      await page.locator(".shop-purchase").click();
      assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-building-large", quantity: 1 }, { productId: "wifigate-manager", quantity: 1 }]);
    } finally { await context.close(); }
  }
  {
    const { page, context } = await openShop(browser, origin, "en", 390, "wifigate-private-home", { api });
    try {
      await page.locator(".shop-product-info .shop-sold-out").waitFor({ state: "visible" });
      assert.equal(await page.locator(".shop-purchase, [data-shop-rf], .shop-plan-picker, .shop-availability").evaluateAll((elements) => elements.filter((element) => !element.hidden).length), 0);
    } finally { await context.close(); }
  }
});

test("Sensitive area S and M are sold only together with L, also when the API counts older boards", async (t) => {
  const { origin, browser } = await startSite(t);
  const soldOut = { available: false, max: 0 };
  const states = (page) => page.evaluate(() => ["-small", "", "-large"].map((size) => {
    const card = document.querySelector(`.shop-product-card[data-product='wifigate-sensitive-area${size}']`);
    return !card.querySelector("[data-shop-cart]").hidden;
  }));
  for (const [overrides, expected] of [
    [{ "wifigate-sensitive-area": soldOut, "wifigate-sensitive-area-large": soldOut }, false],
    [{}, true],
  ]) {
    const { page, context, shopApi } = await openShop(browser, origin, "en", 1440, undefined, { api: availabilityReply(liveStock(overrides)) });
    try {
      // Building L starts sold out, so its button shows that the answer arrived.
      await page.locator(".shop-product-card[data-product='wifigate-building-large'] [data-shop-cart]").waitFor({ state: "visible" });
      assert.equal(shopApi.length, 1);
      assert.deepEqual(await states(page), [expected, expected, expected]);
      const added = await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-sensitive-area-small" }).length);
      assert.equal(added, expected ? 1 : 0);
    } finally { await context.close(); }
  }
});

test("the cart and order display local estimates and retain the USD total", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const [locale, arranged] of [["en", "To be arranged with our team"], ["he", "יתואם מול הצוות"]]) {
    const { page, context, pageErrors } = await openShop(browser, origin, locale, 390, undefined, { api: availabilityReply({ configured: false }) });
    try {
      const amount = (dollars) => displayPrice(dollars, defaultCurrency(locale));
      const total = page.locator(".site-cart__subtotal strong");
      await page.evaluate(() => { window.WIFIGATE_CART.addItem({ productId: "wifigate-manager" }); window.WIFIGATE_CART.open(); });
      assert.equal(await total.textContent(), arranged, "A subscription alone has no shop price");
      await page.evaluate(() => {
        window.WIFIGATE_CART.addItem({ productId: "wifigate-building", quantity: 2 });
        window.WIFIGATE_CART.addItem({ productId: "wifigate-private-home-rf" });
      });
      assert.deepEqual(await page.locator(".site-cart__item-price").allTextContents(), [amount(149), amount(778)], "Remote support costs the same");
      assert.equal(await total.textContent(), amount(927));
      await page.goto(origin + shopPath(locale).replace(/shop\/$/, "shop/order/"));
      await page.locator(".shop-order__layout").waitFor({ state: "visible" });
      assert.deepEqual(await page.locator(".shop-order-item__quantity strong").allTextContents(), [amount(149), amount(778)]);
      assert.equal(await page.locator(".shop-order__price strong").textContent(), amount(927));
      const dollars = page.locator(".shop-order__usd-total strong");
      assert.equal(await dollars.isVisible(), true);
      assert.equal(await dollars.textContent(), "$927");
      await page.evaluate(() => window.WIFIGATE_CART.setQuantity("wifigate-building", 4));
      assert.equal(await page.locator(".shop-order__price strong").textContent(), amount(1705), "The order page follows the cart");
      assert.equal(await dollars.textContent(), "$1,705");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      assert.deepEqual(pageErrors, []);
    } finally { await context.close(); }
  }
});

test("an unconfigured inventory or a missing API keeps the static sold-out state", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const api of [availabilityReply({ configured: false }), availabilityReply({ error: { code: "NOT_FOUND" } }, 404)]) {
    const { page, context, shopApi } = await openShop(browser, origin, "en", 1440, undefined, { api });
    try {
      await page.waitForFunction(() => document.readyState === "complete");
      await expectEventually(() => shopApi.length === 1);
      await page.waitForTimeout(100);
      assert.deepEqual(await page.locator(".shop-sold-out:visible").evaluateAll((labels) => labels.map((label) => label.closest("[data-product]").dataset.product)), [...soldOutProducts]);
      assert.equal(await page.evaluate(() => { window.WIFIGATE_CART.addItem({ productId: "wifigate-building-large" }); return window.WIFIGATE_CART.getItems().length; }), 0);
      // An answered but unconfigured inventory still records the order
      // (untracked); a missing API keeps the plain WhatsApp link.
      const answered = api({ method: () => "GET" }).status === 200;
      await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-999" }));
      const { submit } = await continueToOrder(page, origin, "en", capturePopup);
      await submit.click();
      const url = await page.waitForFunction(() => window.inquiries[0]).then((handle) => handle.jsonValue());
      assert.match(new URL(url).searchParams.get("text"), /WIFIGATE ALL M × 1/);
      assert.equal(shopApi.filter(({ method }) => method === "POST").length, answered ? 1 : 0);
      assert.equal(await page.evaluate(() => Boolean(window.popup)), answered, "A blank tab opens only when the order is recorded");
    } finally { await context.close(); }
  }
});

async function expectEventually(check, timeout = 5000) {
  const end = Date.now() + timeout;
  while (!check()) {
    if (Date.now() > end) throw new Error("Condition not met");
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

test("the order page waits for shipping support before offering checkout", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context, shopApi } = await openShop(browser, origin, "he", 390);
  t.after(() => context.close());
  let finish;
  const delayed = new Promise((resolve) => { finish = resolve; });
  await page.route("**/api/v1/shop/availability", async (route) => {
    await delayed;
    await route.fulfill({ headers: CORS, json: { configured: false, shippingVersion: 1 } });
  });
  // Outside the shop the drawer's order button does not wait for the API.
  await page.goto(origin + "/he/");
  await page.waitForFunction(() => Boolean(window.WIFIGATE_CART));
  await page.evaluate(() => {
    window.WIFIGATE_CART.addItem({ productId: "wifigate-stay" });
    window.WIFIGATE_CART.open();
  });
  const checkout = page.locator(".site-cart__checkout");
  assert.equal(await checkout.isDisabled(), false);
  await checkout.click();
  await page.waitForURL(origin + "/he/shop/order/");
  const loading = page.locator(".shop-order__loading");
  await loading.waitFor({ state: "visible" });
  assert.equal(await loading.getAttribute("role"), "status");
  assert.equal(await page.locator(".shop-order__layout").isHidden(), true, "Nothing can be ordered before the API answers");
  finish();
  await page.locator("#shop-order-form").waitFor({ state: "visible" });
  assert.equal(await loading.isHidden(), true);
  assert.equal(shopApi.some(({ method }) => method === "POST"), false);
});

test("shipping is collected before the order, kept private and retried with the same order number", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["he", "en"]) {
    let attempts = 0;
    const api = (request) => {
      if (request.method() === "GET") return { body: { ...liveStock(), shippingVersion: 1 } };
      if (++attempts === 1) return { status: 503 };
      return { status: 200, body: { order: { id: request.postDataJSON().orderId } } };
    };
    const { page, context, shopApi, pageErrors } = await openShop(browser, origin, locale, locale === "he" ? 320 : 1440, undefined, { api });
    try {
      const orders = () => shopApi.filter(({ method }) => method === "POST").map(({ body }) => body);
      await page.locator("[data-shop-cart=wifigate-stay]").click();
      await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-manager" }));
      const { submit, status, form } = await continueToOrder(page, origin, locale, capturePopup);
      const field = (name) => form.locator(`[name="${name}"]`);
      assert.equal(await form.isVisible(), true);
      assert.equal(await field("country").locator("option").count(), 244, "243 countries and an empty choice");
      for (const code of ["CU", "IQ", "IR", "KP", "LB", "SY"]) assert.equal(await field("country").locator(`option[value="${code}"]`).count(), 0, `The shop does not deliver to ${code}`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, "The order page does not scroll sideways");
      assert.equal(await submit.getAttribute("form"), "shop-order-form");
      await submit.click();
      assert.equal(await field("firstName").evaluate((input) => input.validity.valueMissing), true);
      await field("firstName").fill("  Sample  ");
      // Editing the cart in the drawer keeps the entered details.
      await page.locator(".shop-order__edit").click();
      assert.equal(await page.locator(".site-cart__items").isVisible(), true);
      await page.keyboard.press("Escape");
      assert.equal(await field("firstName").inputValue(), "  Sample  ");
      await field("country").selectOption("IL");
      await field("phone").fill("555");
      for (const invalid of ["test@example", "test@example.c", "test..sample@example.org", ".test@example.org"]) {
        await field("email").fill(invalid);
        assert.equal(await field("email").evaluate((input) => input.validity.patternMismatch), true);
      }
      await field("city").fill("Example Town");
      await field("street").fill("Test Street 12");
      await submit.click();
      assert.equal(await field("phone").evaluate((input) => input.validity.patternMismatch), true);
      assert.equal(await page.evaluate(() => Boolean(window.popup)), false, "Validation precedes popup and POST");
      assert.equal(orders().length, 0);
      await field("phone").fill("+1 (202) 555-0123");
      await field("email").fill("test@example.org");
      await field("addressLine2").fill("Unit 2");
      await field("notes").fill("Ring once");
      await submit.click();
      await status.waitFor({ state: "visible" });
      assert.equal(await page.evaluate(() => window.popup.closed), true);
      assert.deepEqual(await page.evaluate(() => window.inquiries), []);
      assert.equal(await field("notes").inputValue(), "Ring once", "A failed POST preserves the form");
      assert.deepEqual(orders()[0].shipping, {
        firstName: "Sample", lastName: "", phone: "+1 (202) 555-0123", email: "test@example.org", country: "IL",
        city: "Example Town", street: "Test Street 12", addressLine2: "Unit 2", region: "", postalCode: "", notes: "Ring once",
      });
      assert.equal(orders()[0].items.length, 2);
      const stored = await page.evaluate(() => [document.cookie, JSON.stringify(localStorage), JSON.stringify(sessionStorage)].join(" "));
      assert.doesNotMatch(decodeURIComponent(stored), /Sample|555-0123|test@example|Test Street|Ring once/);
      if (locale === "he") {
        // Leaving the page clears personal data; the retry keeps its order number.
        await page.reload();
        await form.waitFor({ state: "visible" });
        await page.evaluate(capturePopup);
        assert.equal(await field("email").inputValue(), "", "Reloading the page clears personal data");
        for (const [name, value] of Object.entries(orders()[0].shipping)) {
          if (name === "country") await field(name).selectOption(value);
          else if (value) await field(name).fill(value);
        }
      }
      await field("email").press("Enter");
      const url = new URL(await page.waitForFunction(() => window.inquiries[0]).then((handle) => handle.jsonValue()));
      assert.deepEqual(orders()[1], orders()[0]);
      assert.ok(url.searchParams.get("text").includes(orders()[0].orderId));
      assert.doesNotMatch(url.searchParams.get("text"), /Sample|555-0123|test@example|Test Street|Ring once/);
      assert.equal(await page.evaluate(() => window.WIFIGATE_CART.getItems().length), 0);
      await page.locator(".shop-order__done").waitFor({ state: "visible" });
      assert.match(await page.locator(".shop-order__number").textContent(), new RegExp(orders()[0].orderId));
      assert.equal(await form.isHidden(), true);
      assert.equal(await field("email").inputValue(), "");
      assert.equal(await page.evaluate(() => sessionStorage.length), 0, "A recorded order forgets its pending number");
      assert.deepEqual(pageErrors, []);
    } finally { await context.close(); }
  }
});

test("clearing the cart or submitting twice cannot change a shipment already in flight", async (t) => {
  const { origin, browser } = await startSite(t);
  const api = availabilityReply({ ...liveStock(), shippingVersion: 1 });
  const { page, context } = await openShop(browser, origin, "en", 390, undefined, { api });
  t.after(() => context.close());
  let posts = 0;
  let finish;
  const delayed = new Promise((resolve) => { finish = resolve; });
  await page.route("**/api/v1/shop/orders", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    posts++;
    await delayed;
    await route.fulfill({ status: 201, headers: CORS, json: { order: { id: route.request().postDataJSON().orderId } } });
  });
  await page.locator("[data-shop-cart=wifigate-stay]").click();
  const { submit, form } = await continueToOrder(page, origin, "en", capturePopup);
  await form.locator("[name=country]").selectOption("US");
  for (const [name, value] of Object.entries({ firstName: "Test", phone: "2025550123", email: "test@example.org", city: "Sample", street: "Test 1" })) {
    await form.locator(`[name="${name}"]`).fill(value);
  }
  await submit.click();
  await expectEventually(() => posts === 1);
  assert.equal(await submit.isDisabled(), true);
  assert.equal(await submit.getAttribute("aria-busy"), "true");
  assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.clear()), [{ productId: "wifigate-stay", quantity: 1 }]);
  await form.evaluate((element) => element.requestSubmit());
  finish();
  await page.waitForFunction(() => window.inquiries.length === 1);
  assert.equal(posts, 1);
  assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), []);
});

test("a subscription alone still skips shipping after the new checkout is enabled", async (t) => {
  const { origin, browser } = await startSite(t);
  const api = (request) => request.method() === "GET"
    ? { body: { configured: false, shippingVersion: 1 } }
    : { status: 201, body: { order: { id: request.postDataJSON().orderId } } };
  const { page, context, shopApi } = await openShop(browser, origin, "he", 390, undefined, { api });
  t.after(() => context.close());
  await page.locator("[data-shop-cart=wifigate-manager]").click();
  const { submit } = await continueToOrder(page, origin, "he", capturePopup);
  assert.equal(await page.locator(".shop-order__form").isHidden(), true);
  assert.equal(await page.locator(".shop-order__direct").isVisible(), true);
  await submit.click();
  await page.waitForFunction(() => window.inquiries.length === 1);
  const order = shopApi.find(({ method }) => method === "POST").body;
  assert.equal("shipping" in order, false);
  assert.deepEqual(order.items, [{ product: "wifigate-manager", quantity: 1 }]);
});

test("the privacy notice fits the cart and the order service, and sits above the button", async (t) => {
  const { origin, browser } = await startSite(t);
  const shipping = (request) => request.method() === "GET" ? { body: { configured: false, shippingVersion: 1 } } : undefined;
  for (const locale of ["he", "en", "ar"]) for (const [product, api, kind] of [
    ["wifigate-stay", shipping, "delivery"],
    ["wifigate-manager", shipping, "direct"],
    ["wifigate-stay", undefined, "direct"],
  ]) {
    const label = `${locale}/${product}/${api ? "service" : "no service"}`;
    const { page, context, pageErrors } = await openShop(browser, origin, locale, 320, undefined, { api });
    try {
      let shippingModule = false;
      page.on("request", (request) => { shippingModule ||= request.url().includes("/js/shop-shipping.js"); });
      await page.evaluate((productId) => window.WIFIGATE_CART.addItem({ productId }), product);
      const { submit, form } = await continueToOrder(page, origin, locale);
      if (kind === "delivery") await form.waitFor({ state: "visible" });
      else assert.equal(shippingModule, false, `${label}: the notice does not need the delivery module`);
      const shown = page.locator(".shop-order__privacy:visible");
      assert.equal(await shown.count(), 1, label);
      const notice = page.locator(`.shop-order__privacy--${kind}`);
      assert.equal(await notice.isVisible(), true, label);
      assert.ok((await notice.textContent()).includes(ORDER_COPY[locale][kind === "delivery" ? "privacyWho" : "privacyDirect"]), label);
      const link = notice.locator("a");
      assert.deepEqual([await link.getAttribute("href"), await link.getAttribute("target"), await link.getAttribute("rel")],
        [`${locale === "en" ? "" : `/${locale}`}/privacy-policy/`, "_blank", "noopener"], label);
      const [noticeBox, submitBox] = [await notice.boundingBox(), await submit.boundingBox()];
      assert.ok(noticeBox.y + noticeBox.height <= submitBox.y, `${label}: the notice is above the button`);
      assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth,
        ...[...document.querySelectorAll(".shop-order__privacy:not([hidden]) p, .shop-order-form__hint")].map((node) => node.scrollWidth - node.clientWidth)].filter((overflow) => overflow > 0)), [], `${label}: nothing is cut`);
      if (kind === "delivery") {
        const notes = form.locator("[name=notes]");
        const hint = page.locator(`#${await notes.getAttribute("aria-describedby")}`);
        assert.equal(await hint.textContent(), shippingCopy(locale).notesHint);
        assert.ok((await hint.boundingBox()).y >= (await notes.boundingBox()).y + (await notes.boundingBox()).height, `${label}: the hint is under the field`);
      }
      assert.deepEqual(pageErrors, []);
      if (process.env.SHOP_SCREENSHOTS) for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 920 });
        await mkdir(process.env.SHOP_SCREENSHOTS, { recursive: true });
        await page.locator(".shop-order__details").screenshot({ path: path.join(process.env.SHOP_SCREENSHOTS, `${locale}-${product}-${api ? "service" : "none"}-${width}.png`) });
      }
    } finally { await context.close(); }
  }
});

test("a recorded shop order adds its number to the WhatsApp message and empties the cart", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    const api = (request) => {
      if (request.method() === "GET") return { body: liveStock() };
      const body = request.postDataJSON();
      return { status: 201, body: { order: { id: body.orderId, status: "new", items: body.items.map((item) => ({ ...item, allocation: { "8.0": item.quantity } })), stockTracked: true, createdAt: "2026-12-18T10:00:00.000Z" } } };
    };
    const { page, context, shopApi } = await openShop(browser, origin, locale, 390, "wifigate-private-home", { api });
    try {
      await page.locator(".shop-purchase").click();
      await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-manager" }));
      // Orders are recorded only after the availability endpoint answered.
      const { submit } = await continueToOrder(page, origin, locale, capturePopup);
      await submit.click();
      const url = await page.waitForFunction(() => window.inquiries[0]).then((handle) => handle.jsonValue());
      const lines = new URL(url).searchParams.get("text").split("\n");
      const order = shopApi.find(({ method }) => method === "POST").body;
      assert.match(order.orderId, /^S[0-9A-HJKMNP-TV-Z]{11}$/);
      assert.deepEqual(order.items, [{ product: "wifigate-private-home", quantity: 1 }, { product: "wifigate-manager", quantity: 1 }]);
      assert.equal(order.language, locale);
      assert.equal(lines.at(-1), `${locale === "he" ? "מספר הזמנה" : "Order number"}: ${order.orderId}`);
      assert.equal(await page.evaluate(() => window.popup.opener), null, "The WhatsApp tab cannot reach the shop");
      await page.waitForFunction(() => window.WIFIGATE_CART.getItems().length === 0);
      assert.equal(await page.evaluate(() => window.inquiries.length), 1);
      const done = page.locator(".shop-order__done");
      await done.waitFor({ state: "visible" });
      assert.equal(await done.evaluate((element) => document.activeElement === element), true, "Focus moves to the confirmation");
      assert.equal(await page.locator(".shop-order__number").textContent(), lines.at(-1));
      assert.equal(await page.locator(".shop-order__whatsapp").getAttribute("href"), url);
      assert.equal(await done.locator("h1").textContent(), ORDER_COPY[locale].doneTitle);
      assert.equal(await done.locator(".shop-order__request-note").textContent(), ORDER_COPY[locale].requestNote);
      assert.ok(await done.locator(".shop-order__request-note").isVisible(), "The confirmation says that nothing was bought yet");
      assert.equal(await page.locator(".shop-order__hero").isHidden(), true);
    } finally { await context.close(); }
  }
});

for (const sharedPool of [false, true]) test(`an order refused as out of stock keeps the cart, closes the tab and says so politely${sharedPool ? " (shared board pool still looks available)" : ""}`, async (t) => {
  const { origin, browser } = await startSite(t);
  let stock = liveStock();
  const api = (request) => {
    if (request.method() === "GET") return { body: stock };
    // Products share board pools: the refreshed per-product answer may still
    // look available, yet the refused product must show as sold out.
    if (!sharedPool) stock = liveStock({ "wifigate-work": { available: false, max: 0 } });
    return { status: 409, body: { error: { code: "OUT_OF_STOCK", message: "Out of stock", details: { products: ["wifigate-work"] } } } };
  };
  const { page, context, shopApi } = await openShop(browser, origin, "he", 390, "wifigate-work", { api });
  t.after(() => context.close());
  await page.locator(".shop-purchase").click();
  await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-999" }));
  const { submit, status } = await continueToOrder(page, origin, "he", capturePopup);
  const reads = () => shopApi.filter(({ method }) => method === "GET").length;
  const readsBefore = reads();
  await submit.click();
  await status.waitFor({ state: "visible" });
  assert.equal(await status.getAttribute("role"), "status");
  assert.match(await status.textContent(), /אזלו הרגע/);
  assert.equal(await page.evaluate(() => window.popup.closed), true);
  assert.deepEqual(await page.evaluate(() => window.inquiries), []);
  assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-work", quantity: 1 }, { productId: "wifigate-999", quantity: 1 }]);
  assert.match(await page.locator(".shop-order-item[data-product='wifigate-work'] .shop-order-item__note--sold-out").textContent(), /אזל מהמלאי/);
  assert.equal(reads(), readsBefore + 1, "Availability is refreshed after the refusal");
  // Retrying sends only what is still available, under a new order number.
  assert.equal(await submit.isDisabled(), false);
  await submit.click();
  await expectEventually(() => shopApi.filter(({ method }) => method === "POST").length === 2);
  const [first, second] = shopApi.filter(({ method }) => method === "POST").map(({ body }) => body);
  assert.deepEqual(second.items, [{ product: "wifigate-999", quantity: 1 }]);
  assert.notEqual(second.orderId, first.orderId);
});

async function fillCouponDelivery(form, country = "IL") {
  await form.locator("[name=country]").selectOption(country);
  for (const [name, value] of Object.entries({ firstName: "Test", phone: "0501234567", email: "test@example.org", city: "Sample", street: "Test 1" })) {
    await form.locator(`[name="${name}"]`).fill(value);
  }
}

test("a manual currency follows the visitor across languages, products and reloads until reset", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context, pageErrors } = await openShop(browser, origin, "he", 390, undefined, { timezoneId: "UTC" });
  t.after(() => context.close());
  const picker = page.locator("main select[data-shop-currency]");
  const drawer = page.locator(".site-cart__drawer select[data-shop-currency]");
  const amounts = page.locator(".shop-price:visible");
  const check = async (choice, currency, ids = products) => {
    assert.equal(await picker.inputValue(), choice);
    assert.equal(await drawer.inputValue(), choice);
    assert.deepEqual(await amounts.allTextContents(), ids.map((id) => catalogPrice(id, currency)));
  };
  await check("auto", "ILS");
  await picker.selectOption("EUR");
  await check("EUR", "EUR");
  await page.goto(origin + shopPath("en", "wifigate-stay"));
  await check("EUR", "EUR", ["wifigate-stay"]);
  await picker.selectOption("JPY");
  await page.reload();
  await check("JPY", "JPY", ["wifigate-stay"]);
  await picker.selectOption("auto");
  await check("auto", "USD", ["wifigate-stay"]);
  await page.goto(origin + shopPath("he"));
  await check("auto", "ILS");
  assert.deepEqual(pageErrors, []);
});

test("time zone and delivery country never override the language or selected currency", async (t) => {
  const { origin, browser } = await startSite(t);
  const api = (request) => request.method() === "GET"
    ? { body: { configured: false, shippingVersion: 1 } }
    : { status: 201, body: { order: { id: request.postDataJSON().orderId } } };
  for (const [locale, timezoneId, width, initial] of [["en", "Asia/Jerusalem", 1440, "USD"], ["he", "UTC", 390, "ILS"]]) {
    const { page, context, pageErrors, shopApi } = await openShop(browser, origin, locale, width, undefined, { api, timezoneId });
    try {
      assert.deepEqual(await page.locator(".shop-main .shop-price:visible").allTextContents(), products.map((id) => catalogPrice(id, initial)));
      await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-stay" }));
      assert.equal(await page.locator(".site-cart__subtotal strong").textContent(), displayPrice(149, initial));
      const { submit, form } = await continueToOrder(page, origin, locale, capturePopup);
      const picker = page.locator("main select[data-shop-currency]");
      const shown = () => page.evaluate(() => [".shop-order-item__quantity strong", ".shop-order__price strong", ".site-cart__item-price", ".site-cart__subtotal strong"]
        .map((selector) => document.querySelector(selector).textContent));
      for (const choice of ["auto", "EUR", "USD", "ILS", "auto"]) {
        if (await picker.inputValue() !== choice) await picker.selectOption(choice);
        const amount = displayPrice(149, choice === "auto" ? initial : choice);
        for (const country of ["IL", "US", "", "IL"]) {
          await form.locator("[name=country]").selectOption(country);
          assert.equal(await picker.inputValue(), choice);
          assert.deepEqual(await shown(), Array(4).fill(amount), `${locale} in ${timezoneId}: ${choice}, delivery to ${country || "no country yet"}`);
          assert.equal(await page.locator(".shop-order__usd-total strong").textContent(), "$149");
        }
      }
      await fillCouponDelivery(form);
      await submit.click();
      await page.waitForFunction(() => window.inquiries.length === 1);
      await page.locator(".shop-order__done").waitFor();
      const order = shopApi.find(({ path }) => path.endsWith("/orders")).body;
      assert.deepEqual(Object.keys(order).sort(), ["items", "language", "orderId", "shipping"]);
      assert.deepEqual(order.items, [{ product: "wifigate-stay", quantity: 1 }]);
      await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-stay" }));
      assert.equal((await shown())[3], displayPrice(149, initial), "The next order uses the restored automatic setting");
      assert.deepEqual(pageErrors, []);
    } finally { await context.close(); }
  }
});

test("a shared link's coupon is applied, sent with the order and named on WhatsApp", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["he", "en"]) {
    const api = (request) => {
      const { pathname } = new URL(request.url());
      if (request.method() === "GET") return { body: { configured: false, shippingVersion: 1, couponVersion: 1 } };
      const body = request.postDataJSON();
      if (pathname.endsWith("/coupon")) return body.code === "NOA10"
        ? { status: 200, body: { coupon: { code: "NOA10", discountPercent: 10 } } }
        : { status: 404, body: { error: { code: "COUPON_NOT_FOUND" } } };
      return { status: 201, body: { order: { id: body.orderId } } };
    };
    const { page, context, shopApi, pageErrors } = await openShop(browser, origin, locale, locale === "he" ? 320 : 1440, undefined, { api });
    try {
      const copy = ORDER_COPY[locale];
      await page.goto(origin + shopPath(locale) + "?coupon=noa10");
      await page.waitForFunction(() => Boolean(window.WIFIGATE_CART));
      await page.evaluate(() => {
        window.WIFIGATE_CART.addItem({ productId: "wifigate-building" });
        window.WIFIGATE_CART.addItem({ productId: "wifigate-manager" });
      });
      const { submit, form } = await continueToOrder(page, origin, locale, capturePopup);
      const coupon = page.locator(".shop-order__coupon");
      const status = coupon.locator("[role=status]");
      const totals = page.locator(".shop-order__discounted dd");
      await coupon.locator(".shop-order-coupon__remove").waitFor();
      assert.equal(await coupon.locator(".shop-order-coupon__code").textContent(), "NOA10 · −10%");
      assert.equal(await status.textContent(), copy.couponApplied);
      const dollars = page.locator(".shop-order__usd-total strong");
      const picker = page.locator("main select[data-shop-currency]");
      for (const choice of ["auto", "EUR", "USD"]) {
        if (choice !== "auto") await picker.selectOption(choice);
        const currency = choice === "auto" ? defaultCurrency(locale) : choice;
        const expected = currency === "USD" ? ["−$38.90", "$350.10"]
          : [`−${displayPrice(38.90, currency)}`, displayPrice(350.10, currency)];
        assert.deepEqual(await totals.allTextContents(), expected);
        assert.equal(await dollars.textContent(), "$350.10", "The discounted USD price stays fixed");
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));

      await coupon.locator(".shop-order-coupon__remove").click();
      assert.equal(await totals.first().isVisible(), false);
      assert.equal(await dollars.textContent(), "$389");
      assert.equal(await page.evaluate(() => sessionStorage.getItem("wifigate_shop_coupon")), null);
      const input = coupon.locator("input");
      assert.ok(await input.evaluate((node) => node === document.activeElement));
      for (const wrong of ["x", "WRONG"]) {
        await input.fill(wrong);
        await input.press("Enter");
        await page.waitForFunction((text) => document.querySelector(".shop-order-coupon__status").textContent === text, copy.couponInvalid);
        await input.fill("");
      }

      // A code left in the field is still sent: the API checks it with the order.
      await fillCouponDelivery(form);
      await input.fill("noa10");
      await submit.click();
      await page.waitForFunction(() => window.inquiries.length === 1);
      const order = shopApi.find(({ path }) => path.endsWith("/orders")).body;
      assert.equal(order.coupon, "NOA10");
      const message = new URL(await page.evaluate(() => window.inquiries[0])).searchParams.get("text");
      assert.ok(message.includes(`${copy.couponLabel}: NOA10\n`));
      assert.equal(await page.evaluate(() => sessionStorage.getItem("wifigate_shop_coupon")), null, "The next order starts without the code");
      assert.deepEqual(pageErrors, []);
    } finally { await context.close(); }
  }
});

test("a fixed USD coupon applies once, is capped at the priced subtotal and uses the recorded amounts on the receipt", async (t) => {
  const { origin, browser } = await startSite(t);
  const api = (request) => {
    if (request.method() === "GET") return { body: { configured: false, shippingVersion: 1, couponVersion: 1 } };
    const body = request.postDataJSON();
    if (new URL(request.url()).pathname.endsWith("/coupon")) {
      const amount = { SAVE20: 2000, HUGE: 50000, MIXED: 100, TRACK: 0, CENTS: 2025 }[body.code];
      return { body: { coupon: { code: body.code, discountPercent: body.code === "MIXED" ? 5 : 0, discountAmountCents: amount } } };
    }
    // A founder changes the amount after the code was checked.
    return { status: 201, body: { order: { id: body.orderId,
      coupon: { code: body.coupon, discountPercent: 0, discountAmountCents: 2050, subtotalCents: 14900, discountCents: 2050, totalCents: 12850 } } } };
  };
  const shown = {
    two: ["−$20", "$278"], one: ["−$20", "$129"], huge: ["−$149", "$0"],
    cents: ["−$20.25", "$128.75"], receipt: ["−$20.50", "$128.50"],
  };
  for (const locale of ["en", "he"]) {
    const { page, context, shopApi, pageErrors } = await openShop(browser, origin, locale, 320, undefined, { api });
    try {
    await page.goto(origin + shopPath(locale) + "?coupon=save20");
    await page.waitForFunction(() => Boolean(window.WIFIGATE_CART));
    await page.evaluate(() => {
      window.WIFIGATE_CART.addItem({ productId: "wifigate-private-home", quantity: 2 });
      window.WIFIGATE_CART.addItem({ productId: "wifigate-manager" });
    });
    const { submit, form } = await continueToOrder(page, origin, locale, capturePopup);
    const input = page.locator("#shop-order-coupon");
    const remove = page.locator(".shop-order-coupon__remove");
    const totals = page.locator(".shop-order__discounted dd");
    await remove.waitFor();
    const picker = page.locator("main select[data-shop-currency]");
    await picker.selectOption("USD");
    assert.equal(await page.locator(".shop-order-coupon__code").textContent(), `SAVE20 · ${shown.two[0]}`);
    assert.deepEqual(await totals.allTextContents(), shown.two);
    await page.evaluate(() => window.WIFIGATE_CART.setQuantity("wifigate-private-home", 1));
    assert.deepEqual(await totals.allTextContents(), shown.one);
    await remove.click();
    await input.fill("MIXED");
    await input.press("Enter");
    await page.waitForFunction((text) => document.querySelector(".shop-order-coupon__status").textContent === text, ORDER_COPY[locale].couponError);
    assert.equal(await totals.first().isVisible(), false, "Conflicting terms never produce a price");
    for (const [code, expected] of [["TRACK", null], ["HUGE", shown.huge], ["CENTS", shown.cents]]) {
      await input.fill(code);
      await input.press("Enter");
      await remove.waitFor();
      if (expected) assert.deepEqual(await totals.allTextContents(), expected);
      else assert.equal(await totals.first().isVisible(), false);
      if (code !== "CENTS") await remove.click();
    }
    await fillCouponDelivery(form, locale === "he" ? "IL" : "US");
    assert.deepEqual(await totals.allTextContents(), shown.cents, "The delivery country leaves the USD coupon unchanged");
    await picker.selectOption("EUR");
    assert.deepEqual(await totals.allTextContents(), [`−${displayPrice(20.25, "EUR")}`, displayPrice(128.75, "EUR")]);
    assert.equal(await page.locator(".shop-order__usd-total strong").textContent(), "$128.75");
    await submit.click();
    const receipt = page.locator(".shop-order__coupon-receipt");
    await receipt.waitFor();
    assert.deepEqual(await receipt.locator("bdi").allTextContents(), ["CENTS", ...shown.receipt]);
    assert.ok((await receipt.textContent()).includes(ORDER_COPY[locale].couponTotal));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
    const order = shopApi.find(({ path }) => path.endsWith("/orders")).body;
    assert.equal(order.coupon, "CENTS");
    assert.deepEqual(Object.keys(order).sort(), ["coupon", "items", "language", "orderId", "shipping"], "Only the code is supplied, never a client price");
    assert.deepEqual(pageErrors, []);
    } finally { await context.close(); }
  }
});

test("a coupon expiring between preview and submission preserves the delivery form and prevents WhatsApp", async (t) => {
  const { origin, browser } = await startSite(t);
  const api = (request) => {
    if (request.method() === "GET") return { body: { configured: false, shippingVersion: 1, couponVersion: 1 } };
    if (new URL(request.url()).pathname.endsWith("/coupon"))
      return { body: { coupon: { code: "ENDS", discountPercent: 0, discountAmountCents: 2000 } } };
    return { status: 404, body: { error: { code: "COUPON_NOT_FOUND" } } };
  };
  const { page, context, pageErrors } = await openShop(browser, origin, "en", 390, undefined, { api });
  t.after(() => context.close());
  await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-stay" }));
  const { submit, form } = await continueToOrder(page, origin, "en", capturePopup);
  const input = page.locator("#shop-order-coupon");
  await input.fill("ends");
  await input.press("Enter");
  await page.locator(".shop-order__discounted").waitFor();
  await fillCouponDelivery(form);
  await submit.click();
  await page.waitForFunction((text) => document.querySelector(".shop-order-coupon__status").textContent === text, ORDER_COPY.en.couponInvalid);
  assert.equal(await input.inputValue(), "ENDS");
  assert.equal(await page.locator(".shop-order__discounted").isVisible(), false);
  assert.equal(await form.locator("[name=street]").inputValue(), "Test 1");
  assert.equal(await page.evaluate(() => sessionStorage.getItem("wifigate_shop_coupon")), null);
  assert.deepEqual(await page.evaluate(() => window.inquiries), []);
  assert.deepEqual(pageErrors, []);
});

test("a coupon order without shipping retries with its original number after a lost response", async (t) => {
  const { origin, browser } = await startSite(t);
  let attempts = 0;
  const api = (request) => {
    if (request.method() === "GET") return { body: { configured: false, shippingVersion: 1, couponVersion: 1 } };
    if (++attempts === 1) return { status: 503 };
    return { status: 200, body: { order: { id: request.postDataJSON().orderId,
      coupon: { code: "REFERRAL", discountPercent: 0, subtotalCents: 0, discountCents: 0, totalCents: 0 } } } };
  };
  const { page, context, shopApi, pageErrors } = await openShop(browser, origin, "en", 390, undefined, { api });
  t.after(() => context.close());
  await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-manager" }));
  const { submit, status } = await continueToOrder(page, origin, "en", capturePopup);
  await page.locator("#shop-order-coupon").fill("referral");
  await submit.click();
  await status.waitFor();
  assert.deepEqual(await page.evaluate(() => window.inquiries), []);
  await submit.click();
  const receipt = page.locator(".shop-order__coupon-receipt");
  await receipt.waitFor();
  assert.equal(await receipt.textContent(), ORDER_COPY.en.couponLabel + " · REFERRAL");
  assert.equal(await page.evaluate(() => window.inquiries.length), 1);
  const orders = shopApi.filter(({ path }) => path.endsWith("/orders"));
  assert.equal(orders.length, 2);
  assert.equal(orders[0].body.coupon, "REFERRAL");
  assert.deepEqual(orders[1].body, orders[0].body);
  assert.deepEqual(pageErrors, []);
});

test("a coupon refused with the order keeps the cart and details, and older servers show no field", async (t) => {
  const { origin, browser } = await startSite(t);
  let couponVersion = 1;
  const api = (request) => request.method() === "GET"
    ? { body: { configured: false, shippingVersion: 1, couponVersion } }
    : { status: 404, body: { error: { code: "COUPON_NOT_FOUND" } } };
  const { page, context, shopApi } = await openShop(browser, origin, "en", 390, undefined, { api });
  t.after(() => context.close());
  await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-manager" }));
  const { submit } = await continueToOrder(page, origin, "en", capturePopup);
  await page.locator("#shop-order-coupon").fill("ENDED");
  await submit.click();
  await page.waitForFunction((text) => document.querySelector(".shop-order-coupon__status").textContent === text, ORDER_COPY.en.couponInvalid);
  assert.deepEqual(await page.evaluate(() => window.inquiries), []);
  assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-manager", quantity: 1 }]);
  assert.equal(await page.locator("#shop-order-coupon").inputValue(), "ENDED");
  assert.equal(await submit.isDisabled(), false);

  couponVersion = undefined;
  await page.reload();
  await page.locator(".shop-order__layout").waitFor();
  assert.equal(await page.locator(".shop-order__coupon").isVisible(), false);
  assert.equal(shopApi.filter(({ path }) => path.endsWith("/orders")).length, 1);
});
